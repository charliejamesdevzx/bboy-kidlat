import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh,
  LineSegments, Matrix4, Mesh, Points, Quaternion, ShaderMaterial, Vector3, type IUniform,
} from 'three';
import { FLASH } from '../engine/shaders';
import { createRng, range } from '../engine/rng';
import { hype, SKY_LIGHT } from './live';

type U = Record<string, IUniform>;

const HAZE = /* glsl */ `vec3 haze(vec3 c, float dist) { return mix(c, vec3(0.040, 0.030, 0.062), 1.0 - exp(-max(0.0, dist - 90.0) * 0.0032)); }`;

function buildings(u: U): InstancedMesh {
  const rng = createRng(2027);
  const items: { x: number; y: number; z: number; w: number; h: number; d: number; seed: number; neon: number }[] = [];
  const add = (x: number, z: number, w: number, h: number, d: number, neon = 0, y = 0): void => {
    items.push({ x, y, z, w, h, d, seed: rng(), neon });
  };
  // Three depth layers; heights swell into two districts (uptown and the reclamation area).
  for (const [z, count, span, base] of [[-255, 74, 330, 1.05], [-212, 58, 270, 0.85], [-172, 60, 225, 0.42]] as const) {
    for (let i = 0; i < count; i++) {
      const x = -span + (2 * span * (i + rng() * 0.8)) / count;
      const swell = Math.exp(-(((x + 62) / 52) ** 2)) + 0.8 * Math.exp(-(((x - 60) / 46) ** 2)) + 0.18;
      const h = (5 + rng() * 10 + 42 * swell * rng() ** 1.3) * base;
      const w = range(rng, 5, 10);
      add(x, z + range(rng, -9, 9), w, h, range(rng, 5, 9), rng() > 0.86 ? rng() : 0);
      if (h > 26 && rng() > 0.35) add(x, z, w * 0.6, h * 0.16, 4, 0, h);
      if (h > 32 && rng() > 0.4) add(x, z, 0.5, h * 0.24, 0.5, 0, h * 1.1);
    }
  }
  // Hero towers.
  add(-74, -188, 10, 56, 9, 0.6); add(-74, -188, 13, 3, 11, 0.9, 53); add(-74, -188, 0.7, 11, 0.7, 0, 58);
  add(-52, -196, 9, 45, 8, 0.12); add(-94, -192, 8, 39, 8, 0.95);
  add(54, -200, 10, 48, 9, 0.08); add(54, -200, 5.5, 7, 5, 0.6, 48); add(74, -194, 8, 37, 8, 0.58);

  const mat = new ShaderMaterial({
    uniforms: { ...u },
    vertexShader: /* glsl */ `
      attribute vec2 aInfo; varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec2 vInfo; varying vec3 vS;
      void main() {
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vP = (position + vec3(0.5)) * vS; vN = normal; vInfo = aInfo;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uReal; ${FLASH} ${HAZE} ${SKY_LIGHT}
      varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec2 vInfo; varying vec3 vS;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main() {
        float side = abs(vN.x) > 0.5 ? vP.z : vP.x;
        float width = abs(vN.x) > 0.5 ? vS.z : vS.x;
        vec3 c = vec3(0.010, 0.013, 0.030) * (0.7 + 0.6 * vInfo.x);
        float facing = 0.35 + 0.65 * max(0.0, vN.z);
        if (vN.y < 0.5 && vS.x > 1.0) {
          vec2 g = vec2(side / 0.95, vP.y / 1.25);
          vec2 id = floor(g); vec2 f = fract(g);
          float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.3, f.y) * step(f.y, 0.78);
          float r = h21(id + vInfo.x * 91.0);
          float slow = h21(id + floor(uReal * 0.05 + r * 9.0));
          float on = step(0.50 + 0.3 * vInfo.x, r) * step(0.12, slow);
          vec3 warm = mix(vec3(1.0, 0.62, 0.26), vec3(0.62, 0.80, 1.0), step(0.72, h21(vec2(vInfo.x * 7.0, id.y * 0.11 + r * 0.1))));
          // More rooms switch on as the sky gets busier; every window has its own threshold, so they arrive scattered.
          float need = 0.50 + 0.3 * vInfo.x;
          float boost = 0.24 * min(uEnergy, 1.2);
          float extra = (1.0 - step(need, r)) * smoothstep(need - 0.02, need + 0.02, r + boost) * step(0.02, boost) * step(0.12, slow);
          c += win * (on * (0.16 + 0.62 * r * r) + extra * (0.12 + 0.2 * r)) * warm * facing;
        }
        if (vInfo.y > 0.0) {
          float edge = step(side, 0.4) + step(width - 0.4, side) + step(vS.y - 0.5, vP.y);
          float run = 0.55 + 0.45 * sin(vP.y * 0.35 - uReal * 1.8 + vInfo.x * 9.0);
          c += min(edge, 1.0) * mix(mix(hue(vInfo.y), vec3(1.0), 0.15), uMood, 0.85 * LIT) * run * 0.85;
        }
        if (vS.x < 1.0) c += vec3(1.3, 0.06, 0.04) * step(0.93, vP.y / vS.y) * (0.5 + 0.5 * sin(uReal * 2.4 + vInfo.x * 20.0)) * 2.0;
        c += flashAt(vW, 62.0) * vec3(0.06, 0.065, 0.085) * (vN.y > 0.5 ? 1.5 : facing);
        c = haze(c, distance(vW, cameraPosition));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, items.length);
  const info = new Float32Array(items.length * 2);
  const m = new Matrix4();
  const q = new Quaternion();
  items.forEach((b, i) => {
    m.compose(new Vector3(b.x, b.y + b.h / 2 - 0.5, b.z), q, new Vector3(b.w, b.h + 1, b.d));
    mesh.setMatrixAt(i, m);
    info[i * 2] = b.seed; info[i * 2 + 1] = b.neon;
  });
  mesh.geometry.setAttribute('aInfo', new InstancedBufferAttribute(info, 2));
  mesh.frustumCulled = false;
  return mesh;
}

const ridge = (x: number, k: number): number =>
  Math.sin(x * 0.011 + k) * 0.5 + Math.sin(x * 0.027 + k * 2.1) * 0.28 + Math.sin(x * 0.071 + k * 3.7) * 0.10 + Math.sin(x * 0.19 + k) * 0.035;

function mountains(u: U): Group {
  const g = new Group();
  const layer = (z: number, base: number, amp: number, k: number, tint: Color): void => {
    const n = 220;
    const pos = new Float32Array((n + 1) * 6);
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const x = -620 + (1240 * i) / n;
      pos.set([x, base + amp * ridge(x, k), z, x, -2, z], i * 6);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mesh = new Mesh(geo, new ShaderMaterial({
      side: 2, uniforms: { ...u, uTint: { value: tint } },
      vertexShader: `varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uTint; ${FLASH} varying vec3 vW; void main(){ vec3 c = uTint + vec3(0.050, 0.026, 0.030) * exp(-vW.y * 0.05); c += flashAt(vW, 100.0) * 0.045; gl_FragColor = vec4(c, 1.0); }`,
    }));
    mesh.frustumCulled = false;
    g.add(mesh);
  };
  layer(-430, 62, 36, 1.3, new Color(0.012, 0.016, 0.046));
  layer(-340, 38, 26, 4.2, new Color(0.007, 0.010, 0.030));
  // House lights scattered up the Busay hills.
  const rng = createRng(77);
  const pts: number[] = [];
  const info: number[] = [];
  for (let i = 0; i < 900; i++) {
    const x = range(rng, -330, 330);
    const top = 38 + 26 * ridge(x, 4.2);
    pts.push(x, top * (0.12 + 0.86 * rng() ** 0.8), -338);
    info.push(rng(), rng() ** 3);
  }
  g.add(lightPoints(u, pts, info, 2.1));
  return g;
}

/** Small round lights. Deck lamps (`deck`) also take the sky's colour, chasing away from the two pylons. */
function lightPoints(u: U, pos: number[], info: number[], size: number, deck = false): Points {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aInfo', new BufferAttribute(new Float32Array(info), 2));
  const p = new Points(geo, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...u, uSize: { value: size }, uHype: hype(u).uHype },
    defines: deck ? { DECK: 1 } : {},
    vertexShader: `attribute vec2 aInfo; uniform float uSize; uniform float uReal; uniform float uDpr; uniform float uHype; ${SKY_LIGHT} varying vec3 vC;
      void main(){ vec3 warm = mix(vec3(1.0,0.60,0.25), vec3(0.75,0.86,1.0), step(0.8, aInfo.x)); vC = warm * (0.22 + aInfo.y) * (0.85 + 0.15 * sin(uReal * 2.0 + aInfo.x * 80.0));
      #ifdef DECK
        float d = min(abs(position.x - ${PYLON_X[0]}), abs(position.x - ${PYLON_X[1]}));
        float chase = pow(0.5 + 0.5 * cos(d * 0.16 - uReal * 5.0), 6.0);
        vC = mix(vC, uMood * (0.7 + chase * (0.6 + 1.1 * uHype) * uCalm), 0.9 * LIT);
      #else
        // The waterfront breathes with the show.
        float e = min(uEnergy, 1.2);
        vC *= 1.0 + e * (0.16 + 0.22 * uCalm * sin(uReal * 1.7 + position.x * 0.05));
        vC = mix(vC, uMood * dot(vC, vec3(0.45)), 0.3 * LIT);
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uSize * uDpr * (0.7 + aInfo.y); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * smoothstep(1.0, 0.0, d), 1.0); }`,
  }));
  p.frustumCulled = false;
  return p;
}

/** A cable-stayed bridge inspired by the Cebu-Cordova Link Expressway, crossing the channel at an angle. */
// Where the two pylons stand along the deck (s), and their x, for the deck-lamp chase.
const PYLONS = [0.30, 0.62] as const;
const PYLON_X = PYLONS.map((s) => (150 - 365 * s).toFixed(1));

function bridge(u: U): Group {
  const g = new Group();
  const A = new Vector3(150, 9, -62);
  const B = new Vector3(-215, 9, -188);
  const at = (s: number, y = 0): Vector3 => new Vector3().lerpVectors(A, B, s).setY(y);
  const dir = new Vector3().subVectors(B, A).normalize();
  const across = new Vector3(-dir.z, 0, dir.x);
  const rot = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), dir);
  const deckY = (s: number): number => 7.5 + 4.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, s * 1.1 - 0.05)));

  const solid = new ShaderMaterial({
    uniforms: { ...u },
    vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uReal; ${FLASH} ${HAZE} ${SKY_LIGHT} varying vec3 vW; varying vec3 vN;
      void main(){ float up = clamp(vW.y / 48.0, 0.0, 1.0);
        vec3 lamp = mix(vec3(1.0, 0.56, 0.16), vec3(0.16, 0.42, 1.0), smoothstep(0.2, 0.95, up));
        lamp = mix(lamp, uMood, 0.85 * LIT);
        float f = 0.3 + 0.7 * abs(vN.z);
        vec3 c = lamp * (vW.y > 13.0 ? 0.24 + 0.24 * up : 0.085) * f + flashAt(vW, 50.0) * 0.12;
        gl_FragColor = vec4(haze(c, distance(vW, cameraPosition) * 0.75), 1.0); }`,
  });
  const beam = (p: Vector3, q: Vector3, w: number, d: number): void => {
    const v = new Vector3().subVectors(q, p);
    const m = new Mesh(new BoxGeometry(w, v.length(), d), solid);
    m.position.copy(p).addScaledVector(v, 0.5);
    m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), v.normalize());
    g.add(m);
  };
  const N = 46;
  for (let i = 0; i < N; i++) {
    const p = at(i / N, deckY(i / N));
    const q = at((i + 1) / N, deckY((i + 1) / N));
    const m = new Mesh(new BoxGeometry(p.distanceTo(q) + 0.3, 1.0, 5), solid);
    m.position.addVectors(p, q).multiplyScalar(0.5);
    m.quaternion.copy(rot);
    g.add(m);
    if (i % 3 === 0 && !(i > 11 && i < 31)) beam(new Vector3(p.x, -2, p.z), p, 1.6, 1.6);
  }
  const cab: number[] = [];
  const cabInfo: number[] = [];
  for (const s of PYLONS) {
    const top = at(s, 52);
    for (const side of [-1, 1]) {
      const foot = at(s, -2).addScaledVector(across, side * 2.4);
      const knee = at(s, deckY(s)).addScaledVector(across, side * 5.4);
      const neck = at(s, 40).addScaledVector(across, side * 0.9);
      beam(foot, knee, 2, 2); beam(knee, neck, 1.7, 1.7);
    }
    beam(at(s, 39), top, 2.1, 2.1);
    // The cross finial, a nod to Magellan's Cross.
    const cy = 47.5;
    beam(at(s, cy).addScaledVector(dir, -3.6), at(s, cy).addScaledVector(dir, 3.6), 1.2, 1.2);
    for (let i = 1; i <= 15; i++) for (const way of [-1, 1]) for (const side of [-1, 1]) {
      const e = s + way * i * 0.0098;
      const p = at(s, 27 + i * 0.95);
      const q = at(e, deckY(e) + 0.5).addScaledVector(across, side * 2.3);
      cab.push(p.x, p.y, p.z, q.x, q.y, q.z);
      cabInfo.push(1, i / 15, 0, i / 15);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(cab), 3));
  geo.setAttribute('aInfo', new BufferAttribute(new Float32Array(cabInfo), 2));
  const cables = new LineSegments(geo, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...u, uHype: hype(u).uHype },
    vertexShader: `attribute vec2 aInfo; varying vec2 vI; varying vec3 vW; void main(){ vI = aInfo; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uReal; uniform float uParty; uniform float uHype; ${FLASH} ${SKY_LIGHT} varying vec2 vI; varying vec3 vW;
      void main(){ float wave = 0.5 + 0.5 * sin(vI.x * 5.0 - uReal * (1.4 + uParty * 4.0) + vI.y * 5.0);
        vec3 c = mix(vec3(0.10, 0.30, 1.0), vec3(1.0, 0.70, 0.20), wave);
        c = mix(c, uMood, 0.9 * LIT) * (0.20 + 0.42 * wave * (1.0 + uParty));
        // vI.x is 1 at the pylon top and 0 at the deck: pulses run outward, brighter on a big moment.
        float chase = pow(0.5 + 0.5 * cos(6.28318 * ((1.0 - vI.x) * 1.3 - uReal * 0.8 + vI.y * 0.35)), 8.0);
        c += mix(uMood, vec3(1.0), 0.12) * chase * LIT * uCalm * (0.4 + 0.9 * uHype);
        gl_FragColor = vec4(c + flashAt(vW, 50.0) * 0.10, 1.0); }`,
  }));
  cables.frustumCulled = false;
  cables.onBeforeRender = hype(u).tick;
  g.add(cables);

  // Deck lamps, then traffic streaming both ways.
  const lamps: number[] = [];
  const li: number[] = [];
  for (let i = 0; i <= 120; i++) { const p = at(i / 120, deckY(i / 120) + 1.6); lamps.push(p.x, p.y, p.z); li.push(0.3, 0.8); }
  g.add(lightPoints(u, lamps, li, 3, true));
  const n = 90;
  const car = new BufferGeometry();
  const cd = new Float32Array(n * 3);
  const rng = createRng(5);
  for (let i = 0; i < n; i++) cd.set([rng(), i % 2, rng()], i * 3);
  car.setAttribute('position', new BufferAttribute(cd, 3));
  const cars = new Points(car, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...u, uA: { value: A }, uB: { value: B } },
    vertexShader: `uniform float uReal; uniform float uDpr; uniform vec3 uA; uniform vec3 uB; varying vec3 vC;
      void main(){ float s = fract(position.x + uReal * (0.010 + 0.008 * position.z) * (position.y > 0.5 ? 1.0 : -1.0));
        vec3 p = mix(uA, uB, s); p.y = 8.6 + 4.5 * sin(3.14159 * clamp(s * 1.1 - 0.05, 0.0, 1.0)); p.z += position.y > 0.5 ? 1.0 : -1.0;
        vC = position.y > 0.5 ? vec3(1.0, 0.10, 0.05) : vec3(1.0, 0.93, 0.78); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_PointSize = uDpr * 2.6; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * smoothstep(1.0, 0.0, d), 1.0); }`,
  }));
  cars.frustumCulled = false;
  g.add(cars);
  return g;
}

export function createCity(u: U): Group {
  const g = new Group();
  g.add(mountains(u), buildings(u), bridge(u));
  // Low-lying waterfront lights so the shoreline reads as a continuous glow.
  const rng = createRng(9);
  const pts: number[] = [];
  const info: number[] = [];
  for (let i = 0; i < 420; i++) { pts.push(range(rng, -260, 260), range(rng, 0.6, 5), range(rng, -164, -156)); info.push(rng(), rng() ** 2 * 1.2); }
  g.add(lightPoints(u, pts, info, 2.6));
  return g;
}
