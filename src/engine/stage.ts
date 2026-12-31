import {
  AdditiveBlending, BufferAttribute, CustomBlending, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer,
  InterleavedBufferAttribute, DynamicDrawUsage, LinearSRGBColorSpace, Mesh, NoToneMapping, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, Scene, ShaderMaterial,
  Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type Group, type IUniform,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { createCity } from '../scene/city';
import { Cosmos } from '../scene/cosmos';
import { createForeground, type Foreground } from '../scene/foreground';
import { FlashLights } from '../scene/lights';
import { createSky } from '../scene/sky';
import { createWater } from '../scene/water';
import type { EnvArt } from '../world/pen';
import type { Swarm } from '../scene/swarm';
import { Venue, type Glow } from '../world/venue';
import { Field } from './field';
import { HoldPass } from './hold-pass';
import { BURST_Z } from './host';
import { ParticlePool, STRIDE, type RGB, type Style, type Vec3 } from './particle';
import { finalFrag, headFrag, headVert, screenVert, smokeFrag, smokeVert, trailFrag, trailVert } from './shaders';
import { FrameMonitor, HOME, TIERS, type CosmosState, type Pose, type QualityPref, type Tier, type VisualPrefs, type World } from './world';

const SMOKE = 108;
/** Slots drawn per tier: big soft quads are the first thing a weak phone cannot afford. */
const SMOKE_DRAWN: Record<Tier, number> = { low: 40, medium: 72, high: SMOKE };

function quad(): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

function ribbon(segments: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const pos: number[] = []; const idx: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) ** 1.25;
    pos.push(-1, u, 0, 1, u, 0);
    if (i < segments) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}

export class Stage implements World {
  readonly kind = 'webgl' as const;
  tier: Tier;
  halfW = 50;
  topY = 50;
  density = 1;
  readonly renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(50, 1, 0.5, 1200);
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private finalPass: ShaderPass;
  private water!: Reflector;
  private city: Group;
  private fg: Foreground;
  private lights = new FlashLights();
  private u: Record<string, IUniform>;
  private trails: ParticlePool;
  private heads: ParticlePool;
  /** Animated creatures redraw themselves 30 times a second; in a ring of their own they cannot push slower sparks out. */
  private live: ParticlePool;
  private buffers: { pool: ParticlePool; buf: InstancedInterleavedBuffer; geos: InstancedBufferGeometry[] }[] = [];
  private smokeA: InstancedBufferAttribute;
  private smokeB: InstancedBufferAttribute;
  private smokeHead = 0;
  private smokeGeo: InstancedBufferGeometry;
  readonly field = new Field();
  private hold: HoldPass | null = null;
  private keep = 0;
  private exposure = 1;
  /** Living Cebu: the colour of the light in the sky, how much of it there is, and whether something big just happened. */
  private mood = new Vector3(1, 0.7, 0.35);
  private moodGoal = new Vector3(1, 0.7, 0.35);
  private energy = 0;
  private energyGoal = 0;
  private cheer = 0;
  private prefs: VisualPrefs = { reduceMotion: false, reduceFlash: false, shake: true, bloom: true, density: 1 };
  private pose: Pose = { ...HOME };
  private goal: Pose = { ...HOME };
  private ease = 1;
  private shakeAmt = 0;
  private glitchAmt = 0;
  private glitchEnd = 0;
  private monitor = new FrameMonitor();
  private auto = true;
  private dprScale = 1;
  private frameNo = 0;
  private real = 0;
  private size = new Vector2(1, 1);
  private party = 0;
  private partyGoal = 0;
  private disposers: (() => void)[] = [];
  private venue: Venue | null = null;
  private travel: { art: EnvArt | null; solid: boolean } | null = null;
  private veil = 0;
  private long = 1;
  private night = 1;
  private swarm: Swarm | null = null;
  private cosmos: Cosmos;
  private sky: Mesh;
  private compiled = false;

