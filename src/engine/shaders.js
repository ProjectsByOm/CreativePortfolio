// WebGL2 GLSL Shaders for Crisp 1-Bit 8x8 Bayer Ordered Dithering (#0c0c0e & #c8ffe8)

export const BOARD_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
uniform mat4 uViewProj;
uniform vec2 uCameraCenterXZ;

out vec3 vWorldPos;

void main() {
  vec3 world = vec3(aPosition.x + uCameraCenterXZ.x, aPosition.y, aPosition.z + uCameraCenterXZ.y);
  vWorldPos = world;
  gl_Position = uViewProj * vec4(world, 1.0);
}
`;

const BAYER_8X8_GLSL = `
float bayer8x8(vec2 pos) {
  int x = int(mod(floor(pos.x), 8.0));
  int y = int(mod(floor(pos.y), 8.0));
  int row = y;
  int col = x;
  // Recursive 8x8 Bayer index via bit interleaving
  int b0 = (col & 1) ^ (row & 1);
  int b1 = row & 1;
  int b2 = ((col >> 1) & 1) ^ ((row >> 1) & 1);
  int b3 = (row >> 1) & 1;
  int b4 = ((col >> 2) & 1) ^ ((row >> 2) & 1);
  int b5 = (row >> 2) & 1;
  int m = (b0 << 5) | (b1 << 4) | (b2 << 3) | (b3 << 2) | (b4 << 1) | b5;
  return (float(m) + 0.5) / 64.0;
}
`;

export const BOARD_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vWorldPos;
out vec4 outColor;

uniform vec2 uSpotlight;
uniform float uSpotRadius;
uniform vec2 uHomeCenter;
uniform float uBoardAura;
uniform float uDimension;
uniform float uTime;
uniform vec2 uTrapGrid;
uniform float uTrapEnabled;
uniform vec2 uDragTile;
uniform float uHasDragTile;
uniform int uShadowCount;
uniform vec2 uShadowPos[10];
uniform vec4 uShadowParams[10]; // xy = topple dirXZ, z = stretch, w = baseRadius

const vec3 NEGRO = vec3(12.0 / 255.0, 12.0 / 255.0, 14.0 / 255.0);
const vec3 BLANCO = vec3(96.0 / 255.0, 116.0 / 255.0, 108.0 / 255.0);

${BAYER_8X8_GLSL}

void main() {
  float tileSize = 1.45;
  vec2 gridCoord = vWorldPos.xz / tileSize;
  vec2 tileIdx = floor(gridCoord + 0.5);
  float parity = mod(abs(tileIdx.x + tileIdx.y), 2.0); // 0 = dark, 1 = light

  float spotDist = length(vWorldPos.xz - uSpotlight);
  float spot = 1.0 - smoothstep(uSpotRadius * 0.52, uSpotRadius * 1.85, spotDist);

  float homeDist = length(vWorldPos.xz - uHomeCenter);
  float homeGlow = (1.0 - smoothstep(2.0, 6.8, homeDist)) * 0.92;

  float pieceAura = 0.0;
  if (uBoardAura > 0.5) {
    for (int i = 0; i < 10; i++) {
      if (i >= uShadowCount) break;
      float pd = length(vWorldPos.xz - uShadowPos[i]);
      pieceAura = max(pieceAura, (1.0 - smoothstep(0.6, 2.55, pd)) * 0.58);
    }
  }

  float lightIntensity = max(max(spot, homeGlow), pieceAura);

  float lum = 0.0;
  if (parity > 0.5) {
    lum = mix(0.11, 0.99, lightIntensity);
  } else {
    lum = 0.0;
  }

  // Stone trap door rim & pit opening on tile uTrapGrid
  if (uTrapEnabled > 0.5 && length(tileIdx - uTrapGrid) < 0.1 && uDimension < 0.35) {
    vec2 localTrap = abs(gridCoord - tileIdx);
    float mDist = max(localTrap.x, localTrap.y);
    if (mDist < 0.365) {
      discard;
    } else {
      // Dark stone border frame around the trap door opening
      lum = mDist > 0.46 ? 0.06 : 0.72;
    }
  }

  if (uHasDragTile > 0.5 && length(tileIdx - uDragTile) < 0.1) {
    vec2 localTile = abs(gridCoord - tileIdx);
    float edge = max(localTile.x, localTile.y);
    if (edge > 0.38 && edge < 0.48) {
      lum = parity > 0.5 ? 0.15 : 0.95;
    } else {
      lum = max(lum, parity > 0.5 ? 0.95 : 0.18);
    }
  }

  float shadow = 0.0;
  for (int i = 0; i < 10; i++) {
    if (i >= uShadowCount) break;
    vec2 center = uShadowPos[i];
    vec4 params = uShadowParams[i];
    vec2 dir = params.xy;
    float stretch = params.z;
    float rad = params.w;

    vec2 rel = vWorldPos.xz - center;
    vec2 shifted = rel - dir * (stretch * 0.55);
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(shifted, dir);
    float across = dot(shifted, perp);
    float rx = rad * (1.0 + stretch * 1.55);
    float rz = rad * 0.92;
    float d = sqrt((along * along) / (rx * rx) + (across * across) / (rz * rz));
    float s = 1.0 - smoothstep(0.45, 1.15, d);
    shadow = max(shadow, s * 0.85);
  }

  lum = clamp(lum * (1.0 - shadow), 0.0, 1.0);

  // Full Black Dimension Transition: Bayer-dithered eclipse wave + void halo under fallen piece
  if (uDimension > 0.001) {
    float waveDist = length(vWorldPos.xz - uHomeCenter);
    float eclipseFront = uDimension * 14.0;
    float boardMask = smoothstep(eclipseFront - 2.2, eclipseFront + 0.6, waveDist);

    // Expanding 1-bit dimensional shockwave ring during transition
    float ringBand = exp(-pow((waveDist - eclipseFront) * 1.25, 2.0)) * sin(uDimension * 3.14159);

    // Tighter dimensional halo & subtle ripple directly beneath the fallen piece
    float portalGlow = (1.0 - smoothstep(0.25, 1.55, waveDist)) * 0.28;
    float portalRing = exp(-pow((waveDist - (1.05 + sin(uTime * 1.8) * 0.08)) * 7.5, 2.0)) * 0.58;

    // Delicate 1-bit pinpoint void dust across the black dimension (no large diamond blotches)
    vec2 starCell = floor(vWorldPos.xz * 9.0);
    float starHash = fract(sin(dot(starCell, vec2(127.1, 311.7))) * 43758.5453);
    float starTwinkle = step(0.992, starHash) * (0.20 + 0.22 * sin(uTime * 2.2 + starHash * 40.0));

    float blackDimLum = clamp(portalGlow + portalRing + starTwinkle, 0.0, 1.0);
    // Keep fallen piece shadow crisp inside the portal halo
    blackDimLum *= (1.0 - shadow * 0.80);

    lum = mix(blackDimLum, lum, boardMask * (1.0 - uDimension * 0.95));
    lum = max(lum, ringBand * 0.85);
  }

  float threshold = bayer8x8(gl_FragCoord.xy);
  float bit = step(threshold, lum);
  vec3 color = mix(NEGRO, BLANCO, bit);
  outColor = vec4(color, 1.0);
}
`;

