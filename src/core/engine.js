import * as T from 'three';

// Renderer and the custom HDR pipeline:
// scene (MSAA + depth) → half-res GTAO + volumetric light → composite → hand items → bloom → grade.
const VERT = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = 'precision highp float; precision highp int; in vec2 vUv; out vec4 o;\n';
const mk = (frag, uniforms, extra = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: HEAD + frag, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...extra });
const POS = `
uniform mat4 uInvP; uniform sampler2D tDepth;
vec3 vpos(vec2 uv){ float d = texture(tDepth, uv).r; vec4 p = uInvP * vec4(uv*2.-1., d*2.-1., 1.); return p.xyz/p.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }`;

const AO = `${POS}
uniform vec2 uRes; uniform float uProj, uFrame;
void main(){
  vec3 p = vpos(vUv); if (p.z < -60.) { o = vec4(1.); return; }
  vec2 px = 1./uRes; vec3 r = vpos(vUv+vec2(px.x,0.))-p, l = p-vpos(vUv-vec2(px.x,0.)), u = vpos(vUv+vec2(0.,px.y))-p, d = p-vpos(vUv-vec2(0.,px.y));
  vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(d.z)?u:d)), v = normalize(-p);
  float R = .75, rad = clamp(R*uProj/-p.z, 4./uRes.y, .22), nz = ign(gl_FragCoord.xy), nz2 = ign(gl_FragCoord.yx+17.), vis = 0.;
  const int SL = 3, ST = 5;
  for (int s=0;s<SL;s++){
    float a = (float(s)+nz)*3.14159265/float(SL); vec2 dir = vec2(cos(a), sin(a)); vec3 dv = vec3(dir,0.);
    vec3 od = dv - dot(dv,v)*v, ax = cross(dv,v), pn = n - ax*dot(n,ax)/max(dot(ax,ax),1e-5); float pl = length(pn);
    float cn = clamp(dot(pn,v)/max(pl,1e-4),-1.,1.), ga = sign(dot(od,pn))*acos(cn); vec2 h = vec2(-1.);
    for (int k=0;k<ST;k++){
      float t = (float(k)+nz2*.9+.1)/float(ST); t*=t; vec2 off = dir*rad*t*vec2(uRes.y/uRes.x,1.);
      vec3 q1 = vpos(vUv+off)-p, q2 = vpos(vUv-off)-p; float l1 = length(q1), l2 = length(q2);
      h.x = max(h.x, mix(-1., dot(q1/l1,v), clamp((R-l1)/R*2.,0.,1.))); h.y = max(h.y, mix(-1., dot(q2/l2,v), clamp((R-l2)/R*2.,0.,1.)));
    }
    float h1 = ga+max(-acos(h.y)-ga,-1.5708), h2 = ga+min(acos(h.x)-ga,1.5708), sg = sin(ga);
    vis += pl*.25*((cn+2.*h1*sg-cos(2.*h1-ga))+(cn+2.*h2*sg-cos(2.*h2-ga)));
  }
  o = vec4(clamp(vis/float(SL),0.,1.), 0., 0., 1.);
}`;

const VOL = `${POS}
#include <packing>
uniform mat4 uCamW, uShadowM; uniform sampler2D tShadow; uniform vec3 uCam, uLP, uLD, uLC; uniform vec2 uCone; uniform float uTime, uDens, uHasShadow; uniform vec4 uPL[8]; uniform vec3 uPC[8]; uniform vec3 uGasC; uniform float uGas;
float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dens(vec3 p){ vec3 q = p*.8+vec3(uTime*.05,-uTime*.03,uTime*.04); float n = n3(q)*.6+n3(q*2.7+3.)*.4; return mix(.35, 1.75, smoothstep(.28,.75,n)) * (1. + .9*smoothstep(1.6,0.,p.y)); }
void main(){
  vec3 vp = vpos(vUv); vec3 w = (uCamW*vec4(vp,1.)).xyz, rd = w-uCam; float L = length(rd); rd /= L; L = min(L, 24.);
  float j = ign(gl_FragCoord.xy); vec3 acc = vec3(0.);
  const int N = STEPS; float prev = 0.;
  for (int i=0;i<N;i++){
    float t = (float(i)+j)/float(N); t = L*t*t*(1.6-.6*t); float dt = t-prev; prev = t; vec3 p = uCam+rd*t, l = p-uLP; float d = length(l); l /= d;
    float c = smoothstep(uCone.x, uCone.y, dot(l,uLD)); float de = dens(p);
    if (c > 0. && d > .45) {
      float s = 1.; if (uHasShadow > .5) { vec4 sp = uShadowM*vec4(p,1.); sp.xyz /= sp.w; s = step(sp.z-.0008, unpackRGBAToDepth(texture(tShadow, sp.xy))); }
      float mu = dot(rd,l), ph = .35 + .65*pow(max(mu,0.),6.);
      acc += uLC*(c*s*ph*de*dt/(d*d*.55+1.4))*exp(-d*.15);
    }
    acc += uGasC*(uGas*de*de*dt*.1);
  }
  // Analytic in-scattering around every pooled point light.
  for (int i=0;i<8;i++){ if (uPC[i].r+uPC[i].g+uPC[i].b <= 0.) continue; vec3 q = uCam-uPL[i].xyz; float b = dot(rd,q), h2 = max(dot(q,q)-b*b, .02), h = sqrt(h2); acc += uPC[i]*((atan((L+b)/h)-atan(b/h))/h)*.021*smoothstep(uPL[i].w*.95, 0., h); }
  o = vec4(acc*uDens, 1.);
}`;