  constructor(readonly canvas: HTMLCanvasElement, tier: Tier, private readonly now: () => number) {
    this.tier = tier;
    const spec = TIERS[tier];
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.setClearColor(0x02040c, 1);
    this.u = {
      uTime: { value: 0 }, uReal: { value: 0 }, uDim: { value: 1 }, uDpr: { value: 1 }, uPixel: { value: 0.001 }, uLong: { value: 1 }, uGain: { value: 1 }, uTwinkle: { value: 1 }, uParty: { value: 0 },
      uMood: { value: this.mood }, uEnergy: { value: 0 }, uCheer: { value: 0 }, uCalm: { value: 1 },
      uBends: { value: 0 }, uBendA: { value: this.field.a }, uBendB: { value: this.field.b }, uMoon: { value: new Vector3(-0.4, 0.44, -1).normalize() },
      ...this.lights.uniforms,
    };
    this.scene.matrixWorldAutoUpdate = true;
    this.sky = createSky(this.u);
    this.cosmos = new Cosmos(this.u, tier === 'low');
    this.scene.add(this.sky, this.cosmos.mesh);
    this.city = createCity(this.u);
    this.fg = createForeground(this.u);
    this.scene.add(this.city, this.fg.group);
    this.makeWater(spec.reflection);

    this.trails = new ParticlePool(spec.trails);
    this.heads = new ParticlePool(spec.heads);
    this.live = new ParticlePool(Math.round(spec.heads * 0.18) + 1400);
    const particles = (vert: string, frag: string): ShaderMaterial => new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const headMat = particles(headVert, headFrag);
    this.attach(this.trails, [[ribbon(spec.segments), particles(trailVert, trailFrag)], [quad(), headMat]]);
    this.attach(this.heads, [[quad(), headMat]]);
    this.attach(this.live, [[ribbon(1), particles(trailVert, trailFrag)], [quad(), headMat]]);

    const sg = this.smokeGeo = quad();
    this.smokeA = new InstancedBufferAttribute(new Float32Array(SMOKE * 4).fill(-1e4), 4);
    this.smokeB = new InstancedBufferAttribute(new Float32Array(SMOKE * 4), 4);
    sg.setAttribute('s0', this.smokeA); sg.setAttribute('s1', this.smokeB);
    sg.instanceCount = SMOKE_DRAWN[tier];
    const smoke = new Mesh(sg, new ShaderMaterial({ vertexShader: smokeVert, fragmentShader: smokeFrag, uniforms: this.u, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    smoke.frustumCulled = false; smoke.renderOrder = 12;
    this.scene.add(smoke);

    this.finalPass = new ShaderPass(new ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uTime: this.u.uReal!, uGlitch: { value: 0 }, uExposure: { value: 1.0 }, uVeil: { value: 0 }, uRes: { value: new Vector2() } },
      vertexShader: screenVert, fragmentShader: finalFrag, depthTest: false, depthWrite: false,
    }));
    this.makeComposer();
    const lost = (e: Event): void => e.preventDefault();
    const restored = (): void => { this.trails.clear(); this.heads.clear(); this.live.clear(); this.makeComposer(); this.resize(); };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    this.disposers.push(() => canvas.removeEventListener('webglcontextlost', lost), () => canvas.removeEventListener('webglcontextrestored', restored));
    this.applyDensity();
    this.resize();
  }

  private attach(pool: ParticlePool, parts: [InstancedBufferGeometry, ShaderMaterial][]): void {
    const buf = new InstancedInterleavedBuffer(pool.data, STRIDE, 1);
    buf.setUsage(DynamicDrawUsage);
    const geos: InstancedBufferGeometry[] = [];
    parts.forEach(([geo, mat]) => {
      for (let i = 0; i < 6; i++) geo.setAttribute(`a${i}`, new InterleavedBufferAttribute(buf, 4, i * 4));
      geo.instanceCount = 0;
      const m = new Mesh(geo, mat);
      m.frustumCulled = false; m.renderOrder = 15;
      this.scene.add(m);
      geos.push(geo);
    });
    this.buffers.push({ pool, buf, geos });
  }

  private makeWater(size: number): void {
    if (this.water) { this.scene.remove(this.water); this.water.geometry.dispose(); this.water.dispose(); }
    this.water = createWater(this.u, size);
    const render = this.water.onBeforeRender;
    this.water.onBeforeRender = (...args) => { if (this.tier !== 'low' || this.frameNo % 2 === 0) render.apply(this.water, args); };
    this.scene.add(this.water);
  }

