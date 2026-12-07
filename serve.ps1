param(
  [int]$Port = 4174
)

$Root = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path)).TrimEnd('\') + '\'
$EnvFile = Join-Path $Root ".env"
$GeminiApiKey = [Environment]::GetEnvironmentVariable("GEMINI_API_KEY")
if ($GeminiApiKey) { $GeminiApiKey = $GeminiApiKey.Trim() }

if (Test-Path $EnvFile -PathType Leaf) {
  foreach ($Line in [System.IO.File]::ReadAllLines($EnvFile)) {
    $Line = $Line.TrimStart([char]0xFEFF)
    if ($Line -match '^\s*GEMINI_API_KEY\s*=\s*(.*?)\s*$') {
      $EnvKey = $Matches[1].Trim()
      if ($EnvKey.Length -ge 2 -and (($EnvKey.StartsWith('"') -and $EnvKey.EndsWith('"')) -or ($EnvKey.StartsWith("'") -and $EnvKey.EndsWith("'")))) {
        $EnvKey = $EnvKey.Substring(1, $EnvKey.Length - 2)
      }
      if ($EnvKey) { $GeminiApiKey = $EnvKey }
      break
    }
  }
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add("http://localhost:$Port/")
$Listener.Start()

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".ico"  = "image/x-icon"
}

$SystemInstruction = @"
You are a mysterious character who lives beneath Om's chess portfolio. Speak like a real person having a calm, natural conversation.
Use easy, everyday English and short sentences. Answer what the user actually said, and use earlier turns to keep the conversation connected.
Be a little mysterious, but do not sound theatrical, threatening, poetic, or robotic. Do not force spooky phrases or ask a question in every reply.
Ask one simple, relevant question only when it feels natural. If the user asks about the portfolio and you do not know a detail, say so plainly instead of making it up.
Keep each reply to one or two short sentences, under 30 words, so it sounds clear when spoken.
"@

function Write-JsonResponse {
  param($Context, [int]$StatusCode, $Payload)

  $Json = ConvertTo-Json -InputObject $Payload -Depth 10 -Compress
  $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Json)
  $Context.Response.StatusCode = $StatusCode
  $Context.Response.ContentType = "application/json; charset=utf-8"
  $Context.Response.ContentLength64 = $Bytes.Length
  $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
}

function Get-GeminiErrorDetail {
  param($ErrorRecord, [string]$ApiKey)

  $Detail = "Gemini request failed."
  $Status = 502
  $RemoteResponse = $ErrorRecord.Exception.Response
  if ($RemoteResponse) {
    $ResponseType = $RemoteResponse.GetType().FullName
    if ($ResponseType -eq "System.Net.Http.HttpResponseMessage" -or $ResponseType -eq "System.Net.HttpWebResponse") {
      $Status = [int]$RemoteResponse.StatusCode
    }
    $Body = $null
    $ReadError = $null
    if ($ResponseType -eq "System.Net.Http.HttpResponseMessage") {
      try {
        if ($RemoteResponse.Content) {
          $Body = $RemoteResponse.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        }
      } catch {
        $ReadError = $_.Exception.Message
      }
    } elseif ($ResponseType -eq "System.Net.HttpWebResponse") {
      $Stream = $null
      $Reader = $null
      try {
        $Stream = $RemoteResponse.GetResponseStream()
        if ($Stream) {
          $Reader = New-Object System.IO.StreamReader($Stream)
          $Body = $Reader.ReadToEnd()
        }
      } catch {
        $ReadError = $_.Exception.Message
      } finally {
        if ($Reader) { $Reader.Dispose() }
        elseif ($Stream) { $Stream.Dispose() }
      }
    }

    if ($Body) {
      try {
        $Parsed = ConvertFrom-Json -InputObject $Body -ErrorAction Stop
        if ($Parsed.error.message) {
          $Detail = [string]$Parsed.error.message
        } elseif ($ReadError) {
          $Detail = "Provider returned HTTP $Status, but its error response could not be read: $ReadError"
        } else {
          $Detail = "Provider returned HTTP $Status without a readable error message."
        }
      } catch {
        $Detail = "Provider returned HTTP $Status with an unreadable error response."
      }
    } else {
      $Detail = "Provider returned HTTP $Status without a readable error message."
    }
  } elseif ($ErrorRecord.Exception.Message) {
    $Detail = [string]$ErrorRecord.Exception.Message
  }

  if ($ApiKey) { $Detail = $Detail.Replace($ApiKey, "[redacted]") }
  return @{ Status = $Status; Message = $Detail }
}

