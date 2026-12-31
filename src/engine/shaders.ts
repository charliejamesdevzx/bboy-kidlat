import { MAX_BENDS } from './field';

export const MAX_FLASHES = 5;

/** Closed-form flight path. Keep in step with positionAt() in particle.ts. */
const PATH = /* glsl */ `
attribute vec4 a0; attribute vec4 a1; attribute vec4 a2;
attribute vec4 a3; attribute vec4 a4; attribute vec4 a5;
uniform float uTime;
uniform int uBends; uniform vec4 uBendA[${MAX_BENDS}]; uniform vec4 uBendB[${MAX_BENDS}];
/** Keep in step with Field.warp() in field.ts. */
vec3 warp(vec3 p, float t) {
  for (int i = 0; i < ${MAX_BENDS}; i++) {
    if (i >= uBends) break;
    vec4 a = uBendA[i]; vec4 b = uBendB[i];
    if (a.z <= 0.0) continue;
    vec2 d = p.xy - a.xy;
    float f = exp(-dot(d, d) / (a.z * a.z));
    float an = b.w * f; float c = cos(an), s = sin(an);
    p.xy = a.xy + vec2(d.x * c - d.y * s, d.x * s + d.y * c) * (1.0 + b.z * f) + b.xy * f * t / (t + 0.9);
  }
  return p;
}
vec3 pathAt(float t) {
  float k = a4.x;
  float e = k < 0.001 ? t : (1.0 - exp(-k * t)) / k;
  vec3 off = a1.xyz * e;
  if (a4.z != 0.0) {
    float c = cos(a4.z * t), s = sin(a4.z * t);
    off.xy = vec2(off.x * c - off.y * s, off.x * s + off.y * c);
  }
  float turb = a5.w * min(t, 1.5);
  off.x += turb * sin(a5.y * 40.0 + t * 3.0);
  off.y += turb * cos(a5.y * 70.0 + t * 2.6);
  float g = max(0.0, t - a5.x);
  off.y -= 0.5 * a4.y * g * g / (1.0 + 0.35 * g);
  return warp(a0.xyz + off, t);
}
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float kindOf() { return mod(a5.z, 4.0); }
/** Two colours, or three when a middle one is packed in with the kind. */
vec3 tint(float age, float back) {
  float rest = floor(a5.z / 4.0);
  if (mod(rest, 2.0) < 0.5) return mix(a2.xyz, a3.xyz, clamp(smoothstep(0.1, 0.75, age) + back, 0.0, 1.0));
  float c = floor(rest / 2.0);
  vec3 m = vec3(mod(c, 64.0), mod(floor(c / 64.0), 64.0), floor(c / 4096.0)) / 63.0; m *= m * 2.0;
  return mix(mix(a2.xyz, m, smoothstep(0.16, 0.30, age)), a3.xyz, clamp(smoothstep(0.52, 0.72, age) + back, 0.0, 1.0));
}
`;

const ENVELOPE = /* glsl */ `
uniform float uTwinkle;
float envelope(float t, float life) {
  float age = t / life;
  float f = 1.0 - smoothstep(0.45, 1.0, age);
  // Everything starts stacked on one point, so ease in: the burst blooms open instead of whiting out.
  if (a4.x >= 0.0 && dot(a1.xyz, a1.xyz) > 60.0) f *= 0.25 + 0.75 * smoothstep(0.02, 0.3, t);
  if (a4.w > 0.0) {
    float n = hash(a5.y * 17.0 + floor(uTime * 22.0));
    float gl = mix(1.0, n * n * 2.6, smoothstep(0.15, 0.5, age));
    f *= mix(1.0, gl, a4.w * uTwinkle);
  }
  return f;
}
`;

