import {
  AdditiveBlending, CanvasTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Mesh, PlaneGeometry, ShaderMaterial, type IUniform,
} from 'three';
import { FLASH } from '../engine/shaders';
import { paintBanca, paintCrowd, paintJeepney, paintPalm, paintStore, paintSugbo, type Painted } from './art';
import { crowdColumns, stringBanca } from './crowd';
import { hype, SKY_LIGHT } from './live';

type U = Record<string, IUniform>;

type Kind = 'still' | 'boat' | 'jeep' | 'crowd';

function prop(u: U, art: Painted, w: number, h: number, order: number, sway = 0, bob = 0, kind: Kind = 'still'): Mesh {
  const tex = (c: HTMLCanvasElement): CanvasTexture => {
    const t = new CanvasTexture(c);
    t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4;
    return t;
  };
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { ...u, tA: { value: tex(art.albedo) }, tG: { value: tex(art.glow) }, uSway: { value: sway }, uBob: { value: bob }, uHype: hype(u).uHype },
    defines: kind === 'still' ? {} : { [kind.toUpperCase()]: 1 },
    vertexShader: /* glsl */ `
      uniform float uReal; uniform float uSway; uniform float uBob; uniform float uHype; ${SKY_LIGHT}
      varying vec2 vUv; varying vec3 vW;
      #ifdef CROWD
      attribute vec4 aCol; varying vec4 vHop; varying vec2 vPhone;
      #endif
      void main() { vUv = uv; vec3 p = position; p.x += uSway * uv.y * uv.y * sin(uReal * 0.9 + uv.y * 2.0);
      #ifdef BOAT
        // Choppier and rocking while the sky is busy; only the size changes, so nothing jumps.
        float e = LIT * uCalm; float ph = modelMatrix[3].x;
        float an = 0.055 * e * sin(uReal * 1.7 + ph);
        p.xy = mat2(cos(an), sin(an), -sin(an), cos(an)) * p.xy;
      #endif
        vec4 w = modelMatrix * vec4(p, 1.0); w.y += uBob * sin(uReal * 1.1) * uCalm;
      #ifdef BOAT
        w.y += uBob * e * 0.8 * sin(uReal * 2.3 + ph);
      #endif
      #ifdef JEEP
        w.y += 0.3 * uHype * uCalm * abs(sin(uReal * 6.5));
      #endif
      #ifdef CROWD
        // Each column is one spectator: own rhythm and height. The offsets are in texels of the painted strip.
        float ph = aCol.x * 40.0 + modelMatrix[3].x;
        float hop = uHype * uCalm * (4.0 + 17.0 * aCol.y) * abs(sin(uReal * (5.5 + 2.5 * aCol.x) + ph));
        float lean = uCalm * (1.2 + 2.3 * LIT) * sin(uReal * (1.1 + 0.6 * aCol.y) + ph);
        vHop = vec4(lean, hop, fract(ph * 0.618), aCol.y); vPhone = aCol.zw;
      #endif
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tA; uniform sampler2D tG; uniform float uReal; uniform float uHype; ${SKY_LIGHT} ${FLASH}
      varying vec2 vUv; varying vec3 vW;
      #ifdef CROWD
      varying vec4 vHop; varying vec2 vPhone;
      const float RAIL = 1.0 - 206.0 / 300.0;
      #endif
      void main() {
        vec2 uv = vUv;
      #ifdef CROWD
        // People move, the balustrade does not. Below the rail line a hopping body is stretched, not cut off.
        if (uv.y > RAIL) {
          uv.x += vHop.x / 2048.0 * min(1.0, (uv.y - RAIL) * 3.0);
          uv.y = max(uv.y - vHop.y / 300.0, RAIL + 0.008);
        }
      #endif
        vec4 a = texture2D(tA, uv);
        float lamp = 0.0;
      #ifdef CROWD
        // Some raise a phone light on the big ones; each twinkles slowly on its own.
        if (vHop.z < 0.55) {
          float d = length((uv - vPhone) * vec2(2048.0, 300.0));
          lamp = smoothstep(7.0, 2.0, d) * smoothstep(0.12, 0.6, uHype) * (0.7 + 0.3 * uCalm * sin(uReal * 5.0 + vHop.z * 60.0));
        }
      #endif
        if (a.a < 0.02 && lamp < 0.02) discard;
        vec3 al = pow(a.rgb, vec3(2.2)); vec3 gl = pow(texture2D(tG, uv).rgb, vec3(2.2));
        float tw = 0.86 + 0.14 * sin(uReal * 2.4 + floor(uv.x * 32.0) * 2.1);
      #ifdef BOAT
        gl = mix(gl, uMood * max(gl.r, max(gl.g, gl.b)) * (1.0 + 0.7 * uHype), 0.9 * LIT);
      #endif
      #ifdef JEEP
        // Only the two strings of running lights change colour, with a soft wash around the roof one.
        float roof = exp(-pow((uv.y - 0.7875) * 34.0, 2.0)) * step(0.22, uv.x);
        float hood = step(uv.x, 0.25) * step(0.29, uv.y) * step(uv.y, 0.35) * step(0.07, uv.x);
        float run = min(1.0, roof * 1.5 + hood);
        gl = mix(gl, uMood * max(gl.r, max(gl.g, gl.b)) * 1.6, run * LIT);
        gl += uMood * (roof * 0.22 + 0.012) * LIT * (1.0 + uHype * uCalm);
      #endif
        vec3 c = al * (vec3(0.055, 0.065, 0.125) + flashAt(vW, 52.0) * 0.36) + gl * 0.95 * tw;
        c = mix(c, vec3(0.75, 0.85, 1.0), lamp);
        gl_FragColor = vec4(c, max(a.a, lamp));
      }`,
  });
  const m = new Mesh(new PlaneGeometry(w, h), mat);
  m.renderOrder = order; m.frustumCulled = false;
  return m;
}