const COMP = `uniform sampler2D tCol, tDepth, tAO, tVol; uniform vec2 uHalf; uniform float uNear, uFar, uAO;
float lz(vec2 uv){ float z = texture(tDepth, uv).r*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){
  vec3 c = clamp(texture(tCol, vUv).rgb, 0., 60.); if(!(c.r+c.g+c.b<1e4)) c=vec3(0.); float z = lz(vUv), wS = 0., a = 0.; vec3 v = vec3(0.); vec2 px = 1./uHalf;
  for (int y=-2;y<=2;y++) for (int x=-2;x<=2;x++){ vec2 q = vUv+vec2(x,y)*px; float w = exp(-abs(lz(q)-z)/(z*.03+.02))*exp(-float(x*x+y*y)*.22)+1e-4; a += texture(tAO,q).r*w; v += texture(tVol,q).rgb*w; wS += w; }
  a /= wS; v /= wS; if(!(a<=1.01)) a=1.; if(!(v.r+v.g+v.b<1e4)) v=vec3(0.); a = mix(1., pow(a,1.35), uAO);
  // Coloured multi-bounce keeps crevices warm instead of dead black.
  vec3 al = clamp(c*2.,0.,.7), ab = max(vec3(a), ((a*(2.0404*al-.3324)+(-4.7951*al+.6417))*a+(2.7552*al+.6903))*a);
  o = vec4(min(c*ab + v, vec3(60.)), 1.);
}`;

const DOWN = `uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst;
vec3 S(vec2 d){ return min(texture(tSrc, vUv+d*uPx).rgb, vec3(40.)); }
void main(){ vec3 a=S(vec2(-1,-1)),b=S(vec2(1,-1)),c=S(vec2(-1,1)),d=S(vec2(1,1)),e=S(vec2(0)),f=S(vec2(-2,0)),g=S(vec2(2,0)),h=S(vec2(0,-2)),i=S(vec2(0,2)),j=S(vec2(-2,-2)),k=S(vec2(2,-2)),l=S(vec2(-2,2)),m=S(vec2(2,2));
  vec3 r = (a+b+c+d)*.125+e*.125+(f+g+h+i)*.0625+(j+k+l+m)*.03125; if (uFirst>.5){ float L = max(r.r,max(r.g,r.b)); r *= max(L-.9,0.)/max(L,1e-4)*.75+smoothstep(.0,3.,L)*.12; } o = vec4(r,1.); }`;
const UP = `uniform sampler2D tSrc; uniform vec2 uPx; uniform float uK;
void main(){ vec3 r = texture(tSrc,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d = vec2(i<2?1.:-1., i%2==0?1.:-1.); r += texture(tSrc,vUv+d*uPx).rgb; r += texture(tSrc,vUv+(i<2?vec2(d.x,0.)*(i==0?1.:-1.):vec2(0.,1.)*(i==2?1.:-1.))*uPx).rgb*2.; } o = vec4(r/16.*uK,1.); }`;

