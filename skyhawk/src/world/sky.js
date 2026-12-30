import * as T from 'three';
import { add, HAZE, U } from './common.js';
export async function buildSky(scene) {
  const t = await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'hdri/sky_4k.jpg'); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearFilter; t.generateMipmaps = false;
  const m = new T.ShaderMaterial({ depthWrite: false, depthTest: false, side: T.BackSide, uniforms: { ...U, m: { value: t } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.); }', fragmentShader: HAZE + `varying vec3 d; uniform sampler2D m; void main(){ vec3 q=normalize(d); vec2 u=vec2(atan(q.z,q.x)*.15915494+.5, asin(clamp(abs(q.y)+.004,0.,1.))*.31830989+.5); vec3 r=texture2D(m,u).rgb, c=min(r/max(1.-r,vec3(.004)),vec3(40.));
    if(night>.5){ vec3 n=c*vec3(.35,.45,.8)*.018+vec3(.0012,.0018,.0042); vec3 g=floor(q*210.); float h=fract(sin(dot(g,vec3(12.99,78.23,37.72)))*43758.5); vec3 f=fract(q*210.)-.5; n+=step(.9965,h)*exp(-dot(f,f)*22.)*(.15+.5*fract(h*917.))*max(0.,1.-dot(c,vec3(.55))); c=n; }
    float alt=cameraPosition.y+org.y, up=smoothstep(1800.,4600.,alt), hi=smoothstep(3000.,11500.,alt); if(night<.5){ float s=max(dot(q,sunDir),0.), e=1.-exp(-max(q.y,0.)*mix(4.2,5.5,hi)); vec3 b=mix(hazeCol*1.02,mix(vec3(.13,.27,.60),vec3(.035,.095,.31),hi),e)+hazeSun*(.22*pow(s,8.)+.6*pow(s,90.))+vec3(38.,35.,30.)*smoothstep(.99985,.99996,s); c=mix(c,b,up); }
    float a=exp(-max(cameraPosition.y+org.y+28.,0.)/1900.); c=mix(c,hazeColor(q),exp(-max(q.y,0.)*mix(26.,15.,a))*mix(.75,.96,a)); if(q.y<0.) c=hazeColor(q); gl_FragColor=vec4(c,1.); }` });
  const s = add(scene, new T.SphereGeometry(1, 48, 32), m, -100); s.frustumCulled = false; return s;
}