export const PIECE_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vLocalPos;
out vec3 vLocalNormal;
out float vLocalY;

void main() {
  vLocalPos = aPosition;
  vLocalNormal = aNormal;
  vLocalY = aPosition.y;
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uViewProj * world;
}
`;

export const PIECE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vLocalPos;
in vec3 vLocalNormal;
in float vLocalY;
out vec4 outColor;

uniform vec2 uSpotlight;
uniform float uSpotRadius;
uniform vec2 uHomeCenter;
uniform float uHoverBoost;
uniform float uVisibilityScale;
uniform float uDimension;
uniform float uRenderKind; // 0 = chess/prop, 1 = trap pit walls, 2 = white bunny, 3 = Devil lid

const vec3 NEGRO = vec3(12.0 / 255.0, 12.0 / 255.0, 14.0 / 255.0);
const vec3 BLANCO = vec3(96.0 / 255.0, 116.0 / 255.0, 108.0 / 255.0);

${BAYER_8X8_GLSL}

float segmentDistance2D(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vec3(0.7071, 0.8165, 0.7071));

  // Key light angled from front-left-top so every Staunton silhouette & Knight face shines clearly
  vec3 keyDir = normalize(vec3(-0.32, 0.82, 0.62));
  vec3 halfVec = normalize(keyDir + V);

  float ndotl = max(dot(N, keyDir), 0.0);
  float spec = pow(max(dot(N, halfVec), 0.0001), 18.0) * 0.42;
  float topBounce = smoothstep(0.10, 0.92, N.y) * 0.26;

  // Subtle silhouette ink contour near grazing edge on bright board; lifted inside black void
  float viewFacing = clamp(dot(N, V), 0.0, 1.0);
  float edgeContour = mix(smoothstep(0.06, 0.28, viewFacing), 1.0, uDimension * 0.85);

  // Clean bright pedestal lip at bottom so piece bases read solid on the board
  float baseRim = (1.0 - smoothstep(0.04, 0.26, vLocalY)) * 0.28;

  float rawShade = (pow(max(ndotl, 0.0001), 0.78) * 0.88 + spec + topBounce + baseRim + 0.10) * mix(0.24, 1.0, edgeContour);

  float spotDist = length(vWorldPos.xz - uSpotlight);
  float spot = 1.0 - smoothstep(uSpotRadius * 0.45, uSpotRadius * 1.75, spotDist);

  float homeDist = length(vWorldPos.xz - uHomeCenter);
  float homeGlow = (1.0 - smoothstep(2.2, 6.8, homeDist)) * 0.88;

  float visibility = max(max(spot, homeGlow), uHoverBoost * 0.99);

  // Enhance dramatic chiaroscuro rim & key highlight when fallen in the Full Black Dimension
  float voidRim = pow(max(1.0 - viewFacing, 0.0001), 2.2) * 0.42 * uDimension;
  float voidKey = (max(N.y, 0.0) * 0.42 + 0.14) * uDimension;
  float lum = (rawShade * mix(0.62, 1.22, visibility) + voidRim + voidKey) * uVisibilityScale;

  if (uRenderKind > 0.5 && uRenderKind < 1.5) {
    // Pit walls: dithered stone depth fading smoothly into pure black abyss
    float depthFade = 1.0 - smoothstep(0.0, 1.85, -vWorldPos.y);
    lum = (ndotl * 0.55 + 0.25) * depthFade * uVisibilityScale;
  } else if (uRenderKind > 1.5 && uRenderKind < 2.5) {
    // White Bunny: extra crisp bright silhouette on the board
    lum = clamp((pow(max(ndotl, 0.0001), 0.65) * 0.85 + 0.32) * mix(0.75, 1.2, visibility), 0.0, 1.0) * uVisibilityScale;
  } else if (uRenderKind > 2.5) {
    vec2 p = vec2(vLocalPos.x - 0.53, vLocalPos.z);
    float headDist = length(p / vec2(0.19, 0.23)) - 1.0;
    float head = 1.0 - smoothstep(-0.035, 0.015, headDist);
    float leftHornDist = segmentDistance2D(p, vec2(-0.13, 0.15), vec2(-0.25, 0.31));
    float rightHornDist = segmentDistance2D(p, vec2(0.13, 0.15), vec2(0.25, 0.31));
    float horns = max(
      1.0 - smoothstep(0.012, 0.027, leftHornDist),
      1.0 - smoothstep(0.012, 0.027, rightHornDist)
    );
    float leftEye = 1.0 - smoothstep(0.008, 0.028, length((p - vec2(-0.075, 0.045)) / vec2(1.0, 0.55)));
    float rightEye = 1.0 - smoothstep(0.008, 0.028, length((p - vec2(0.075, 0.045)) / vec2(1.0, 0.55)));
    float eyes = max(leftEye, rightEye);
    float mouth = 1.0 - smoothstep(0.012, 0.035, abs(p.y + 0.105) + abs(p.x) * 0.22);
    float ring = 1.0 - smoothstep(0.008, 0.022, abs(length(p) - 0.34));
    float onPlankTop = step(0.78, vLocalNormal.y) * (1.0 - smoothstep(0.049, 0.053, abs(vLocalY - 0.048)));
    float emblemLight = max(max(head * 0.78, horns * 0.95), max(eyes, mouth));
    lum = mix(lum, max(lum * 0.45, emblemLight * 0.92 + ring * 0.15), onPlankTop);
  }

  lum = clamp(lum, 0.0, 1.0);

  float threshold = bayer8x8(gl_FragCoord.xy);
  float bit = step(threshold, lum);
  vec3 color = mix(NEGRO, BLANCO, bit);
  if (uRenderKind > 2.5) {
    vec2 p = vec2(vLocalPos.x - 0.53, vLocalPos.z);
    float headDist = length(p / vec2(0.19, 0.23)) - 1.0;
    float head = 1.0 - smoothstep(-0.035, 0.015, headDist);
    float hornL = 1.0 - smoothstep(0.012, 0.027, segmentDistance2D(p, vec2(-0.13, 0.15), vec2(-0.25, 0.31)));
    float hornR = 1.0 - smoothstep(0.012, 0.027, segmentDistance2D(p, vec2(0.13, 0.15), vec2(0.25, 0.31)));
    float eyes = max(
      1.0 - smoothstep(0.008, 0.028, length((p - vec2(-0.075, 0.045)) / vec2(1.0, 0.55))),
      1.0 - smoothstep(0.008, 0.028, length((p - vec2(0.075, 0.045)) / vec2(1.0, 0.55)))
    );
    float mouth = 1.0 - smoothstep(0.012, 0.035, abs(p.y + 0.105) + abs(p.x) * 0.22);
    float ring = 1.0 - smoothstep(0.008, 0.022, abs(length(p) - 0.34));
    float onPlankTop = step(0.78, vLocalNormal.y) * (1.0 - smoothstep(0.049, 0.053, abs(vLocalY - 0.048)));
    float bodyPixels = step(threshold, clamp((head * 0.8 + max(hornL, hornR) + ring * 0.2) * 0.72, 0.0, 1.0));
    float highlightPixels = step(threshold, clamp(max(eyes, mouth) * 0.95, 0.0, 1.0));
    vec3 woodInk = mix(vec3(0.01, 0.006, 0.018), vec3(0.18, 0.012, 0.075), bit);
    vec3 demonInk = mix(vec3(0.012, 0.003, 0.022), vec3(0.86, 0.025, 0.24), bodyPixels);
    demonInk = mix(demonInk, vec3(1.0, 0.28, 0.53), highlightPixels);
    color = mix(woodInk, demonInk, onPlankTop);
  }
  outColor = vec4(color, 1.0);
}
`;