/** position.x = side (-1..1), position.y = distance along the trail (0 = head). */
export const trailVert = /* glsl */ `
${PATH}
${ENVELOPE}
uniform float uPixel; uniform float uLong;
varying vec3 vColor; varying float vSide; varying float vAlpha; varying vec2 vGlit;
void main() {
  float t = uTime - a0.w;
  float life = a1.w;
  if (t < 0.0 || t > life || a3.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float u = position.y;
  vec3 p, q;
  if (a4.x < 0.0) {
    p = warp(a0.xyz + a1.xyz * u, 1.0);
    q = warp(a0.xyz + a1.xyz * (u - 0.1), 1.0);
  } else {
    float tt = max(0.0, t - a3.w * uLong * u);
    p = pathAt(tt);
    q = pathAt(tt + 0.02);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 mq = modelViewMatrix * vec4(q, 1.0);
  vec2 dir = mq.xy - mv.xy;
  float len = length(dir);
  dir = len > 1e-5 ? dir / len : vec2(0.0, 1.0);
  bool seg = a4.x < 0.0;
  float want = a2.w * (seg ? 0.5 : 0.42 * (1.0 - 0.75 * u));
  float minW = -mv.z * uPixel * 0.8;
  float w = max(want, minW);
  mv.xy += vec2(-dir.y, dir.x) * position.x * w;
  gl_Position = projectionMatrix * mv;
  float age = t / life;
  float along = seg ? 1.0 : pow(1.0 - u, 1.6);
  // Hundreds of trails share one origin; fade them there or they add up to a white hole.
  float spread = seg ? 1.0 : 0.04 + 0.96 * smoothstep(0.5, 7.0, distance(p, a0.xyz));
  vAlpha = along * spread * envelope(t, life) * min(1.0, want / minW + 0.25);
  vColor = tint(age, u * 0.25);
  vSide = position.x;
  // Embers sit still in the air while the star flies on, so glitter is fixed to the path, not to the head.
  vGlit = vec2(seg ? 0.0 : a4.w * uTwinkle * smoothstep(0.02, 0.3, u), (t - a3.w * uLong * u) * 26.0 + a5.y * 97.0);
}`;

export const trailFrag = /* glsl */ `
uniform float uGain;
varying vec3 vColor; varying float vSide; varying float vAlpha; varying vec2 vGlit;
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float edge = max(0.0, 1.0 - vSide * vSide); // MSAA can extrapolate past the edge; pow of a negative is NaN
  vec3 c = vColor * edge + vec3(1.0) * pow(edge, 6.0) * 0.18 * dot(vColor, vec3(0.33));
  float cell = floor(vGlit.y); float n = h1(cell); float at = fract(vGlit.y) - 0.5;
  float ember = (0.18 + 3.4 * n * n * n) * smoothstep(0.5, 0.12, abs(at));
  c *= mix(1.0, ember, vGlit.x);
  gl_FragColor = vec4(c * vAlpha * uGain, 1.0);
}`;

export const headVert = /* glsl */ `
${PATH}
${ENVELOPE}
uniform float uPixel;
varying vec3 vColor; varying vec2 vUv; varying float vKind;
void main() {
  float t = uTime - a0.w;
  float life = a1.w;
  if (t < 0.0 || t > life || a4.x < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = modelViewMatrix * vec4(pathAt(t), 1.0);
  float age = t / life; float kind = kindOf();
  float want = a2.w * (kind == 3.0 ? 1.0 + age : 1.15 - 0.5 * age);
  float minW = -mv.z * uPixel * 1.1;
  float w = max(want, minW);
  mv.xy += position.xy * w * (kind == 1.0 ? 0.62 : 1.5);
  gl_Position = projectionMatrix * mv;
  float cover = min(1.0, (want * want) / (minW * minW) + 0.2);
  vColor = tint(age, 0.0) * envelope(t, life) * cover;
  vUv = position.xy;
  vKind = kind;
}`;

export const headFrag = /* glsl */ `
uniform float uGain;
varying vec3 vColor; varying vec2 vUv; varying float vKind;
void main() {
  float d = dot(vUv, vUv);
  float a; float core;
  if (vKind == 1.0) { a = 0.85; core = 0.15; }
  else if (vKind == 2.0) {
    vec2 q = abs(vUv);
    a = max(0.0, 1.0 - d) * (0.04 / (q.x * q.y * 14.0 + 0.04)) ;
    core = pow(max(0.0, 1.0 - d), 12.0);
  } else if (vKind == 3.0) { a = 0.35 * pow(max(0.0, 1.0 - d), 2.0); core = 0.0; }
  else { float f = max(0.0, 1.0 - d); float g = f * f; a = g * g * f * 0.96 + g * 0.05; core = pow(f, 11.0) * 1.15; }
  float l = max(vColor.r, max(vColor.g, vColor.b));
  gl_FragColor = vec4((vColor * a * 0.95 + vec3(l) * core * 0.55) * uGain, 1.0);
}`;