/** Giant capiz lanterns drawn entirely in the fragment shader, patterns chasing like San Fernando parols. */
function parols(u: U, spots: number[][]): Mesh {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aSpot', new InstancedBufferAttribute(new Float32Array(spots.flat()), 4));
  geo.instanceCount = spots.length;
  const m = new Mesh(geo, new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: { ...u },
    vertexShader: `attribute vec4 aSpot; uniform float uReal; ${SKY_LIGHT} varying vec2 vP; varying float vS; varying float vB;
      void main(){ vP = position.xy * 1.35; vS = fract(aSpot.x * 0.37 + aSpot.y * 0.91); float an = 0.07 * sin(uReal * 1.1 + aSpot.x);
        vec2 q = mat2(cos(an), sin(an), -sin(an), cos(an)) * (vP - vec2(0.0, 1.2)) + vec2(0.0, 1.2);
        // A slow breath with the show, each lantern on its own beat.
        float breath = min(uEnergy, 1.2) * uCalm * (0.5 + 0.5 * sin(uReal * 1.8 + vS * 6.28)); vB = 1.0 + 0.22 * breath;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aSpot.xyz + vec3(q * aSpot.w * (1.0 + 0.035 * breath), 0.0), 1.0); }`,
    fragmentShader: `uniform float uReal; varying vec2 vP; varying float vS; varying float vB;
      vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0,4.0,2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main(){ vec2 p = vP; float r = length(p); float an = atan(p.x, p.y); float seg = 6.28318 / 5.0;
        float f = abs(mod(an + seg * 0.5, seg) - seg * 0.5);
        float starR = 0.40 / cos(f) / (0.40 + 0.98 * f / (seg * 0.5));
        float inside = smoothstep(starR + 0.02, starR - 0.01, r);
        float ring = smoothstep(0.055, 0.02, abs(r - 0.97)) * step(0.35, fract(an * 6.36));
        float spokes = smoothstep(0.02, 0.05, f);
        float t = floor(uReal * 2.2 + vS * 8.0);
        float band = floor(r * 6.0);
        vec3 c = hue(fract(band * 0.17 + t * 0.13 + vS)) * inside * (0.45 + 0.55 * spokes) * (0.55 + 0.45 * sin(uReal * 3.0 - r * 9.0));
        c += vec3(1.0, 0.82, 0.42) * smoothstep(0.16, 0.05, r) * 0.9;
        c += hue(fract(an * 0.159 + uReal * 0.12)) * ring * 0.8;
        c += vec3(1.0, 0.75, 0.3) * smoothstep(0.03, 0.0, abs(r - starR)) * step(r, 0.95) * 0.7;
        for (int i = -1; i <= 1; i += 2) { float x = p.x - float(i) * 0.36; c += vec3(1.0, 0.45, 0.2) * step(p.y, -0.72) * step(-1.3, p.y) * smoothstep(0.05, 0.0, abs(x - 0.03 * sin(p.y * 9.0 + uReal * 2.0))) * 0.5; }
        gl_FragColor = vec4(c * 0.85 * vB, 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 30;
  return m;
}

/** Fiesta banderitas on sagging lines. */
function banderitas(u: U, lines: number[][]): Mesh {
  const pos: number[] = []; const col: number[] = []; const idx: number[] = [];
  const pal = [[0.8, 0.04, 0.06], [0.95, 0.6, 0.04], [0.04, 0.14, 0.75], [0.85, 0.85, 0.8], [0.05, 0.5, 0.2], [0.8, 0.15, 0.5]];
  let k = 0;
  for (const [x0, y0, x1, y1, z, sag] of lines as [number, number, number, number, number, number][]) {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.05);
    const p = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t)];
    for (let i = 0; i < n; i++) {
      const a = p(i / n); const b = p((i + 0.8) / n); const c = pal[i % pal.length]!; const v = pos.length / 3;
      pos.push(a[0], a[1], z, b[0], b[1], z, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1.0, z);
      for (let j = 0; j < 3; j++) col.push(c[0]!, c[1]!, c[2]!, j === 2 ? k++ : -1);
      idx.push(v, v + 1, v + 2);
    }
  }
  const geo = new InstancedBufferGeometry();
  geo.instanceCount = 1;
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aCol', new BufferAttribute(new Float32Array(col), 4));
  geo.setIndex(idx);
  const m = new Mesh(geo, new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, uniforms: { ...u },
    vertexShader: `attribute vec4 aCol; uniform float uReal; varying vec3 vC; varying vec3 vW;
      void main(){ vC = aCol.rgb; vec3 p = position; if (aCol.w >= 0.0) p.x += 0.28 * sin(uReal * 2.2 + aCol.w * 0.7);
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${FLASH} varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(vC * (vec3(0.07, 0.07, 0.12) + flashAt(vW, 52.0) * 0.5), 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 28;
  return m;
}

export interface Foreground { group: Group; layout(halfWidth: number, portrait: boolean): void }

export function createForeground(u: U): Foreground {
  const group = new Group();
  const Z = 38;
  const left = new Group(); const right = new Group();
  const store = prop(u, paintStore(), 12.4, 11.3, 20); store.position.set(5.6, 4.6, Z);
  const palm = paintPalm();
  const palmL = prop(u, palm, 11, 15.5, 18, 0.35); palmL.position.set(13.6, 6.6, Z - 3);
  const jeep = prop(u, paintJeepney(), 13.4, 6.3, 21, 0, 0, 'jeep'); jeep.position.set(-7.0, 2.7, Z + 0.5);
  const palmR = prop(u, palm, 12, 17, 18, 0.4); palmR.position.set(-1.6, 7.4, Z - 3); palmR.scale.x = -1;
  left.add(palmL, store, banderitas(u, [[-1, 21, 13, 13.6, Z, 1.6], [-1, 16.5, 11, 10.6, Z, 0.9]]), parols(u, [[2.6, 16.6, Z, 1.9], [8.4, 13.1, Z, 1.15]]));
  right.add(palmR, jeep, banderitas(u, [[1, 21, -14, 14.2, Z, 1.6], [1, 15.8, -9, 11.4, Z, 0.9]]), parols(u, [[-3.2, 16.4, Z, 1.9], [-9.2, 13.4, Z, 1.15]]));
  const crowdArt = paintCrowd();
  const columns = crowdColumns(crowdArt.albedo, 46, 6.7);
  const [crowd, crowdL, crowdR] = [0, -46, 46].map((x) => {
    const m = prop(u, crowdArt, 46, 6.7, 24, 0, 0, 'crowd'); m.geometry = columns; m.position.set(x, 1.5, Z + 3);
    return m;
  }) as [Mesh, Mesh, Mesh];
  crowd.onBeforeRender = hype(u).tick;
  const banca = stringBanca(paintBanca());
  const b1 = prop(u, banca, 13, 5, 10, 0, 0.18, 'boat'); b1.position.set(-14, 1.1, -8);
  const b2 = prop(u, banca, 11, 4.3, 9, 0, 0.14, 'boat'); b2.position.set(20, 0.9, -34); b2.scale.x = -1;
  const sugbo = prop(u, paintSugbo(), 38, 9.4, 5); sugbo.position.set(-48, 4.6, -150);
  group.add(left, right, crowd, crowdL, crowdR, b1, b2, sugbo);
  return {
    group,
    layout(halfWidth, portrait) {
      const s = portrait ? 0.62 : 1;
      left.scale.set(s, s, 1); right.scale.set(s, s, 1);
      left.position.set(-halfWidth - (portrait ? 1.6 : 0.4), portrait ? 0.6 : 0, 0);
      right.position.set(halfWidth + (portrait ? 2.2 : 0.4), portrait ? 0.4 : 0, 0);
      b1.position.x = portrait ? -7 : -14; b2.position.x = portrait ? 9 : 20;
      sugbo.scale.setScalar(portrait ? 0.75 : 1); sugbo.position.x = portrait ? -12 : -48;
    },
  };
}