  private makeComposer(): void {
    this.composer?.dispose(); this.hold?.dispose(); this.hold = null;
    this.bloomPass?.dispose(); // the composer leaves its passes' buffers alone
    const spec = TIERS[this.tier];
    const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: spec.samples });
    this.composer = new EffectComposer(this.renderer, rt);
    this.bloomPass = new UnrealBloomPass(new Vector2(4, 4), 0.19, 0.42, 0.6);
    // Cap what feeds the glow so overlapping bursts cannot flood the screen with white.
    const hp = this.bloomPass.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(/65504\.0/, '2.5');
    this.bloomPass.enabled = spec.bloom && this.prefs.bloom;
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.keep > 0) this.composer.addPass(this.hold = new HoldPass());
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.finalPass);
  }

  get alive(): number { const t = this.now(); return this.trails.countAlive(t) + this.heads.countAlive(t) + this.live.countAlive(t); }
  get stats(): { ms: number; dpr: number; calls: number } { return { ms: this.monitor.avg, dpr: this.renderer.getPixelRatio(), calls: this.renderer.info.render.calls }; }

  emit(ox: number, oy: number, oz: number, vx: number, vy: number, vz: number, s: Style, delay = 0): void {
    (s.life < 0.1 ? this.live : (s.trail ?? 0) > 0 ? this.trails : this.heads).push(ox, oy, oz, vx, vy, vz, s, this.now() + delay);
  }

  flash(p: Vec3, color: RGB, power: number, decay: number): void {
    this.lights.add(p.x, p.y, p.z, color, power, decay, this.real);
    // The city listens too. Colours are normalised so a white flash does not wash the mood out.
    const m = Math.max(color[0], color[1], color[2], 0.01); const w = Math.min(1, power * 0.55);
    this.moodGoal.lerp(this.tmp.set(color[0] / m, color[1] / m, color[2] / m), w);
    this.energyGoal = Math.min(1.4, this.energyGoal + power * 0.34);
    if (power > 1.2) this.cheer = Math.min(1, this.cheer + (power - 1) * 1.1);
  }
  private tmp = new Vector3();

  smoke(p: Vec3, radius: number, density: number): void {
    const i = this.smokeHead;
    this.smokeHead = (i + 1) % SMOKE_DRAWN[this.tier];
    this.smokeA.setXYZW(i, p.x, p.y, p.z, this.now());
    this.smokeB.setXYZW(i, radius, 11, Math.random(), density);
    this.smokeA.needsUpdate = true; this.smokeB.needsUpdate = true;
  }

  shake(a: number): void { if (this.prefs.shake && !this.prefs.reduceMotion) this.shakeAmt = Math.min(1, this.shakeAmt + a); }
  glitch(a: number, seconds: number): void { if (!this.prefs.reduceMotion && !this.prefs.reduceFlash) { this.glitchAmt = a; this.glitchEnd = this.real + seconds; } }
  setParty(a: number): void { this.partyGoal = a; }

  setPrefs(p: VisualPrefs): void {
    this.prefs = p;
    this.lights.strength = p.reduceFlash ? 0.3 : 1;
    this.u.uTwinkle!.value = p.reduceFlash ? 0.25 : 1;
    this.u.uCalm!.value = p.reduceMotion ? 0.15 : p.reduceFlash ? 0.5 : 1;
    this.bloomPass.enabled = TIERS[this.tier].bloom && p.bloom;
    this.applyDensity();
  }

  private applyDensity(): void { this.density = TIERS[this.tier].density * this.prefs.density; this.u.uGain!.value = TIERS[this.tier].bloom && this.prefs.bloom ? 1 : 1.25; }

  setQuality(q: QualityPref): void {
    this.auto = q === 'auto';
    if (q !== 'auto') { this.dprScale = 1; this.changeTier(q); }
  }

  private changeTier(t: Tier): void {
    if (t === this.tier) { this.resize(); return; }
    this.tier = t;
    this.smokeGeo.instanceCount = SMOKE_DRAWN[t]; this.smokeHead %= SMOKE_DRAWN[t];
    this.makeWater(TIERS[t].reflection);
    this.cosmos.setDetail(t === 'low');
    this.makeComposer();
    this.applyDensity();
    this.resize();
  }

  private stepDown(): void {
    if (this.dprScale > 0.7) { this.dprScale -= 0.2; this.resize(); }
    else if (this.tier !== 'low') { this.dprScale = 1; this.changeTier(this.tier === 'high' ? 'medium' : 'low'); }
  }

  resize(): void {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const dpr = Math.max(0.7, Math.min(window.devicePixelRatio || 1, TIERS[this.tier].dpr) * this.dprScale);
    this.size.set(w, h);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    const aspect = w / h;
    const portrait = aspect < 0.85;
    this.camera.aspect = aspect;
    this.camera.fov = aspect >= 1.3 ? 50 : aspect <= 0.6 ? 62 : 62 - ((aspect - 0.6) / 0.7) * 12;
    this.camera.updateProjectionMatrix();
    const t = Math.tan((this.camera.fov * Math.PI) / 360);
    this.u.uPixel!.value = (2 * t) / (h * dpr);
    this.u.uDpr!.value = dpr * Math.max(1, h / 900);
    (this.u.uMoon!.value as Vector3).set(-0.7 * t * aspect, portrait ? 0.6 : 0.45, -1).normalize();
    const dist = HOME.z - BURST_Z;
    this.halfW = dist * t * aspect;
    this.topY = Math.min(HOME.ly + dist * t - 13, portrait ? 65 : 58);
    this.venue?.fit(this.fitScale);
    this.fg.layout((HOME.z - 38) * t * aspect * 1.02, portrait);
  }

  private get fitScale(): number { return Math.min(1.12, Math.max(0.68, this.halfW / 58)); }

  setSwarm(s: Swarm | null): void {
    if (s === this.swarm) return;
    if (this.swarm) { this.scene.remove(this.swarm.object); this.swarm.dispose(); }
    this.swarm = s;
    if (s) this.scene.add(s.object);
  }

  setCosmos(c: CosmosState | null): void {
    this.cosmos.set(c);
    if (c && !this.compiled) { this.compiled = true; this.cosmos.compile(this.renderer, this.camera, this.scene); }
  }

  setVenue(art: EnvArt | null, solid = true): void {
    this.cosmos.set(null); this.setSwarm(null); // going anywhere, including home, leaves a show's sky behind
    if (!art && !this.venue && !this.travel) return;
    this.travel = { art, solid };
  }
  glow(g: Glow): void { this.venue?.light(this.prefs.reduceFlash ? { ...g, pulse: (g.pulse ?? 0) * 0.25 } : g); }
  setExposure(trails: number): void { this.long = trails; }
  /** Full night sky again (1) is how the app says a show is over: put away whatever a show hung up there. */
  setNight(sky: number): void { this.night = sky; if (sky >= 1) { this.cosmos.set(null); this.setSwarm(null); } }
  setCamera(exposure: number, keep: number): void {
    this.exposure = Math.max(0.3, Math.min(2.2, exposure));
    const was = this.keep > 0; this.keep = Math.max(0, Math.min(0.97, keep));
    if (was !== this.keep > 0) { this.makeComposer(); this.resize(); }
  }

  /** The light in the sky, as the city sees it: quick to rise, slow to settle. */
  private feel(dt: number): void {
    this.energyGoal *= Math.exp(-dt * 0.85);
    this.energy += (this.energyGoal - this.energy) * (1 - Math.exp(-dt * (this.energyGoal > this.energy ? 3.2 : 1.1)));
    this.mood.lerp(this.moodGoal, 1 - Math.exp(-dt * 2.2));
    this.cheer *= Math.exp(-dt * 0.75);
    this.u.uEnergy!.value = this.energy; this.u.uCheer!.value = this.cheer;
  }

  /** Dip to black, change the scenery while nobody can see, come back up. */
  private moveScenery(dt: number): void {
    if (this.travel && this.veil >= 0.995) {
      const { art, solid } = this.travel;
      this.travel = null;
      if (this.venue) { this.scene.remove(this.venue); this.venue.dispose(); this.venue = null; }
      if (art) { this.venue = new Venue(art, this.u, this.tier === 'low', solid); this.venue.fit(this.fitScale); this.scene.add(this.venue); }
      const home = !art || !solid;
      this.city.visible = home; this.fg.group.visible = home;
    }
    this.veil = Math.max(0, Math.min(1, this.veil + (this.travel ? dt * 2.4 : -dt * 1.5)));
    this.finalPass.uniforms.uVeil!.value = this.veil * this.veil * (3 - 2 * this.veil);
    this.venue?.update(dt, this.prefs.reduceMotion);
    // Eyes adapt: while the sky is busy its background steps back, so bursts keep their contrast.
    this.u.uDim!.value += (this.night * (1 - 0.3 * Math.min(1, this.energy)) - this.u.uDim!.value) * Math.min(1, dt * 1.6);
    this.u.uLong!.value += (this.long - this.u.uLong!.value) * Math.min(1, dt * 3);
  }

  shot(pose: Pose, seconds: number): void {
    if (this.prefs.reduceMotion) return;
    this.goal = { ...pose };
    this.ease = Math.max(0.05, seconds);
  }

  private moveCamera(dt: number): void {
    const k = 1 - Math.exp((-dt * 2.6) / this.ease);
    const p = this.pose; const g = this.goal;
    p.x += (g.x - p.x) * k; p.y += (g.y - p.y) * k; p.z += (g.z - p.z) * k;
    p.lx += (g.lx - p.lx) * k; p.ly += (g.ly - p.ly) * k; p.lz += (g.lz - p.lz) * k;
    const zoom = (p.zoom ?? 1) + ((g.zoom ?? 1) - (p.zoom ?? 1)) * k; p.zoom = zoom;
    const still = this.prefs.reduceMotion ? 0 : 1;
    const t = this.real;
    this.shakeAmt *= Math.exp(-dt * 5);
    const s = this.shakeAmt * 0.55 * still;
    this.camera.position.set(p.x + Math.sin(t * 0.13) * 1.1 * still + Math.sin(t * 47) * s, p.y + Math.sin(t * 0.19) * 0.35 * still + Math.sin(t * 53 + 1) * s, p.z);
    this.camera.lookAt(p.lx + Math.sin(t * 0.09) * 0.8 * still, p.ly, p.lz);
    if (Math.abs(this.camera.zoom - zoom) > 1e-4) { this.camera.zoom = zoom; this.camera.updateProjectionMatrix(); }
  }

  frame(realDt: number, simDt: number): void {
    // Before drawing: resizing a canvas wipes it, and a wiped frame is a black blink.
    if (this.auto && this.monitor.push(realDt * 1000)) this.stepDown();
    this.frameNo++;
    this.real += realDt;
    this.u.uReal!.value = this.real;
    this.u.uTime!.value = this.now();
    this.party += (this.partyGoal - this.party) * Math.min(1, realDt * 1.5);
    this.u.uParty!.value = this.party;
    this.lights.update(simDt); this.field.update(simDt); this.feel(simDt);
    this.u.uBends!.value = this.field.count;
    this.finalPass.uniforms.uExposure!.value = this.exposure * (1 - 0.12 * Math.min(1, this.energy));
    if (this.hold) { this.hold.keep = this.keep; this.hold.dt = simDt; }
    this.moveCamera(realDt);
    this.moveScenery(realDt);
    this.finalPass.uniforms.uGlitch!.value = this.real < this.glitchEnd ? this.glitchAmt : 0;
    this.cosmos.update(simDt, this.halfW, this.topY, this.prefs.reduceMotion);
    this.sky.visible = !this.cosmos.covers || this.cosmos.now.gold > 0;
    this.swarm?.update(simDt, { halfW: this.halfW, topY: this.topY, dpr: this.renderer.getPixelRatio(), reduceMotion: this.prefs.reduceMotion });
    const t = this.now();
    for (const { pool, buf, geos } of this.buffers) {
      const active = pool.aliveUntil > t;
      for (const g of geos) g.instanceCount = active ? pool.used : 0;
      if (active) {
        const ranges = pool.takeDirty();
        for (const [s, n] of ranges) buf.addUpdateRange(s * STRIDE, n * STRIDE);
        if (ranges.length) buf.needsUpdate = true;
      }
    }
    this.cosmos.paint(this.renderer);
    this.composer.render(realDt);
  }

  toWorld(cx: number, cy: number): Vec3 {
    const r = this.canvas.getBoundingClientRect();
    const v = new Vector3(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position);
    const k = (BURST_Z - this.camera.position.z) / v.z;
    return { x: this.camera.position.x + v.x * k, y: this.camera.position.y + v.y * k, z: BURST_Z };
  }

  hitsMoon(cx: number, cy: number): boolean {
    const p = (this.u.uMoon!.value as Vector3).clone().multiplyScalar(500).add(this.camera.position).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return p.z < 1 && Math.hypot(((p.x + 1) / 2) * r.width + r.left - cx, ((1 - p.y) / 2) * r.height + r.top - cy) < Math.max(26, r.height * 0.045);
  }

  capture(): HTMLCanvasElement {
    if (this.hold) this.hold.dt = 0;
    this.composer.render(0);
    const out = document.createElement('canvas');
    out.width = this.canvas.width; out.height = this.canvas.height;
    out.getContext('2d')!.drawImage(this.canvas, 0, 0);
    return out;
  }

  clear(): void { this.setSwarm(null); this.cosmos.clear(); this.sky.visible = true; this.field.clear(); this.energy = this.energyGoal = this.cheer = 0; this.trails.clear(); this.heads.clear(); this.live.clear(); this.lights.clear(); this.smokeA.array.fill(-1e4); this.smokeA.needsUpdate = true; for (const b of this.buffers) b.buf.needsUpdate = true; }

  dispose(): void {
    this.setSwarm(null); // it owns its own buffers, and must not be freed twice
    this.venue?.dispose(); this.cosmos.dispose();
    this.disposers.forEach((d) => d());
    this.scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
    this.water.dispose(); this.composer.dispose(); this.bloomPass.dispose(); this.hold?.dispose(); this.renderer.dispose();
  }
}