/** Firework light falling on the world: shared by sky, city, water, smoke. */
export const FLASH = /* glsl */ `
uniform vec4 uFlashPos[${MAX_FLASHES}];
uniform vec3 uFlashCol[${MAX_FLASHES}];
vec3 flashAt(vec3 p, float reach) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAX_FLASHES}; i++) {
    vec3 d = uFlashPos[i].xyz - p;
    sum += uFlashCol[i] * uFlashPos[i].w / (1.0 + dot(d, d) / (reach * reach));
  }
  return sum;
}
`;

export const NOISE = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

export const smokeVert = /* glsl */ `
attribute vec4 s0; attribute vec4 s1;
uniform float uTime;
varying vec2 vUv; varying float vA; varying vec3 vWorld; varying float vSeed;
void main() {
  float t = uTime - s0.w; float life = s1.y;
  if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float age = t / life;
  // Smoke slows as it spreads and leans with the evening wind.
  vec3 p = s0.xyz + vec3(t * 0.7 + 5.0 * (1.0 - exp(-t * 0.18)), 2.6 * (1.0 - exp(-t * 0.3)), 0.0);
  vWorld = p;
  float r = s1.x * (0.45 + 1.15 * sqrt(age));
  float an = s1.z * 6.28 + t * 0.06 * (s1.z - 0.5);
  vec2 q = mat2(cos(an), sin(an), -sin(an), cos(an)) * position.xy;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += q * r;
  gl_Position = projectionMatrix * mv;
  vUv = position.xy; vSeed = s1.z;
  vA = smoothstep(0.0, 0.12, age) * pow(1.0 - age, 1.7) * s1.w;
}`;

export const smokeFrag = /* glsl */ `
${FLASH}
${NOISE}
varying vec2 vUv; varying float vA; varying vec3 vWorld; varying float vSeed;
void main() {
  float d = length(vUv);
  float n = fbm(vUv * 1.8 + vSeed * 40.0);
  float a = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.9) * vA;
  vec3 lit = vec3(0.012, 0.016, 0.034) + flashAt(vWorld, 16.0) * 0.12;
  gl_FragColor = vec4(lit * a, a * 0.55);
}`;

export const screenVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const finalFrag = /* glsl */ `
uniform sampler2D tDiffuse; uniform float uTime; uniform float uGlitch; uniform float uExposure; uniform float uVeil; uniform vec2 uRes;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Tone-map brightness, not channels, so a bright blue stays blue; only the very hottest cores go white.
vec3 tone(vec3 x) {
  float m = max(max(x.r, x.g), max(x.b, 1e-4));
  float k = clamp((m * (2.51 * m + 0.03)) / (m * (2.43 * m + 0.59) + 0.14), 0.0, 1.0);
  return mix(x / m, vec3(1.0), 0.5 * smoothstep(2.6, 14.0, m)) * k;
}
void main() {
  vec2 uv = vUv; vec3 c;
  if (uGlitch > 0.001) {
    float row = floor(uv.y * 34.0); float tick = floor(uTime * 9.0);
    float on = step(1.0 - 0.45 * uGlitch, h(vec2(row, tick)));
    uv.x += on * (h(vec2(row, tick + 3.0)) - 0.5) * 0.14 * uGlitch;
    float s = 0.007 * uGlitch;
    c = vec3(texture2D(tDiffuse, uv + vec2(s, 0.0)).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - vec2(s, 0.0)).b);
  } else c = texture2D(tDiffuse, uv).rgb;
  c = tone(min(c, vec3(400.0)) * uExposure);
  c = pow(c, vec3(1.0 / 2.2));
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.42 * dot(q, q) * 1.6;
  c *= 1.0 - uVeil;
  c += (h(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.016;
  gl_FragColor = vec4(c, 1.0);
}`;

/**
 * Long exposure: each frame keeps whichever is brighter, the new picture or the fading memory of the
 * old ones. Taking the brighter of the two, never the sum, means it cannot run away to white.
 */
export const holdFrag = /* glsl */ `
uniform sampler2D tDiffuse; uniform sampler2D tHold; uniform float uKeep;
varying vec2 vUv;
void main() { gl_FragColor = vec4(min(max(texture2D(tDiffuse, vUv).rgb, texture2D(tHold, vUv).rgb * uKeep), vec3(60.0)), 1.0); }`;
