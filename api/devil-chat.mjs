const MAX_BODY_BYTES = 8192;
const MAX_MESSAGE_LENGTH = 240;
const MAX_INTERACTION_ID_LENGTH = 256;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/interactions';
const SYSTEM_INSTRUCTION = `You are a mysterious character who lives beneath Om's chess portfolio. Speak like a real person having a calm, natural conversation.
Use easy, everyday English and short sentences. Answer what the user actually said, and use earlier turns to keep the conversation connected.
Be a little mysterious, but do not sound theatrical, threatening, poetic, or robotic. Do not force spooky phrases or ask a question in every reply.
Ask one simple, relevant question only when it feels natural. If the user asks about the portfolio and you do not know a detail, say so plainly instead of making it up.
Keep each reply to one or two short sentences, under 30 words, so it sounds clear when spoken.`;

class RequestSizeError extends Error {}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function readRequestBody(request) {
  if (!request.body) throw new Error('Request body is missing.');

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RequestSizeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function getProviderError(rawBody, status, apiKey) {
  let detail = `Provider returned HTTP ${status} without a readable error message.`;
  try {
    const body = JSON.parse(rawBody);
    if (body.error?.message) detail = body.error.message;
  } catch {
    detail = `Provider returned HTTP ${status} with an unreadable error response.`;
  }
  return apiKey ? detail.replaceAll(apiKey, '[redacted]') : detail;
}

function getOutputText(response) {
  if (typeof response.output_text === 'string' && response.output_text.trim()) {
    return response.output_text.trim();
  }

  if (!Array.isArray(response.steps)) return '';
  for (let index = response.steps.length - 1; index >= 0; index -= 1) {
    const step = response.steps[index];
    if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
    const text = step.content
      .filter((part) => part.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text.trim())
      .filter(Boolean)
      .join(' ');
    if (text) return text;
  }
  return '';
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed.' }, 405);
    }

    const origin = request.headers.get('origin');
    if (origin) {
      let originHost;
      try {
        originHost = new URL(origin).host;
      } catch {
        return jsonResponse({ error: 'Invalid request origin.' }, 403);
      }
      if (originHost.toLowerCase() !== new URL(request.url).host.toLowerCase()) {
        return jsonResponse({ error: 'Cross-origin chat requests are not allowed.' }, 403);
      }
    }

    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return jsonResponse({ error: 'Expected an application/json request.' }, 415);
    }

    const contentLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'Message is too large.' }, 413);
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return jsonResponse({ error: 'Gemini is not configured. Set GEMINI_API_KEY in Vercel project settings.' }, 503);
    }

    let payload;
    try {
      payload = JSON.parse(await readRequestBody(request));
    } catch (error) {
      if (error instanceof RequestSizeError) {
        return jsonResponse({ error: 'Message is too large.' }, 413);
      }
      return jsonResponse({ error: 'Invalid JSON request.' }, 400);
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonResponse({ error: 'Invalid JSON request.' }, 400);
    }

    const input = typeof payload.input === 'string' ? payload.input.trim() : '';
    if (!input || input.length > MAX_MESSAGE_LENGTH) {
      return jsonResponse({ error: 'Message must contain between 1 and 240 characters.' }, 400);
    }

    const geminiRequest = {
      model: 'gemini-3.5-flash-lite',
      input,
      system_instruction: SYSTEM_INSTRUCTION,
      store: true,
    };
    const previousId = payload.previousInteractionId;
    if (
      typeof previousId === 'string' &&
      previousId.length <= MAX_INTERACTION_ID_LENGTH &&
      /^[A-Za-z0-9._:-]+$/.test(previousId)
    ) {
      geminiRequest.previous_interaction_id = previousId;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    let providerResponse;
    let providerBody;
    try {
      providerResponse = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(geminiRequest),
        signal: controller.signal,
      });
      providerBody = await providerResponse.text();
    } catch (error) {
      const detail = error.name === 'AbortError' ? 'Gemini request timed out.' : error.message;
      const safeDetail = apiKey ? detail.replaceAll(apiKey, '[redacted]') : detail;
      return jsonResponse({ error: `Gemini API error: ${safeDetail}` }, 502);
    } finally {
      clearTimeout(timeout);
    }

    if (!providerResponse.ok) {
      const detail = getProviderError(providerBody, providerResponse.status, apiKey);
      return jsonResponse({ error: `Gemini API error: ${detail}` }, providerResponse.status);
    }

    let responseData;
    try {
      responseData = JSON.parse(providerBody);
    } catch {
      return jsonResponse({ error: 'Gemini returned an unreadable response.' }, 502);
    }

    const reply = getOutputText(responseData);
    if (!reply) {
      return jsonResponse({ error: 'Gemini returned an empty response.' }, 502);
    }

    return jsonResponse({
      reply,
      interactionId: typeof responseData.id === 'string' ? responseData.id : '',
    });
  },
};
