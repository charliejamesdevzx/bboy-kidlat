/**
 * UNIVERSE BREAKER's sky: a portal, a spiral galaxy, four planets and the golden dust it all
 * turns into, drawn by one shader on a sphere round the camera. Everything is laid out on the plane
 * the fireworks burst on, so sparks can orbit a planet or pour into the portal and line up exactly.
 * Hidden, and free, until a show asks for it.
 */
import { BackSide, CustomBlending, HalfFloatType, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { BURST_Z } from '../engine/host';
import type { CosmosState } from '../engine/world';

const NONE: CosmosState = { portal: 0, galaxy: 0, planets: 0, gold: 0 };

/** [x, height, radius]: x and height as a show writes them, radius in world units before fitting. */
export const PLANETS = [[-0.56, 0.66, 7.5], [0.6, 0.84, 5.6], [0.66, 0.24, 3], [-0.22, 0.98, 2.4]] as const;
/** Where the portal opens and the galaxy turns. */
export const HEART = 0.56;

const fit = (halfW: number): number => Math.min(1.12, Math.max(0.68, halfW / 58));
export const skyPoint = (nx: number, ny: number, halfW: number, topY: number): { x: number; y: number } => ({ x: nx * halfW * 0.94, y: 15 * fit(halfW) + ny * (topY - 15 * fit(halfW)) });
export function planetAt(i: number, halfW: number, topY: number): { x: number; y: number; r: number } {
  const [nx, ny, r] = PLANETS[i]!;
  return { ...skyPoint(nx, ny, halfW, topY), r: r * fit(halfW) };
}

/**
 * Moves `now` towards `goal` a frame at a time, so no change is ever a flash. With reduced motion
 * everything crosses over three times more slowly. Returns true while there is something to draw.
 */
export function easeCosmos(now: CosmosState, goal: CosmosState | null, dt: number, still: boolean): boolean {
  const k = 1 - Math.exp(-dt * (still ? 1.4 : 4.5));
  let any = 0;
  for (const key of ['portal', 'galaxy', 'planets', 'gold'] as const) {
    const to = Math.max(0, Math.min(1, (goal ?? NONE)[key]));
    now[key] += (to - now[key]) * k;
    if (Math.abs(to - now[key]) < 0.002) now[key] = to;
    any = Math.max(any, now[key]);
  }
  return any > 0;
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }`;

const NOISE = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < OCTAVES; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / (1.0 - a * 2.0); }
/* Two octaves, for soft colour where detail would never be seen. */
float soft(vec2 p) { return vnoise(p) * 0.67 + vnoise(p * 2.03 + 17.1) * 0.33; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

/* One star per lucky cell: a hard core and a little glow. */
float starCell(vec2 p, float keep, float size) {
  vec2 c = floor(p); float r = h21(c);
  if (r < keep) return 0.0;
  vec2 o = vec2(h21(c + 3.1), h21(c + 7.7)) * 0.6 + 0.2;
  float d = length(fract(p) - o);
  return smoothstep(size, 0.0, d) * (0.25 + 0.75 * fract(r * 37.0));
}
`;

/* Nebula and galaxy are soft and slow, and dear to work out: painted into a picture of the burst plane, then looked up. */
const BAKE = /* glsl */ `
uniform float uFly; uniform vec4 uBox;
varying vec2 vUv;
${NOISE}
vec3 galaxy(vec2 q) {
  vec2 g = rot(-0.38) * q; g.y *= 2.1;
  float r = length(g);
  float wind = log(r + 0.04) * 3.1 - uFly * 0.07;
  vec2 w = rot(wind) * g;                       // unwound: noise laid here follows the arms
  float a = atan(w.y, w.x);
  float n = fbm(w * 7.0);
  float arm = pow(max(0.0, 0.5 + 0.5 * cos(a * 2.0 + (n - 0.5) * 1.8)), 2.6);
  float disk = exp(-r * 2.7);
  vec3 c = mix(vec3(0.10, 0.20, 0.62), vec3(0.34, 0.10, 0.52), smoothstep(0.3, 0.75, soft(w * 2.6 + 4.0)));
  c = c * (arm * 1.5 + 0.12) * disk * (0.25 + 1.6 * n * n);
  // Dust lanes run along the inner edge of each arm.
  float lane = pow(max(0.0, 0.5 + 0.5 * cos(a * 2.0 + 1.5 + (n - 0.5) * 2.6)), 5.0) * smoothstep(0.36, 0.66, fbm(w * 13.0 + 9.0));
  c *= 1.0 - 0.92 * lane * smoothstep(0.05, 0.16, r);
  float knot = pow(vnoise(w * 30.0), 9.0);
  c += vec3(1.2, 0.34, 0.55) * knot * arm * disk * 0.9;
  c += vec3(0.95, 0.66, 0.34) * (exp(-r * r * 140.0) * 0.75 + exp(-r * 11.0) * 0.17) * (1.0 - 0.6 * lane);
  c += vec3(0.75, 0.82, 1.0) * starCell(w * 64.0, 0.72, 0.16) * disk * (0.12 + arm) * 0.8;
  return c;
}

void main() {
  vec2 q = uBox.xy + vUv * uBox.zw;
  vec3 c = vec3(0.0016, 0.0024, 0.0095);
  float n = soft(q * 1.5 + vec2(3.0, 8.0));
  n = fbm(q * 1.9 + n * 2.2);
  float cloud = smoothstep(0.46, 0.86, n);
  c += mix(vec3(0.004, 0.040, 0.055), vec3(0.052, 0.006, 0.050), smoothstep(-0.5, 0.6, q.x + q.y * 0.6)) * cloud * cloud * 1.3;
  gl_FragColor = vec4(c + galaxy(q), 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec4 uState; uniform float uFly; uniform float uReal; uniform float uUnit; uniform vec3 uCentre; uniform vec4 uPlanet[4];
uniform sampler2D uSky; uniform vec4 uBox;
varying vec3 vDir;
${NOISE}

/* Everything behind the planets, at q on the burst plane. */
vec3 space(vec2 q) {
  vec3 c = texture2D(uSky, (q - uBox.xy) / uBox.zw).rgb;
  // Three shells of stars drifting outwards: the far ones are small and slow to grow.
  for (int i = 0; i < STARS; i++) {
    float z = fract(float(i) / float(STARS) + uFly * 0.028);
    float s = mix(2.4, 0.55, z);
    float st = starCell(rot(float(i) * 2.1) * q * s * 17.0 + float(i) * 31.0, 0.86, 0.05 + 0.05 * z);
    float tw = 0.8 + 0.2 * sin(uReal * (1.3 + float(i)) + q.x * 40.0 + q.y * 23.0);
    c += st * tw * smoothstep(0.0, 0.25, z) * smoothstep(1.0, 0.8, z) * mix(vec3(0.55, 0.68, 1.0), vec3(1.0, 0.86, 0.62), h21(floor(q * s * 3.0) + float(i))) * (0.5 + 0.9 * z);
  }
  return c;
}

void over(inout vec4 acc, vec3 c, float a) { acc = vec4(c, 1.0) * a + acc * (1.0 - a); }

void main() {
  vec3 d = normalize(vDir);
  // The sea stays sea: cover everything that is not water, and let the mirror show the rest.
  float cover = 1.0;
  if (d.y < 0.0 && cameraPosition.y > 0.0) cover = smoothstep(-150.0, -168.0, cameraPosition.z - d.z * cameraPosition.y / d.y);
  if (cover <= 0.0) discard;
  float t = (uCentre.z - cameraPosition.z) / min(d.z, -0.05);
  vec2 world = cameraPosition.xy + d.xy * t;
  vec2 q = (world - uCentre.xy) / uUnit;
  float portal = uState.x, gal = uState.y, gold = uState.w;
  vec4 acc = vec4(0.0);

  // The galaxy. When it leaves, it breaks into grains instead of simply fading.
  float a = gal;
  float edge = 0.0;
  if (gold > 0.001 && gal < 0.999) {
    float m = gal * 1.5 - fbm(q * 5.0 + 11.0) * 0.75 - vnoise(q * 34.0) * 0.25;
    a = mix(gal, smoothstep(-0.02, 0.16, m), gold);
    edge = smoothstep(-0.05, 0.02, m) * smoothstep(0.14, 0.02, m) * gold * smoothstep(0.0, 0.1, gal);
  }
  if (a > 0.001) {
    vec3 c = space(q);
    float lum = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(c, lum * vec3(1.9, 1.15, 0.36), gold * 0.85);
    over(acc, c, a);
  }
  acc.rgb += vec3(1.2, 0.72, 0.16) * edge * step(0.55, vnoise(q * 90.0)) * 0.9;

  // The portal: a throat you can see into, a turbulent lip, and threads of light falling in.
  float enter = smoothstep(0.3, 0.95, gal);
  float R = portal * 0.36 + enter * enter * 2.6;
  vec2 pq = q * vec2(1.0, 1.1);
  float r = length(pq) / max(R, 0.001);
  // Only near the door: the rest of the sky is not asked to do its sums.
  if (portal > 0.001 && r < 2.1) {
    float an = atan(pq.y, pq.x) + 1.5 / (r + 0.35) - uFly * 0.55;
    vec2 ring = vec2(cos(an), sin(an));
    float turb = fbm(ring * 3.2 + r * 3.5 - uFly * 0.4);
    float lip = r - 1.0 + (turb - 0.5) * 0.34;
    float strong = smoothstep(0.0, 0.2, portal) * (1.0 - smoothstep(0.82, 1.0, gal)) * smoothstep(2.1, 1.7, r);
    if (r < 1.2 && strong > 0.0) {
      vec2 through = pq / mix(R * 1.7, 1.0, enter) * rot((0.6 / (r + 0.6) - 0.5) * (1.0 - enter));
      vec3 view = space(through);
      // Walls of the throat, streaking away into the middle.
      float depth = -log(r + 0.04);
      float wall = soft(ring * 2.3 + vec2(depth * 2.4 - uFly * 0.9, depth));
      float shade = smoothstep(0.12, 0.95, r);
      view = view * (1.0 - 0.65 * shade) + mix(vec3(0.05, 0.03, 0.24), vec3(0.04, 0.26, 0.36), turb) * pow(wall, 3.0) * shade * 3.2;
      over(acc, view, smoothstep(0.06, -0.08, lip) * strong);
    }
    float rim = exp(-abs(lip) * 34.0) * (0.3 + 1.8 * turb * turb) + exp(-abs(lip + 0.2) * 40.0) * smoothstep(0.45, 0.8, turb) * 0.5;
    float glow = exp(-abs(lip) * 7.0) * 0.08;
    float arms = pow(max(0.0, 0.5 + 0.5 * sin(an * 5.0 + r * 4.0)), 6.0) * exp(-max(lip, 0.0) * 4.2) * step(0.0, lip) * smoothstep(0.35, 0.75, turb);
    vec3 hot = mix(vec3(1.3, 0.74, 0.2), vec3(0.18, 0.72, 1.25), smoothstep(0.25, 0.75, vnoise(ring * 2.0 + uFly * 0.3)));
    acc.rgb += hot * (rim * 0.95 + glow + arms * 0.55) * strong;
  }

  // Planets, lit from the side the galaxy's heart is on.
  if (uState.z > 0.001) for (int i = 0; i < 4; i++) {
    float show = smoothstep(0.0, 1.0, clamp(uState.z * 2.5 - float(i) * 0.5, 0.0, 1.0));
    if (show <= 0.0) continue;
    vec4 P = uPlanet[i];
    float R = P.w * (0.86 + 0.14 * show);
    vec2 l = (world - P.xy) / R;
    float r = length(l);
    if (r > 2.7) continue;
    vec3 L = normalize(vec3(normalize(uCentre.xy - P.xy) * 1.1, 0.42));
    float px = fwidth(r) * 1.2 + 0.004;
    vec3 tone = i == 0 ? vec3(0.62, 0.46, 0.25) : i == 1 ? vec3(0.09, 0.36, 0.52) : i == 2 ? vec3(0.36, 0.36, 0.42) : vec3(0.55, 0.16, 0.20);
    // Thin air, brightest where the light grazes it.
    if (r > 1.0 && i < 2) acc.rgb += tone * exp(-(r - 1.0) * 17.0) * max(dot(vec3(l / r, 0.0), L), 0.0) * 0.55 * show;
    if (r < 1.0 + px) {
      vec3 n = vec3(l, sqrt(max(0.0, 1.0 - r * r)));
      vec3 m = vec3(rot(i == 0 ? -0.36 : 0.22) * n.xy, n.z);
      float lon = atan(m.x, m.z) + uFly * (0.09 - float(i) * 0.015) + float(i) * 4.0;
      float lat = asin(clamp(m.y, -1.0, 1.0));
      float swirl = fbm(vec2(lon * 2.2, lat * 5.0 + float(i) * 9.0));
      vec3 s;
      if (i < 2) {
        float band = vnoise(vec2(lat * (i == 0 ? 9.0 : 6.0) + swirl * (i == 0 ? 0.9 : 2.2), float(i) * 7.0));
        s = tone * (0.35 + 1.25 * band);
        if (i == 1) s = mix(s, vec3(0.75, 0.85, 0.95), smoothstep(0.52, 0.72, fbm(vec2(lon * 3.0 + swirl * 2.0, lat * 11.0))) * 0.75);
      } else {
        float pit = fbm(vec2(lon, lat) * 7.0);
        s = tone * (0.45 + 1.1 * swirl) * (1.0 - 0.45 * smoothstep(0.55, 0.7, pit));
      }
      float lit = smoothstep(-0.12, 0.85, dot(n, L));
      vec3 c = s * lit * 0.62 + tone * 0.012;
      c += tone * pow(1.0 - n.z, 3.0) * lit * 0.7;
      over(acc, c, smoothstep(1.0 + px, 1.0 - px, r) * show);
    }
    if (i == 0) {
      vec2 e = rot(-0.36) * l;
      float rr = length(vec2(e.x, e.y / 0.3));
      // The far half of the ring passes behind the globe.
      if (rr > 1.3 && rr < 2.45 && (e.y < 0.0 || r > 1.0)) {
        float grain = vnoise(vec2(rr * 17.0, 3.0));
        float band = smoothstep(1.3, 1.42, rr) * smoothstep(2.45, 2.2, rr) * (0.25 + 0.75 * grain) * (1.0 - 0.85 * smoothstep(0.05, 0.0, abs(rr - 1.92) - 0.05));
        float shadow = e.y > 0.0 ? smoothstep(0.85, 1.25, abs(e.x + L.x * 0.5)) : 1.0;
        over(acc, mix(vec3(0.56, 0.38, 0.18), vec3(0.75, 0.66, 0.46), grain) * (0.18 + 0.62 * shadow), band * 0.88 * show);
      }
    }
  }

  // Golden dust, sifting down.
  if (gold > 0.001) {
    for (int i = 0; i < STARS; i++) {
      float f = float(i);
      vec2 p = q * (19.0 + f * 9.0);
      p.y += uFly * (1.6 + f * 0.7);
      p.x += sin(p.y * 0.35 + f * 2.0) * 0.6;
      float st = starCell(p + f * 13.0, 0.9 - 0.05 * gold, 0.13);
      float tw = 0.5 + 0.5 * sin(uReal * 2.2 + h21(floor(p)) * 40.0);
      acc.rgb += vec3(1.25, 0.76, 0.2) * st * tw * gold * (1.0 - f * 0.22);
    }
  }
  // A thin line of light where the sea now meets space.
  acc.rgb += vec3(0.16, 0.11, 0.22) * exp(-abs(d.y + 0.028) * 130.0) * gal * exp(-q.x * q.x * 1.6);
  gl_FragColor = acc * cover;
}`;

export class Cosmos {
  readonly mesh: Mesh;
  readonly now: CosmosState = { ...NONE };
  private goal: CosmosState | null = null;
  private fly = 0;
  private readonly material: ShaderMaterial;
  private readonly painter: ShaderMaterial;
  private readonly studio = new Scene();
  private readonly lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly picture = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private readonly screen = new Vector2();
  private stale = true;
  private frames = 0;
  private low = false;

  constructor(shared: Record<string, IUniform>, low: boolean) {
    const fly = { value: 0 }; const box = { value: new Vector4(-2, -1.5, 4, 3) };
    this.painter = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uFly: fly, uBox: box }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: BAKE });
    const card = new Mesh(new PlaneGeometry(2, 2), this.painter); card.frustumCulled = false;
    this.studio.add(card);
    this.material = new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, depthTest: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: {
        uReal: shared.uReal!, uState: { value: new Vector4() }, uFly: fly, uBox: box, uSky: { value: this.picture.texture }, uUnit: { value: 80 },
        uCentre: { value: new Vector3(0, 35, BURST_Z) }, uPlanet: { value: PLANETS.map(() => new Vector4()) },
      },
      vertexShader: VERT, fragmentShader: FRAG,
    });
    this.setDetail(low);
    // Big, because the water's mirror clips at the surface: a small sphere round the camera would be mostly under it.
    this.mesh = new Mesh(new SphereGeometry(800, 32, 24), this.material);
    this.mesh.frustumCulled = false;
    // Over the city and the venue, under smoke, sparks and the people in front.
    this.mesh.renderOrder = 11;
    this.mesh.visible = false;
  }

  setDetail(low: boolean): void {
    this.low = low; this.stale = true;
    for (const m of [this.material, this.painter]) { m.defines = { OCTAVES: low ? 3 : 4, STARS: low ? 2 : 3 }; m.needsUpdate = true; }
  }

  /** Builds both shaders while the sky is still quiet, not on the frame the portal opens. */
  compile(renderer: WebGLRenderer, camera: PerspectiveCamera, scene: Scene): void {
    const was = this.mesh.visible; this.mesh.visible = true;
    renderer.compile(this.mesh, camera, scene);
    renderer.setRenderTarget(this.picture); renderer.compile(this.studio, this.lens); renderer.setRenderTarget(null);
    this.mesh.visible = was;
  }

  /** Repaints the picture of the galaxy, before the frame that shows it. It turns slowly: every other frame is plenty. */
  paint(renderer: WebGLRenderer): void {
    if (!this.mesh.visible || (this.now.galaxy <= 0 && this.now.portal <= 0) || (this.frames++ % 2 && !this.stale)) return;
    renderer.getDrawingBufferSize(this.screen);
    const box = this.material.uniforms.uBox!.value as Vector4;
    // As sharp as the soft detail needs, never more than about a megapixel.
    const want = Math.min(this.low ? 640 : 1280, this.screen.x * 0.75, this.screen.y * 1.1);
    const w = Math.max(256, Math.round(want)); const h = Math.round((w * box.w) / box.z);
    if (this.picture.width !== w || this.picture.height !== h) this.picture.setSize(w, h);
    renderer.setRenderTarget(this.picture);
    renderer.render(this.studio, this.lens);
    renderer.setRenderTarget(null);
    this.stale = false;
  }

  dispose(): void { this.picture.dispose(); this.painter.dispose(); (this.studio.children[0] as Mesh).geometry.dispose(); }

  set(c: CosmosState | null): void { this.goal = c ? { ...c } : null; }
  clear(): void { this.goal = null; Object.assign(this.now, NONE); this.mesh.visible = false; }
  /** True while nothing of the ordinary sky can be seen. */
  get covers(): boolean { return this.now.galaxy >= 0.999; }

  update(dt: number, halfW: number, topY: number, still: boolean): void {
    this.mesh.visible = easeCosmos(this.now, this.goal, dt, still);
    if (!this.mesh.visible) { this.stale = true; return; }
    const u = this.material.uniforms;
    const { portal, galaxy, planets, gold } = this.now;
    (u.uState!.value as Vector4).set(portal, galaxy, planets, gold);
    if (!still) this.fly += dt * (0.5 + galaxy * 0.6 + portal * 0.5);
    u.uFly!.value = this.fly;
    u.uUnit!.value = Math.max(halfW, topY * 0.8);
    const c = skyPoint(0, HEART, halfW, topY);
    (u.uCentre!.value as Vector3).set(c.x, c.y, BURST_Z);
    // The part of the burst plane the camera can reach, with room for its moves.
    const unit = u.uUnit!.value as number; const across = (halfW * 1.5) / unit;
    (u.uBox!.value as Vector4).set(-across, -c.y / unit, across * 2, (topY + 34) / unit);
    (u.uPlanet!.value as Vector4[]).forEach((v, i) => { const p = planetAt(i, halfW, topY); v.set(p.x, p.y, BURST_Z, p.r); });
  }
}