const FINAL = `uniform sampler2D tCol, tBloom, tLum; uniform float uTime, uDamage, uPoison, uLow, uFear, uFade, uGrain, uVig, uGas, uExp, uBloom, uAspect, uBlink, uGlitch;
float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898,78.233)))*43758.5453); }
vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c = A*c; c = (c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
void main(){
  vec2 uv = vUv; float wob = uPoison*.8+uGas*.5; uv += wob*.0035*vec2(sin(uv.y*18.+uTime*2.), cos(uv.x*16.+uTime*1.6));
  uv.x += uGlitch*(rand(vec2(floor(uv.y*90.),floor(uTime*24.)))-.5)*.05;
  vec2 dir = uv-.5; float r2 = dot(dir,dir); uv = .5+dir*(1.-uFear*.045*(1.-r2*2.)); float ca = (.0009+uFear*.0022+uDamage*.008+uGlitch*.02)*(.3+r2*3.);
  vec3 c = vec3(texture(tCol,uv+dir*ca).r, texture(tCol,uv).g, texture(tCol,uv-dir*ca).b); vec3 b = texture(tBloom,uv).rgb;
  c = c*(1.-uBloom*.12) + b*uBloom; c *= uExp;
  float L0 = texture(tLum,vec2(.5)).r; c *= clamp(pow(.055/max(L0,.004), .68), .13, 1.55); c = aces(c*1.18);
  float lum = dot(c, vec3(.2126,.7152,.0722));
  // Grade: cold oily shadows against warm lamplight.
  vec3 sh = vec3(.90,1.02,1.05), hi = vec3(1.05,1.0,.92); c *= mix(sh, hi, smoothstep(.02,.45,lum)); c = mix(vec3(lum), c, 1.04 - uLow*.7 - uFear*.18);
  c = mix(c, c*vec3(.72,1.1,.74), max(uPoison,uGas)*.7);
  float v = smoothstep(1.02,.22, length(dir*vec2(1.08,1.))); c *= mix(1.,v,uVig*(1.+uFear*.25));
  float edge = smoothstep(.22,.75,length(dir)); c = mix(c, vec3(.32,.0,.0)*(.25+lum)+c*.22, uDamage*edge); c = mix(c, c*vec3(1.15,.6,.6), uLow*edge*(.5+.5*sin(uTime*6.))*.6);
  c = pow(max(c,0.), vec3(1./2.2));
  float g = rand(floor(gl_FragCoord.xy/1.)+fract(uTime*37.)*91.)+rand(floor(gl_FragCoord.xy)+fract(uTime*51.)*57.)-1.; c += g*uGrain*(.018*(1.-lum)+.006);
  float lid = smoothstep(0.,.18, abs(vUv.y-.5)-.5*(1.-uBlink)*1.1); c *= 1.-lid*step(.001,uBlink); c *= 1.-uFade;
  o = vec4(c + (rand(gl_FragCoord.xy)-.5)/255., 1.);
}`;

