import { AdditiveBlending, CanvasTexture, CustomBlending, Group, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type IUniform } from 'three';
import { FLASH, NOISE } from '../engine/shaders';
import type { RGB } from '../engine/particle';
import type { EnvArt } from './pen';
import { paint } from './venue-paint';

/** What a show can ask of the buildings. Everything eases; nothing strobes. */
export interface Glow { a?: RGB; b?: RGB; neon?: number; windows?: number; speed?: number; aurora?: number; pulse?: number }

const VERT = `varying vec2 vUv; varying vec3 vW; varying vec2 vL; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vL = position.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** A destination: distant skyline, landmark, and northern lights, each one quad. */
export class Venue extends Group {
  readonly lights: Record<string, IUniform> = {
    uA: { value: new Vector3(0.3, 0.6, 1.6) }, uB: { value: new Vector3(1.5, 0.7, 0.1) },
    uNeon: { value: 0.5 }, uWin: { value: 0.8 }, uSpeed: { value: 1 }, uPulse: { value: 0 }, uAurora: { value: 0 }, uSolid: { value: 1 },
  };
  private goal = { a: new Vector3(0.3, 0.6, 1.6), b: new Vector3(1.5, 0.7, 0.1), neon: 0.5, windows: 0.8, aurora: 0 };
  private phase = { value: 0 };
  private speed = 1;
  private near: Mesh;

  /** `solid` false keeps only the light: the landmark as a drawing in the air over Cebu. */
  constructor(art: EnvArt, shared: Record<string, IUniform>, small: boolean, readonly solid: boolean) {
    super();
    const n = small ? 1024 : 2048;
    this.lights.uSolid!.value = solid ? 1 : 0;
    this.near = this.layer(paint((p) => art.near(p), n, n / 2, 64, 64, 11), 128, 64, -34.5, shared, 1);
    this.add(this.near);
    if (!solid) return;
    this.add(this.layer(paint((p) => art.far(p), n, n / 8, 220, 55, 12), 440, 55, -165, shared, 0.55));
    const aurora = new Mesh(new PlaneGeometry(560, 170), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...shared, ...this.lights }, vertexShader: VERT,
      fragmentShader: `uniform float uReal; uniform float uAurora; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv; ${NOISE}
        void main(){
          if (uAurora < 0.004) discard;
          vec3 c = vec3(0.0); float x = vUv.x * 7.0; float t = uReal * 0.16;
          for (int i = 0; i < 3; i++) {
            float f = float(i);
            float base = 0.20 + 0.15 * f + 0.13 * (vnoise(vec2(x * 0.55 + f * 9.0, t + f)) - 0.5) + 0.05 * sin(x * 1.3 + t * 3.0 + f * 2.0);
            float d = vUv.y - base;
            float rays = 0.45 + 0.75 * vnoise(vec2(x * 7.0 + 3.0 * vnoise(vec2(x, t)), t * 2.2 + f * 5.0));
            float body = smoothstep(-0.012, 0.03, d) * exp(-max(d, 0.0) * (5.5 + f));
            c += mix(uA, uB, clamp(d * 3.2 + f * 0.16, 0.0, 1.0)) * body * rays * (0.30 - 0.05 * f);
          }
          float edge = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x) * smoothstep(1.0, 0.7, vUv.y);
          gl_FragColor = vec4(c * edge * uAurora, 1.0);
        }`,
    }));
    aurora.position.set(0, 78, -230); aurora.renderOrder = -5; aurora.frustumCulled = false;
    this.add(aurora);
  }

  private layer(c: HTMLCanvasElement, w: number, h: number, z: number, shared: Record<string, IUniform>, gain: number): Mesh {
    const map = new CanvasTexture(c);
    map.premultiplyAlpha = false; map.minFilter = LinearFilter; map.generateMipmaps = false; map.anisotropy = 4;
    const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { ...shared, ...this.lights, uMap: { value: map }, uPhase: this.phase, uGain: { value: gain } }, vertexShader: VERT,
      fragmentShader: `uniform sampler2D uMap; uniform float uReal; uniform float uPhase; uniform float uNeon; uniform float uWin; uniform float uPulse; uniform float uSolid; uniform float uGain;
        uniform vec3 uA; uniform vec3 uB; varying vec2 vUv; varying vec3 vW; varying vec2 vL; ${FLASH} ${NOISE}
        void main(){
          vec4 m = texture2D(uMap, vUv); if (m.a < 0.01) discard;
          float solid = m.a * uSolid;
          vec3 c = (vec3(0.010, 0.013, 0.030) + vec3(0.030, 0.036, 0.062) * m.r + vec3(0.03, 0.016, 0.012) * exp(-vW.y * 0.12)) * uGain;
          c += flashAt(vW, 34.0) * vec3(0.05, 0.05, 0.062) * (0.35 + m.r) * uGain;
          float r = h21(floor(vL * vec2(1.6, 1.3)));
          vec3 warm = mix(vec3(1.0, 0.60, 0.25), vec3(0.65, 0.82, 1.0), step(0.78, r));
          c += warm * m.g * uWin * (0.35 + 0.65 * r) * 0.62 * uGain;
          // Light climbs the architecture in soft bands and swells on the beat.
          float wave = 0.5 + 0.5 * sin(vL.y * 0.34 - uPhase + abs(vL.x) * 0.09);
          float tint = 0.5 + 0.5 * sin(vL.y * 0.12 + vL.x * 0.05 - uPhase * 0.31);
          vec3 light = mix(uA, uB, smoothstep(0.25, 0.75, tint)) * m.b * uNeon * (0.42 + 0.58 * wave) * (1.0 + 0.8 * uPulse) * uGain;
          gl_FragColor = vec4(c * solid + light * (uSolid > 0.5 ? 1.0 : 0.62 * m.a), solid);
        }`,
    }));
    m.position.set(0, h / 2 - 0.2, z); m.frustumCulled = false; m.renderOrder = z < -100 ? -4 : 2;
    m.userData.map = map;
    return m;
  }

  /** Landmarks shrink with the fireworks on narrow screens so launch points stay on the building. */
  fit(k: number): void { this.near.scale.setScalar(k); this.near.position.y = 32 * k - 0.2; }

  light(g: Glow): void {
    if (g.a) this.goal.a.set(...g.a); if (g.b) this.goal.b.set(...g.b);
    if (g.neon !== undefined) this.goal.neon = g.neon;
    if (g.windows !== undefined) this.goal.windows = g.windows;
    if (g.aurora !== undefined) this.goal.aurora = g.aurora;
    if (g.speed !== undefined) this.speed = g.speed;
    if (g.pulse) this.lights.uPulse!.value = Math.min(1, (this.lights.uPulse!.value as number) + g.pulse);
  }

  update(dt: number, still: boolean): void {
    const k = Math.min(1, dt * 2.6); const u = this.lights;
    (u.uA!.value as Vector3).lerp(this.goal.a, k); (u.uB!.value as Vector3).lerp(this.goal.b, k);
    u.uNeon!.value += (this.goal.neon - u.uNeon!.value) * k;
    u.uWin!.value += (this.goal.windows - u.uWin!.value) * k;
    u.uAurora!.value += (this.goal.aurora - u.uAurora!.value) * k * 0.6;
    u.uPulse!.value *= Math.exp(-dt * 2.4);
    this.phase.value += dt * 2.4 * this.speed * (still ? 0.25 : 1);
  }

  dispose(): void {
    this.traverse((o) => { if (o instanceof Mesh) { (o.userData.map as CanvasTexture | undefined)?.dispose(); o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
  }
}
