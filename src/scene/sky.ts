import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type IUniform } from 'three';
import { FLASH, MAX_FLASHES, NOISE } from '../engine/shaders';

export function createSky(shared: Record<string, IUniform>): Mesh {
  const mat = new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uMoon; uniform float uReal; uniform float uDim;
      ${FLASH} ${NOISE}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 zenith = vec3(0.0022, 0.0045, 0.018);
        vec3 mid = vec3(0.007, 0.014, 0.052);
        vec3 low = vec3(0.075, 0.042, 0.075);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.2, h));
        c = mix(c, zenith, smoothstep(0.15, 0.7, h));
        c += vec3(0.10, 0.045, 0.018) * exp(-h * 20.0);
        // stars
        vec2 sp = vec2(atan(d.x, -d.z) * 70.0, asin(clamp(d.y, -1.0, 1.0)) * 70.0);
        vec2 cell = floor(sp); float r = h21(cell);
        vec2 off = vec2(h21(cell + 3.1), h21(cell + 7.7)) * 0.6 + 0.2;
        float s = smoothstep(0.11, 0.0, length(fract(sp) - off)) * step(0.80, r);
        s *= 0.35 + 0.65 * sin(uReal * (1.0 + r * 3.0) + r * 60.0) * 0.5 + 0.3;
        c += s * vec3(0.55, 0.66, 0.95) * smoothstep(0.04, 0.3, h) * (r - 0.78) * 3.0;
        // moon
        vec3 md = uMoon;
        float m = distance(d, md);
        // Measured on the picture plane, so the moon stays round near the edge of a wide view.
        vec3 dv = (viewMatrix * vec4(d, 0.0)).xyz; vec3 mv = (viewMatrix * vec4(md, 0.0)).xyz;
        float flat_ = mv.z < 0.0 && dv.z < 0.0 ? distance(dv.xy / dv.z, mv.xy / mv.z) : 1.0;
        float disc = smoothstep(0.034, 0.0325, flat_);
        float crater = fbm((d.xy - md.xy) * 60.0 + 4.0);
        c = mix(c, vec3(0.95, 0.88, 0.70) * (0.55 + 0.55 * crater), disc);
        c += vec3(0.20, 0.19, 0.22) * exp(-m * 16.0) * 0.4 + vec3(0.03, 0.04, 0.08) * exp(-m * 3.6);
        // clouds, lit from below by the city and by every burst
        vec2 cp = d.xz / (h + 0.16) * 1.25 + vec2(uReal * 0.006, 0.0);
        float n = fbm(cp + fbm(cp * 0.7) * 0.7);
        float cl = smoothstep(0.46, 0.85, n) * smoothstep(0.02, 0.22, h) * 0.8;
        vec3 cloud = vec3(0.020, 0.022, 0.048) + vec3(0.05, 0.03, 0.03) * exp(-h * 6.0) + vec3(0.16, 0.15, 0.17) * exp(-m * 5.0);
        vec3 glow = vec3(0.0);
        for (int i = 0; i < ${MAX_FLASHES}; i++) {
          vec3 fd = normalize(uFlashPos[i].xyz - cameraPosition);
          float a = distance(d, fd);
          glow += uFlashCol[i] * uFlashPos[i].w * (exp(-a * 6.0) * 0.034 + exp(-a * 2.4) * 0.0045);
        }
        c = mix(c, cloud + glow * 1.7, cl);
        c += glow * (0.45 + 0.75 * n);
        gl_FragColor = vec4(c * uDim, 1.0);
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(10, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
