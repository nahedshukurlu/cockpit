/* Render pipeline: HDR multisampled scene -> ambient occlusion -> bloom -> ACES + sRGB. */
import * as T from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Pipeline {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera, ao: true, exposure: 1, grain: .004 });
    this.aoMat = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { tD: { value: null }, pI: { value: new T.Matrix4() }, P: { value: new T.Matrix4() }, res: { value: new T.Vector2() }, radius: { value: .06 }, inten: { value: 1 }, rev: { value: 0 } }, fragmentShader: `
      varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 pI,P; uniform vec2 res; uniform float radius,inten,rev;
      vec3 vp(vec2 u){ float d=texture2D(tD,u).x; vec4 q=pI*vec4(u*2.-1.,rev>.5?d:d*2.-1.,1.); return q.xyz/q.w; }
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec3 p=vp(vUv); if(-p.z>180.){ gl_FragColor=vec4(1.); return; } vec2 e=1./res;
        vec3 l=vp(vUv-vec2(e.x,0.)),r=vp(vUv+vec2(e.x,0.)),b=vp(vUv-vec2(0.,e.y)),t=vp(vUv+vec2(0.,e.y));
        vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p, dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p; vec3 n=normalize(cross(dx,dy));
        float R=max(radius, -p.z*.012), rs=R*P[1][1]/-p.z*.5; rs=min(rs,.22); float a0=h(gl_FragCoord.xy)*6.2832, j=h(gl_FragCoord.yx+17.), o=0.; const int N=16;
        for(int i=0;i<N;i++){ float f=(float(i)+j)/float(N), a=a0+float(i)*2.39996; vec2 u=vUv+vec2(cos(a)*res.y/res.x,sin(a))*rs*f; vec3 s=vp(u)-p; float d=length(s); o+=max(0.,dot(s,n)/(d+1e-5)-.12)*smoothstep(1.,.0,d/R-.35); }
        gl_FragColor=vec4(vec3(clamp(1.-o/float(N)*2.1*inten,0.,1.)),1.); }` });
    this.blurMat = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { tA: { value: null }, tD: { value: null }, dir: { value: new T.Vector2() }, nf: { value: new T.Vector2() }, rev: { value: 0 } }, fragmentShader: `
      varying vec2 vUv; uniform sampler2D tA; uniform highp sampler2D tD; uniform vec2 dir,nf; uniform float rev; float z(vec2 u){ float d=texture2D(tD,u).x; if(rev>.5) return nf.x*nf.y/(nf.x+d*(nf.y-nf.x)); d=d*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
      void main(){ float c=z(vUv),s=0.,w=0.; for(int i=-4;i<=4;i++){ vec2 u=vUv+dir*float(i); float k=exp(-float(i*i)*.1)*max(0.,1.-abs(z(u)-c)/(c*.012+.002)); if(i==0)k=1.; s+=texture2D(tA,u).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }` });
    this.mixMat = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, transparent: true, uniforms: { tA: { value: null } }, fragmentShader: 'varying vec2 vUv; uniform sampler2D tA; void main(){ gl_FragColor=vec4(texture2D(tA,vUv).rrr,1.); }' });
    this.outMat = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { tC: { value: null }, wb: { value: new T.Vector3(1, 1, 1) }, ex: { value: 1 }, gr: { value: .004 }, res: this.aoMat.uniforms.res }, fragmentShader: `
      varying vec2 vUv; uniform sampler2D tC; uniform float ex,gr; uniform vec3 wb; uniform vec2 res;
      vec3 aces(vec3 c){ c*=ex/.6; mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 q=vUv-.5; vec3 c=texture2D(tC,vUv).rgb; c*=wb*(1.-dot(q,q)*.38); c=aces(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(h(gl_FragCoord.xy)-.5)*gr; gl_FragColor=vec4(c,1.); }` });
    this.fs = new FullScreenQuad(); this.bloom = new UnrealBloomPass(new T.Vector2(2, 2), .1, .55, 1.6); this.samples = 4;
  }
  setSize(w, h, pr) {
    const W = Math.round(w * pr), H = Math.round(h * pr); if (W === this.W && H === this.H && this.rt?.samples === this.samples) return; this.W = W; this.H = H; this.rt?.dispose(); this.a?.dispose(); this.b?.dispose();
    this.rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: this.samples, depthTexture: new T.DepthTexture(W, H, T.FloatType) }); const o = { type: T.UnsignedByteType, depthBuffer: false }, aw = Math.round(W * .6), ah = Math.round(H * .6); this.a = new T.WebGLRenderTarget(aw, ah, o); this.b = new T.WebGLRenderTarget(aw, ah, o); this.aoMat.uniforms.res.value.set(aw, ah); this.bloom.setSize(W, H);
  }
  pass(mat, rt, clear = true) { this.renderer.setRenderTarget(rt); this.fs.material = mat; const a = this.renderer.autoClear; this.renderer.autoClear = clear; this.fs.render(this.renderer); this.renderer.autoClear = a; }
  /* The world is drawn first with its own depth range, then the aircraft on top with a very close near plane. */
  render(inside) {
    const { renderer: r, camera: c, rt } = this, n = c.near, f = c.far; r.setRenderTarget(rt); r.autoClear = false; r.clear(); c.layers.set(1); c.near = this.near ?? (inside ? .9 : .5); c.far = this.far ?? 170000; c.updateProjectionMatrix(); const sh = this.sun.shadow, up = sh.needsUpdate, si = sh.intensity; sh.needsUpdate = false; sh.intensity = inside ? 0 : si * (this.ground ?? 1); r.render(this.scene, c); sh.needsUpdate = up; sh.intensity = si; r.clearDepth(); c.layers.set(0); c.near = n; c.far = f; c.updateProjectionMatrix(); r.render(this.scene, c); r.autoClear = true;
    if (this.ao) { const u = this.aoMat.uniforms, b = this.blurMat.uniforms; u.tD.value = b.tD.value = rt.depthTexture; u.rev.value = b.rev.value = r.state.buffers.depth.getReversed() ? 1 : 0; u.pI.value.copy(c.projectionMatrixInverse); u.P.value.copy(c.projectionMatrix); this.pass(this.aoMat, this.a); b.nf.value.set(c.near, c.far); b.tA.value = this.a.texture; b.dir.value.set(1.2 / this.a.width, 0); this.pass(this.blurMat, this.b); b.tA.value = this.b.texture; b.dir.value.set(0, 1.2 / this.a.height); this.pass(this.blurMat, this.a); }
    if (!this.c || this.c.width !== this.W || this.c.height !== this.H) { this.c?.dispose(); this.c = new T.WebGLRenderTarget(this.W, this.H, { type: T.HalfFloatType, depthBuffer: false }); this.copy ||= new T.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { t: { value: null }, a: { value: null }, k: { value: 1 } }, fragmentShader: 'varying vec2 vUv; uniform sampler2D t,a; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb; gl_FragColor=vec4(min(c,vec3(60.))*mix(1.,texture2D(a,vUv).r,k),1.); }' }); }
    this.copy.uniforms.t.value = rt.texture; this.copy.uniforms.a.value = this.a.texture; this.copy.uniforms.k.value = this.ao ? 1 : 0; this.pass(this.copy, this.c);
    this.bloom.renderToScreen = false; this.bloom.render(r, null, this.c, 0, false); this.outMat.uniforms.tC.value = this.c.texture; this.outMat.uniforms.ex.value = this.exposure; this.outMat.uniforms.gr.value = this.grain; this.pass(this.outMat, null);
  }
}