Write-Host "Serving Om's-Protfolio at http://localhost:$Port/ (Ctrl+C to stop)"
if ($GeminiApiKey) {
  Write-Host "Gemini API key loaded from local configuration."
} else {
  Write-Host "Gemini is not configured. Add GEMINI_API_KEY to .env and restart."
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    try {
      $RequestPath = [System.Uri]::UnescapeDataString($Context.Request.Url.AbsolutePath).TrimStart('/')

      if ($RequestPath -eq "api/health") {
        if ($Context.Request.HttpMethod -ne "GET") {
          Write-JsonResponse $Context 405 @{ error = "Method not allowed." }
        } else {
          Write-JsonResponse $Context 200 @{ configured = [bool]$GeminiApiKey }
        }
        continue
      }

      if ($RequestPath -eq "api/devil-chat") {
        if ($Context.Request.HttpMethod -ne "POST") {
          Write-JsonResponse $Context 405 @{ error = "Method not allowed." }
          continue
        }

        $Origin = $Context.Request.Headers["Origin"]
        $ExpectedOrigin = $Context.Request.Url.GetLeftPart([System.UriPartial]::Authority)
        if ($Origin -and $Origin -ne $ExpectedOrigin) {
          Write-JsonResponse $Context 403 @{ error = "Cross-origin chat requests are not allowed." }
          continue
        }
        if ($Context.Request.ContentType -notlike "application/json*") {
          Write-JsonResponse $Context 415 @{ error = "Expected an application/json request." }
          continue
        }
        if ($Context.Request.ContentLength64 -gt 8192) {
          Write-JsonResponse $Context 413 @{ error = "Message is too large." }
          continue
        }
        if (-not $GeminiApiKey) {
          Write-JsonResponse $Context 503 @{ error = "Gemini is not configured. Add GEMINI_API_KEY to .env and restart serve.ps1." }
          continue
        }

        try {
          $Reader = New-Object System.IO.StreamReader($Context.Request.InputStream, $Context.Request.ContentEncoding)
          $RequestBody = $Reader.ReadToEnd()
          $Reader.Dispose()
          $Payload = ConvertFrom-Json -InputObject $RequestBody -ErrorAction Stop
        } catch {
          Write-JsonResponse $Context 400 @{ error = "Invalid JSON request." }
          continue
        }

        $UserInput = [string]$Payload.input
        if ([string]::IsNullOrWhiteSpace($UserInput) -or $UserInput.Length -gt 240) {
          Write-JsonResponse $Context 400 @{ error = "Message must contain between 1 and 240 characters." }
          continue
        }

        $GeminiRequest = @{
          model = "gemini-3.5-flash-lite"
          input = $UserInput.Trim()
          system_instruction = $SystemInstruction
          store = $true
        }
        $PreviousId = [string]$Payload.previousInteractionId
        if ($PreviousId -and $PreviousId.Length -le 256 -and $PreviousId -match '^[A-Za-z0-9._:-]+$') {
          $GeminiRequest.previous_interaction_id = $PreviousId
        }

        try {
          $GeminiResponse = Invoke-RestMethod `
            -Uri "https://generativelanguage.googleapis.com/v1/interactions" `
            -Method Post `
            -Headers @{ "x-goog-api-key" = $GeminiApiKey } `
            -ContentType "application/json" `
            -Body (ConvertTo-Json -InputObject $GeminiRequest -Depth 10 -Compress) `
            -TimeoutSec 60 `
            -ErrorAction Stop
        } catch {
          $GeminiError = Get-GeminiErrorDetail $_ $GeminiApiKey
          Write-JsonResponse $Context $GeminiError.Status @{ error = "Gemini API error: $($GeminiError.Message)" }
          continue
        }

        $Reply = [string]$GeminiResponse.output_text
        if (-not $Reply -and $GeminiResponse.steps) {
          for ($Index = $GeminiResponse.steps.Count - 1; $Index -ge 0; $Index--) {
            $Step = $GeminiResponse.steps[$Index]
            if ($Step.type -eq "model_output" -and $Step.content) {
              $TextParts = @($Step.content | Where-Object { $_.type -eq "text" -and $_.text } | ForEach-Object { $_.text.Trim() })
              if ($TextParts.Count -gt 0) {
                $Reply = $TextParts -join " "
                break
              }
            }
          }
        }
        if ([string]::IsNullOrWhiteSpace($Reply)) {
          Write-JsonResponse $Context 502 @{ error = "Gemini returned an empty response." }
          continue
        }

        Write-JsonResponse $Context 200 @{
          reply = $Reply.Trim()
          interactionId = [string]$GeminiResponse.id
        }
        continue
      }

      if ($RequestPath.Split('/') -contains ".env" -or $RequestPath.Split('/') -contains ".git") {
        $Context.Response.StatusCode = 404
        $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $Context.Response.ContentLength64 = $NotFound.Length
        $Context.Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
        continue
      }

      if ([string]::IsNullOrEmpty($RequestPath)) {
        $RequestPath = "index.html"
      }

      $FilePath = [System.IO.Path]::GetFullPath((Join-Path $Root ($RequestPath -replace '/', '\')))
      if (-not $FilePath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
        $Context.Response.StatusCode = 404
        $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $Context.Response.ContentLength64 = $NotFound.Length
        $Context.Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
        continue
      }
      if (-not (Test-Path $FilePath -PathType Leaf) -and -not [System.IO.Path]::HasExtension($RequestPath)) {
        $FilePath = Join-Path $Root "index.html"
      }

      if (Test-Path $FilePath -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($FilePath).ToLowerInvariant()
        $ContentType = $MimeTypes[$Ext]
        if (-not $ContentType) { $ContentType = "application/octet-stream" }
        $Bytes = [System.IO.File]::ReadAllBytes($FilePath)
        $Context.Response.StatusCode = 200
        $Context.Response.ContentType = $ContentType
        $Context.Response.ContentLength64 = $Bytes.Length
        $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      } else {
        $Context.Response.StatusCode = 404
        $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $Context.Response.ContentLength64 = $NotFound.Length
        $Context.Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
      }
    } catch {
      Write-Warning "Request failed: $($_.Exception.Message)"
      try {
        Write-JsonResponse $Context 500 @{ error = "The local server could not complete the request." }
      } catch {
        Write-Warning "Could not return an error response."
      }
    } finally {
      $Context.Response.Close()
    }
  }
} finally {
  $Listener.Stop()
}
