import { HalfFloatType, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { holdFrag, screenVert } from './shaders';

/** Film left open. Owns two buffers, and only while a long exposure is running. */
export class HoldPass extends Pass {
  /** Fraction of the memory left after one second. */
  keep = 0.75;
  dt = 1 / 60;
  private mat = new ShaderMaterial({ uniforms: { tDiffuse: { value: null }, tHold: { value: null }, uKeep: { value: 0 } }, vertexShader: screenVert, fragmentShader: holdFrag, depthTest: false, depthWrite: false });
  private quad = new FullScreenQuad(this.mat);
  private a = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private b = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private fresh = true;

  override setSize(w: number, h: number): void { this.a.setSize(w, h); this.b.setSize(w, h); this.fresh = true; }

  override render(r: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget): void {
    const u = this.mat.uniforms;
    u.tDiffuse!.value = read.texture; u.tHold!.value = this.a.texture;
    u.uKeep!.value = this.fresh ? 0 : this.keep ** this.dt;
    this.fresh = false;
    r.setRenderTarget(this.b); this.quad.render(r);
    // The picture shown is the memory itself.
    u.tDiffuse!.value = this.b.texture; u.uKeep!.value = 0;
    r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r);
    [this.a, this.b] = [this.b, this.a];
  }

  override dispose(): void { this.a.dispose(); this.b.dispose(); this.mat.dispose(); this.quad.dispose(); }
}