// One-pixel eye adaptation: centre-weighted log luminance, eased over time.
const ADAPT = `uniform sampler2D tCol, tPrev; uniform float uK;
void main(){ float s=0.,w=0.; for(int y=0;y<14;y++) for(int x=0;x<20;x++){ vec2 q=(vec2(x,y)+.5)/vec2(20.,14.); float k=exp(-dot(q-.5,q-.5)*5.); vec3 c=min(texture(tCol,q).rgb,vec3(6.)); s+=log(dot(c,vec3(.2126,.7152,.0722))+.003)*k; w+=k; }
  float l=exp(s/w), p=texture(tPrev,vec2(.5)).r; if(!(l<100.)) l=.05; if(!(p<100.)) p=l; o=vec4(p>0.?mix(p,l,uK):l,0.,0.,1.); }`;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; // the final pass encodes
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.autoClear = false; r.info.autoReset = false;
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x010101); this.scene.fog = new T.FogExp2(0x030404, 0.05);
    this.camera = new T.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 70);
    this.viewScene = new T.Scene(); this.viewCamera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.01, 5); this.viewScene.add(this.viewCamera);
    this.quality = 'high'; this.exposure = 1; this.lamp = null; this.pool = null;
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const V2 = () => new T.Vector2(), V3 = () => new T.Vector3(), M4 = () => new T.Matrix4();
    this.pAO = mk(AO, { tDepth: null, uInvP: M4(), uRes: V2(), uProj: 1, uFrame: 0 });
    this.pVol = mk(VOL, { tDepth: null, uInvP: M4(), uCamW: M4(), uShadowM: M4(), tShadow: null, uCam: V3(), uLP: V3(), uLD: V3(), uLC: V3(), uCone: V2(), uTime: 0, uDens: 0.05, uHasShadow: 0, uPL: Array.from({ length: 8 }, () => new T.Vector4()), uPC: Array.from({ length: 8 }, V3), uGasC: new T.Vector3(0.25, 0.75, 0.2), uGas: 0 }, { defines: { STEPS: 26 } });
    this.pComp = mk(COMP, { tCol: null, tDepth: null, tAO: null, tVol: null, uHalf: V2(), uNear: 0.05, uFar: 70, uAO: 1 });
    this.pDown = mk(DOWN, { tSrc: null, uPx: V2(), uFirst: 0 }); this.pUp = mk(UP, { tSrc: null, uPx: V2(), uK: 1 }, { blending: T.AdditiveBlending, transparent: true });
    this.pAdapt = mk(ADAPT, { tCol: null, tPrev: null, uK: 0.05 });
    this.fx = mk(FINAL, { tCol: null, tBloom: null, tLum: null, uTime: 0, uDamage: 0, uPoison: 0, uLow: 0, uFear: 0, uFade: 0, uGrain: 1, uVig: 0.8, uGas: 0, uExp: 1, uBloom: 0.75, uAspect: 1, uBlink: 0, uGlitch: 0 });
    this.white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.rtL = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
    this.mirror = new T.PerspectiveCamera(); this.reflect = { tRefl: { value: null }, uReflRes: { value: new T.Vector2(1, 1) }, uReflOn: { value: 0 } }; r.shadowMap.autoUpdate = false;
    this.build(); addEventListener('resize', () => this.resize());
  }

  build() {
    for (const t of [this.rtScene, this.rtAO, this.rtVol, this.rtHdr, this.rtRefl, ...(this.rtB || [])]) t?.dispose();
    const q = this.quality, H = { type: T.HalfFloatType, format: T.RGBAFormat }, f = (o = {}) => new T.WebGLRenderTarget(4, 4, { ...H, depthBuffer: false, ...o });
    this.rtScene = f({ depthBuffer: true, samples: q === 'high' ? 4 : q === 'medium' ? 2 : 0 }); this.rtScene.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.rtAO = f({ type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.rtVol = f(); this.rtHdr = f({ depthBuffer: true, samples: q === 'high' ? 4 : 0 });
    this.rtRefl = f({ depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.reflect.tRefl.value = this.rtRefl.texture; this.reflect.uReflOn.value = q === 'high' ? 1 : 0;
    this.rtB = Array.from({ length: 6 }, () => f()); this.pVol.defines.STEPS = q === 'high' ? 26 : q === 'medium' ? 16 : 10; this.pVol.needsUpdate = true;
    this.resize();
  }

  setQuality(q) {
    this.quality = q; this.renderer.shadowMap.enabled = q !== 'low';
    this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    this.build();
  }
  setBrightness(b) { this.exposure = b; }

  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; // hidden/minimised window: keep the last valid size
    const pr = this.quality === 'high' ? Math.min(devicePixelRatio, 1.5) : this.quality === 'medium' ? Math.min(devicePixelRatio, 1) : 0.75;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = this.viewCamera.aspect = w / h; this.camera.updateProjectionMatrix(); this.viewCamera.updateProjectionMatrix();
    const W = this.W = Math.max(2, Math.floor(w * pr)), Hh = this.H = Math.max(2, Math.floor(h * pr)), hw = Math.ceil(W / 2), hh = Math.ceil(Hh / 2);
    this.rtScene.setSize(W, Hh); this.rtHdr.setSize(W, Hh); this.rtAO.setSize(hw, hh); this.rtVol.setSize(hw, hh); this.half = [hw, hh]; this.rtRefl.setSize(hw, hh); this.reflect.uReflRes.value.set(W, Hh);
    let bw = hw, bh = hh; for (const b of this.rtB) { b.setSize(Math.max(2, bw), Math.max(2, bh)); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
  }

  pass(mat, rt, clear = false) { const r = this.renderer; this.quad.material = mat; r.setRenderTarget(rt); if (clear) r.clear(); r.render(this.qs, this.qc); }

  // Planar reflection of everything above the floor (y = 0), sampled by wet paving.
  renderMirror() {
    const r = this.renderer, c = this.camera, m = this.mirror; m.fov = c.fov; m.aspect = c.aspect; m.near = c.near; m.far = 40; c.updateMatrixWorld();
    const p = new T.Vector3().setFromMatrixPosition(c.matrixWorld), f = new T.Vector3(0, 0, -1).transformDirection(c.matrixWorld), u = new T.Vector3(0, 1, 0).transformDirection(c.matrixWorld);
    p.y = -p.y; f.y = -f.y; u.y = -u.y; m.position.copy(p); m.up.copy(u); m.lookAt(p.clone().add(f)); m.updateMatrixWorld(); m.updateProjectionMatrix();
    // Oblique near plane at the floor so nothing below it leaks in.
    const n = new T.Vector4(0, 1, 0, -0.005), v = n.applyMatrix4(new T.Matrix4().copy(m.matrixWorldInverse).invert().transpose()), P = m.projectionMatrix, e = P.elements, q = new T.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q));
    e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; m.projectionMatrixInverse.copy(P).invert();
    const hid = []; this.scene.traverse((o) => { if (o.visible && (o.userData.noMirror || o.material?.defines?.IS_FLOOR)) { o.visible = false; hid.push(o); } });
    const on = this.reflect.uReflOn.value; this.reflect.uReflOn.value = 0; r.setRenderTarget(this.rtRefl); r.clear(); r.render(this.scene, m); this.reflect.uReflOn.value = on; for (const o of hid) o.visible = true;
  }

  render() {
    const r = this.renderer, cam = this.camera, low = this.quality === 'low'; r.info.reset();
    r.shadowMap.needsUpdate = true;
    if (this.quality === 'high' && cam.position.y > 0.05) this.renderMirror();
    r.setRenderTarget(this.rtScene); r.clear(); r.render(this.scene, cam);
    const depth = this.rtScene.depthTexture, [hw, hh] = this.half;
    if (!low) { const u = this.pAO.uniforms; u.tDepth.value = depth; u.uInvP.value.copy(cam.projectionMatrixInverse); u.uRes.value.set(hw, hh); u.uProj.value = cam.projectionMatrix.elements[5] * 0.5; this.pass(this.pAO, this.rtAO); }
    const v = this.pVol.uniforms, L = this.lamp; v.tDepth.value = depth; v.uInvP.value.copy(cam.projectionMatrixInverse); v.uCamW.value.copy(cam.matrixWorld); v.uCam.value.setFromMatrixPosition(cam.matrixWorld); v.uTime.value = this.fx.uniforms.uTime.value;
    if (L) {
      v.uLP.value.setFromMatrixPosition(L.matrixWorld); v.uLD.value.setFromMatrixPosition(L.target.matrixWorld).sub(v.uLP.value).normalize(); v.uLC.value.set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.intensity * 0.0046);
      v.uCone.value.set(Math.cos(L.angle), Math.cos(L.angle * (1 - L.penumbra))); const sm = L.castShadow && r.shadowMap.enabled && L.shadow.map; v.uHasShadow.value = sm ? 1 : 0; v.tShadow.value = sm ? L.shadow.map.texture : this.white; if (sm) v.uShadowM.value.copy(L.shadow.matrix);
    }
    (this.pool?.lights || []).forEach((l, i) => { if (i > 7) return; v.uPL.value[i].set(l.position.x, l.position.y, l.position.z, l.distance); v.uPC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * (l.userData.src?.halo ?? 1)); });
    this.pass(this.pVol, this.rtVol);
    const c = this.pComp.uniforms; c.tCol.value = this.rtScene.texture; c.tDepth.value = depth; c.tAO.value = low ? this.white : this.rtAO.texture; c.tVol.value = this.rtVol.texture; c.uHalf.value.set(hw, hh); c.uNear.value = cam.near; c.uFar.value = cam.far;
    this.pass(this.pComp, this.rtHdr, true);
    r.setRenderTarget(this.rtHdr); r.clearDepth(); r.render(this.viewScene, this.viewCamera);
    let src = this.rtHdr.texture, sw = this.W, sh = this.H; const B = this.rtB, d = this.pDown.uniforms, up = this.pUp.uniforms;
    B.forEach((b, i) => { d.tSrc.value = src; d.uPx.value.set(1 / sw, 1 / sh); d.uFirst.value = i ? 0 : 1; this.pass(this.pDown, b); src = b.texture; sw = b.width; sh = b.height; });
    for (let i = B.length - 1; i > 0; i--) { up.tSrc.value = B[i].texture; up.uPx.value.set(1 / B[i].width, 1 / B[i].height); up.uK.value = [0, 0.9, 0.8, 0.75, 0.7, 0.65][i]; this.pass(this.pUp, B[i - 1]); }
    const a = this.pAdapt.uniforms; this.li = 1 - (this.li || 0); a.tCol.value = this.rtHdr.texture; a.tPrev.value = this.rtL[1 - this.li].texture; a.uK.value = 0.045; this.pass(this.pAdapt, this.rtL[this.li]);
    const f = this.fx.uniforms; f.tLum.value = this.rtL[this.li].texture; f.tCol.value = this.rtHdr.texture; f.tBloom.value = B[0].texture; f.uExp.value = this.exposure; f.uAspect.value = this.W / this.H;
    this.pass(this.fx, null);
  }
}
