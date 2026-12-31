import { PlaneGeometry, type IUniform, type ShaderMaterial } from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { NOISE } from '../engine/shaders';

export function createWater(shared: Record<string, IUniform>, size: number): Reflector {
  const w = new Reflector(new PlaneGeometry(1300, 260), {
    textureWidth: size, textureHeight: size, multisample: 0, clipBias: 0.001,
    shader: {
      name: 'Channel',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uReal: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vW;
        void main() { vUv4 = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color; uniform sampler2D tDiffuse; uniform float uReal; varying vec4 vUv4; varying vec3 vW;
        ${NOISE}
        void main() {
          vec2 uv = vUv4.xy / vUv4.w;
          float dist = distance(vW, cameraPosition);
          vec2 p = vW.xz * vec2(0.16, 0.42);
          float n1 = vnoise(p + vec2(uReal * 0.25, uReal * 0.55)) - 0.5;
          float n2 = vnoise(p * 2.7 - vec2(uReal * 0.4, uReal * 0.9)) - 0.5;
          float near = clamp(40.0 / dist, 0.12, 1.0);
          vec2 off = vec2(n1 * 0.6 + n2 * 0.4, n1 + n2 * 0.7) * vec2(0.022, 0.055) * near;
          // Smear vertically: long broken columns of light, the way night water really looks.
          vec3 c = vec3(0.0); float sum = 0.0;
          for (int i = -3; i <= 3; i++) {
            float f = float(i); float wgt = exp(-f * f * 0.16);
            vec2 q = uv + off + vec2(n2 * 0.004 * f, f * 0.013 * (0.4 + near));
            c += min(texture2D(tDiffuse, clamp(q, 0.001, 0.999)).rgb, vec3(3.0)) * wgt; sum += wgt;
          }
          c /= sum;
          float fres = 0.42 + 0.5 * pow(1.0 - clamp((cameraPosition.y - vW.y) / dist, 0.0, 1.0), 4.0);
          c = c * fres * (0.86 + 0.5 * (n1 + n2)) + color;
          float glint = smoothstep(0.62, 0.95, n1 + n2 + 0.1);
          c += glint * vec3(0.05, 0.07, 0.13) * near;
          gl_FragColor = vec4(c, 1.0);
        }`,
    },
  });
  const m = w.material as ShaderMaterial;
  m.uniforms.uReal = shared.uReal!;
  m.uniforms.color!.value.setRGB(0.0022, 0.005, 0.014);
  w.rotation.x = -Math.PI / 2;
  w.position.set(0, 0, -35);
  return w;
}
