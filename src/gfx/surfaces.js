import * as T from 'three';
import { texSet } from './texgen.js';

// Procedural architectural surfaces (2K, painted on the GPU) and the shaders that use them.
const BRICK = (pat) => `
float rope(vec2 p){ return sin((p.x*.55+p.y)*1.05)*.5+.5; }
float lozenge(vec2 q){ vec2 a=abs(fract(q)-.5); float d=a.x+a.y; return max(ss(.05,.02,abs(d-.42)), max(ss(.05,.02,abs(d-.26)), ss(.10,.06,d))); }
float coin(vec2 q){ q=fract(q)-.5; float r=length(q); float s=max(abs(q.x),abs(q.y)); return max(ss(.03,.012,abs(r-.40)), max(ss(.03,.012,abs(s-.13)), ss(.02,.0,abs(abs(q.x)-.26))*ss(.16,.1,abs(q.y)))); }
void surf(vec2 uv, out vec3 col, out float h, out float r){
  float rows=20., cols=6.; vec2 per=vec2(8.); vec2 w=vec2(fbm(uv*8.,per,3),fbm(uv*8.+4.,per,3))*.0022;
  vec2 p=uv+w; float row=floor(p.y*rows); float off=mod(row,2.)*.5+(h1(vec2(row,3.))-.5)*.10; vec2 q=vec2(p.x*cols+off,p.y*rows); vec2 id=vec2(mod(floor(q.x),cols),row); vec2 f=fract(q);
  float R=h1(id+vec2(1.,17.)), R2=h1(id+vec2(51.,7.)), R3=h1(id+vec2(9.,91.)); vec2 m=vec2(f.x,f.y)*vec2(.3333,.1); vec2 e2=min(m,vec2(.3333,.1)-m); 
  float n=fbm(uv*48.,vec2(48.),5), nb=fbm(uv*14.,vec2(14.),4), big=f01(uv*3.,vec2(3.),4);
  float rough=.0035+.004*max(0.,nb)+.006*step(.78,R3)*max(0.,fbm(uv*30.+7.,vec2(30.),3)+.2);
  float e=min(e2.x,e2.y); vec2 c=max(vec2(.013)-e2,0.); float corner=length(c); e=min(e,.013-corner*1.05); float body=ss(rough*.35,rough*.35+.0055,e-.003+n*.0016);
  float chip=ss(.52,.72,f01(uv*20.+R*3.,vec2(20.),4)+.25*ss(.03,.0,e))*step(.35,R2);
  float tilt=(f.x-.5)*(R-.5)*.16+(f.y-.5)*(R2-.5)*.14; float gone=step(.985,R3);
  h=.24+.05*n; float face=.70+(R2-.5)*.22+tilt+n*.055+nb*.05; vec2 pq=vec2(f.x*3.,f.y); float P=${pat}; face+=P; face-=chip*.24*(1.+n);
  face=mix(face,.12+.1*nb,gone); h=mix(h,face,body); h=mix(h,h-.06,cracks(uv,5.,.02)*.8*body);
  // Fired grey clay: blue-grey, some bricks burnt red-brown, bone-white lime mortar gone brown.
  vec3 grey=mix(hex(0x4e504b),hex(0x74746a),R*.8+.25*n); grey=mix(grey,hex(0x5e4a3c),ss(.72,.95,R2)*.75); grey=mix(grey,hex(0x36383a),ss(.8,1.,h1(id+77.))*.7); grey*=.86+.28*f01(uv*90.,vec2(90.),2)+n*.22;
  vec3 mor=mix(hex(0x6d6657),hex(0x3b352b),ss(.3,.7,big+n*.3)); col=mix(mor,grey,body); col=mix(col,hex(0x7a7568)*(.8+n*.4),chip*body*.45);
  float salt=ss(.55,.8,f01(uv*5.+3.,vec2(5.),6)); col=mix(col,hex(0xa39e8d),salt*.35*(.5+n)); col*=mix(.62,1.08,big); col*=.72+.4*ss(.1,.8,h);
  r=mix(.95,.80,body)-.08*n+.1*salt;
}`;
const DEF = {
  // Running-bond Han brick: 2 m tile, 20 courses x 6 bricks.
  brick: { size: 2048, metres: 2, depth: 0.022, body: BRICK('step(.55,R)*(rope(m*1000.*vec2(.9,1.))-.5)*.05*ss(.0,.3,nb+.2)') },
  // Stamped frieze bricks: lozenges and wuzhu coins.
  frieze: { size: 2048, metres: 2, depth: 0.018, body: BRICK('(mod(row,2.)<1.?lozenge(pq*vec2(1.,1.)):coin(pq))*.20*ss(-.6,.1,nb)') },
  // 50 cm paving bricks, trodden, cracked, silted.
  slab: { size: 2048, metres: 4, depth: 0.02, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){
  vec2 p=uv+vec2(fbm(uv*10.,vec2(10.),3),fbm(uv*10.+4.,vec2(10.),3))*.0012; vec2 q=p*8.; q.x+=mod(floor(q.y),2.)*.5; vec2 id=mod(floor(q),8.), f=fract(q); vec2 m=f*.5, e2=min(m,.5-m);
  float R=h1(id+3.),R2=h1(id+31.),n=fbm(uv*70.,vec2(70.),5),nb=fbm(uv*18.,vec2(18.),4),big=f01(uv*4.,vec2(4.),5);
  float e=min(e2.x,e2.y)-.012*length(max(vec2(.03)-e2,0.))/.03; float body=ss(.004,.013,e+n*.003-.004*step(.7,R2)*nb);
  float br=step(.62,R)*cracks(uv+R*.3,14.,.035); float wear=ss(.16,.42,length(f-.5)); 
  h=.30+.06*n; float face=.74+(R-.5)*.16+(f.x-.5)*(R2-.5)*.20+(f.y-.5)*(h1(id+9.)-.5)*.2+n*.05+nb*.07; vec2 g=abs(fract(f*4.)-.5); float dec=ss(.07,.03,abs(max(g.x,g.y)-.33))*.05*step(.3,R2)*wear; face+=dec;
  face-=br*.35; float chip=ss(.60,.72,f01(uv*26.,vec2(26.),4)); face-=chip*.16; h=mix(h,face,body);
  float silt=ss(.42,.68,big+n*.12); h=mix(h,max(h,.52+.16*nb+.05*n),silt*.8);
  vec3 c=mix(hex(0x46453f),hex(0x6b675c),R2*.7+n*.35+.1); c*=.85+.3*f01(uv*120.,vec2(120.),2); col=mix(hex(0x2a251e),c,body); col=mix(col,hex(0x5a4c3a)*(.75+.5*f01(uv*60.,vec2(60.),4)),silt*.85); col=mix(col,col*.35,br); col*=.7+.45*ss(.1,.85,h);
  float wet=ss(.60,.78,f01(uv*3.+11.,vec2(3.),4)); col*=1.-.45*wet; r=mix(.93-.05*n,.30,wet*(1.-silt)); }` },
  // Rammed and hacked earth of the looters' tunnel.
  earth: { size: 2048, metres: 3, depth: 0.05, body: `
float stone(vec2 p, float n, float keep, out float id){ vec2 q=p*n; q+=vec2(fbm(p*n*1.3,vec2(n*1.3),3),fbm(p*n*1.3+7.,vec2(n*1.3),3))*.22; vec3 w=wor(q,vec2(n),.95); id=w.z; float f=(w.y-w.x); return step(keep,w.z)*ss(.10,.42,f); }
void surf(vec2 uv, out vec3 col, out float h, out float r){
  float nb=fbm(uv*6.,vec2(6.),6), n=fbm(uv*40.,vec2(40.),6), cl=f01(uv*17.,vec2(17.),6), cr=rid(uv*24.,vec2(24.),5);
  vec2 s=uv*vec2(8.,20.)+vec2(nb*2.,nb); vec3 cut=wor(s,vec2(8.,20.),.8); float gouge=1.-ss(.05,.85,cut.x);
  float i1,i2,i3; float s1=stone(uv,14.,.86,i1), s2=stone(uv+.3,38.,.76,i2), s3=stone(uv+.6,100.,.62,i3);
  float str=sin((uv.y*12.+nb*.6)*6.2831853)*.5+.5; h=.34+.16*nb+.16*n+.12*gouge+.13*cl*cl+.09*cr; h+=s1*.30+s2*.15+s3*.07;
  vec3 c=mix(hex(0x33281c),hex(0x5e4b36),sat(.45+n*.8+nb*.45)); c=mix(c,hex(0x4a3524),str*.4); c=mix(c,hex(0x241c14),ss(.5,.75,f01(uv*5.,vec2(5.),5))*.7); c*=.75+.5*f01(uv*150.,vec2(150.),2);
  vec3 st=mix(hex(0x3f3d37),hex(0x6e685a),fract(i1*7.))*(.75+.5*n); col=mix(c,st,ss(.0,.25,s1)); col=mix(col,mix(hex(0x4e483e),hex(0x2e2a25),fract(i2*9.))*(.8+.5*n),ss(.0,.3,s2)*.85); col=mix(col,hex(0x565044)*(.6+.8*fract(i3*5.)),ss(.0,.3,s3)*.6);
  float ro=ss(.03,.0,abs(fbm(uv*5.+20.,vec2(5.),5)))*step(.52,f01(uv*4.,vec2(4.),2)); col=mix(col,hex(0x1c120b),ro*.8); h+=ro*.07; col*=.5+.75*ss(.1,.8,h); r=.98-.35*ss(.6,.8,f01(uv*3.+5.,vec2(3.),4)); }` },
  // Coursed ashlar with pecked chisel marks for the great halls. 4 m tile.
  ashlar: { size: 2048, metres: 4, depth: 0.03, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){
  float rows=8.; float row=floor(uv.y*rows); float cols=mod(row,3.)<1.?3.:4.; vec2 q=vec2(uv.x*cols+h1(vec2(row,5.)),uv.y*rows); vec2 id=vec2(mod(floor(q.x),cols),row), f=fract(q), m=f*vec2(4./cols,.5), e2=min(m,vec2(4./cols,.5)-m);
  float R=h1(id+13.),R2=h1(id+57.),n=fbm(uv*64.,vec2(64.),6),nb=fbm(uv*12.,vec2(12.),5),big=f01(uv*3.,vec2(3.),5); float e=min(e2.x,e2.y)+n*.004+nb*.003; float body=ss(.002,.016,e); float bev=ss(.0,.055,e);
  float an=mix(.6,2.2,step(.5,R)); vec2 d=mat2(cos(an),-sin(an),sin(an),cos(an))*(m*vec2(1.)); float ch=sin(d.x*190.+nb*3.)*.5+.5; ch*=.6+.4*f01(uv*40.,vec2(40.),3);
  float marg=ss(.045,.055,e); h=.2+.05*n; float face=.66+.10*bev+(R2-.5)*.12+nb*.06+n*.05+ch*.075*marg*ss(-.3,.2,nb); float ck=cracks(uv+R,5.,.018)*step(.5,R2)+cracks(uv,3.,.008); face-=ck*.3; float sp=ss(.62,.75,f01(uv*9.+2.,vec2(9.),5)); face-=sp*.18; h=mix(h,face,body);
  vec3 c=mix(hex(0x3d403c),hex(0x65655b),R*.6+.3+n*.4); c*=.85+.3*f01(uv*150.,vec2(150.),2); c=mix(c,hex(0x7b7768),sp*.4); float drip=pow(f01(uv*vec2(34.,4.),vec2(34.,4.),4),2.6); c=mix(c,hex(0x1e211d),drip*.75); c=mix(c,hex(0x8d8a78),ss(.62,.85,f01(uv*vec2(20.,3.)+7.,vec2(20.,3.),5))*.35); col=mix(hex(0x1c1a16),c,body); col*=.55+.6*ss(.2,.85,h); col*=mix(.7,1.1,big);
  r=.9-.12*n-.35*drip*ss(.5,.9,big); }` },
  sand: { size: 1024, metres: 2, depth: 0.03, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ float nb=fbm(uv*4.,vec2(4.),4), n=fbm(uv*90.,vec2(90.),3); float rp=sin((uv.y*11.+nb*1.1+.35*fbm(uv*9.,vec2(9.),3))*6.2831853)*.5+.5; rp=pow(rp,1.4); h=.35+.4*rp+.15*nb+.06*n; float g=h1(floor(uv*1024.)); col=mix(hex(0x5e4a30),hex(0x92784e),.35+.4*rp+n*.3+g*.22); col*=.85+.3*g; r=.95-.2*step(.985,g); }` },
  // Generic carved stone, timber, lacquer, cloth, metal for remaining small props.
  stone: { size: 1024, metres: 1.5, depth: 0.012, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ float n=fbm(uv*30.,vec2(30.),6),nb=fbm(uv*5.,vec2(5.),5); float pit=ss(.0,.3,wor(uv*44.,vec2(44.),1.).x); h=.55+.2*n+.2*nb+.1*pit-.35*cracks(uv,3.,.012); col=mix(hex(0x34362f),hex(0x6c6b5e),sat(.45+n*.5+nb*.3)); col*=.8+.3*f01(uv*160.,vec2(160.),2); col=mix(col,hex(0x20241c),ss(.55,.8,f01(uv*vec2(9.,3.),vec2(9.,3.),4))*.6); r=.9-.1*n; }` },
  wood: { size: 1024, metres: 1.2, depth: 0.010, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ float nb=fbm(uv*vec2(10.,2.),vec2(10.,2.),4); float g=sin((uv.x*18.+nb*1.8)*6.2831853)*.5+.5, f=fbm(uv*vec2(140.,7.),vec2(140.,7.),4); float ck=ss(.10,.0,abs(fbm(uv*vec2(13.,2.),vec2(13.,2.),4)+.12))*ss(.4,.6,f01(uv*vec2(7.,3.)+3.,vec2(7.,3.),3)); float rot=ss(.55,.75,f01(uv*6.,vec2(6.),5)); h=.6+.12*g+.2*f-.5*ck-.2*rot*(.5+.5*fbm(uv*40.,vec2(40.),3)); col=mix(hex(0x2a1c12),hex(0x5b4029),.35+.35*g+f*.5); col=mix(col,hex(0x17110b),rot*.7+ck*.8); r=.88+.1*rot; }` },
  lacquer: { size: 1024, metres: 1.2, depth: 0.006, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ float n=fbm(uv*30.,vec2(30.),5); vec3 w=wor(uv*22.+n*.4,vec2(22.),1.); float crz=ss(.045,.0,w.y-w.x); float lost=ss(.50,.60,f01(uv*5.,vec2(5.),6)+.05*n); float grain=fbm(uv*vec2(90.,5.),vec2(90.,5.),4); h=mix(.7-.12*crz+.03*n,.35+.2*grain,lost); vec3 red=mix(hex(0x2a0806),hex(0x4c120c),.5+n*.6); red=mix(red,hex(0x1a0a07),ss(.45,.75,f01(uv*9.+4.,vec2(9.),5))*.8); col=mix(red,mix(hex(0x1c130d),hex(0x3b2a1c),.5+grain),lost); col*=1.-.5*crz*(1.-lost); r=mix(.34+.2*crz+.12*f01(uv*12.,vec2(12.),4),.9,lost); }` },
  cloth: { size: 512, metres: 0.045, depth: 0.0005, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ vec2 p=uv*32.,q=fract(p)-.5; float c=mod(floor(p.x)+floor(p.y),2.); float a=sqrt(sat(1.-q.y*q.y*4.))*(.65+.35*cos(q.x*3.14)*(c*2.-1.)),b=sqrt(sat(1.-q.x*q.x*4.))*(.65-.35*cos(q.y*3.14)*(c*2.-1.)); h=max(a,b)*.8; float n=f01(uv*4.,vec2(4.),4); col=vec3(.30,.28,.25)*(.55+.6*h)*(.7+.5*n); r=.95; }` },
  leather: { size: 512, metres: 0.25, depth: 0.002, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ vec3 w=wor(uv*40.,vec2(40.),1.); float n=fbm(uv*6.,vec2(6.),4); h=.3+.6*ss(.0,.35,w.y-w.x)-.2*cracks(uv,6.,.03); col=mix(hex(0x20150d),hex(0x4a3220),.5+n*.6)*(.6+.5*h); r=.55+.25*n; }` },
  metal: { size: 512, metres: 0.4, depth: 0.002, body: `
void surf(vec2 uv, out vec3 col, out float h, out float r){ float n=fbm(uv*24.,vec2(24.),5), rs=ss(.45,.62,f01(uv*6.,vec2(6.),6)); float sc=fbm(uv*vec2(4.,160.),vec2(4.,160.),2); h=.6+.05*sc+rs*(.2+.3*n); col=mix(vec3(.55,.55,.53)*(.8+.2*sc),mix(hex(0x3a1d0e),hex(0x6b3a1c),.5+n),rs); r=mix(.38+.1*sc,.92,rs); }` },
  // Low-frequency staining shared by all world surfaces: r damp, g soot, b lime, a variation.
};
export const surface = (k) => texSet(k, DEF[k]);
let refl = { tRefl: { value: null }, uReflRes: { value: new T.Vector2(1, 1) }, uReflOn: { value: 0 } };
export const linkReflection = (r) => { refl = r; };
let grimeT = null;
function grime() { return (grimeT ||= texSet('grime', { size: 512, metres: 8, depth: 0.001, body: `void surf(vec2 uv, out vec3 col, out float h, out float r){ col=vec3(f01(uv*5.,vec2(5.),6),f01(uv*4.+3.,vec2(4.),5),f01(uv*vec2(9.,3.)+5.,vec2(9.,3.),6)); h=f01(uv*3.+9.,vec2(3.),5); r=h; }` })).a; }

const TRI_HEAD = `uniform sampler2D tA, tN, tG; uniform float uM, uDepth, uNS, uRgh, uPom, uGrime; varying vec3 vWP; varying vec3 vWN; vec4 gN; vec4 gG;`;

// World-UV shell material with parallax occlusion, damp, soot and puddles.
export function shellMaterial(key, o = {}) {
  const s = surface(key), m = new T.MeshStandardMaterial({ color: o.color ?? 0xffffff, vertexColors: true, roughness: 1, metalness: 0 });
  const u = { tA: { value: s.a }, tN: { value: s.n }, tG: { value: grime() }, uM: { value: 1 / s.metres }, uDepth: { value: s.depth * (o.relief ?? 1) }, uNS: { value: o.normal ?? 1 }, uRgh: { value: o.rough ?? 1 }, uPom: { value: o.pom ?? 1 }, uGrime: { value: o.grime ?? 1 }, uWet: { value: o.wet ?? 0 }, uOff: { value: new T.Vector2() } };
  m.userData.u = u; m.defines = { USE_UV: '', ...(o.floor ? { IS_FLOOR: 1 } : {}) };
  m.onBeforeCompile = (S) => {
    Object.assign(S.uniforms, u, refl);
    S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);');
    S.fragmentShader = S.fragmentShader.replace('#include <common>', `#include <common>
      ${TRI_HEAD} uniform vec2 uOff; uniform float uWet, uReflOn; uniform sampler2D tRefl; uniform vec2 uReflRes; float gPud; vec3 gT, gB; float gShade;`)
      .replace('#include <color_fragment>', `
        vec3 Ng=normalize(vNormal); vec2 st=vUv*uM+uOff; vec2 dX=dFdx(st), dY=dFdy(st);
        { vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition); vec2 s0=dFdx(vUv), s1=dFdy(vUv); vec3 a=cross(q1,Ng), b=cross(Ng,q0); gT=a*s0.x+b*s1.x; gB=a*s0.y+b*s1.y; float k=inversesqrt(max(max(dot(gT,gT),dot(gB,gB)),1e-12)); gT*=k; gB*=k; }
        float dist=length(vViewPosition); vec3 V=normalize(vViewPosition), Vt=vec3(dot(V,gT),dot(V,gB),max(dot(V,Ng),.08)); gShade=1.; float hh;
        float pk=uPom*(1.-smoothstep(6.,11.,dist));
        #ifdef POM
        if(pk>.01){ float N=mix(26.,8.,Vt.z); vec2 dlt=-Vt.xy/Vt.z*uDepth*uM*pk/N; float layer=1.; vec2 c=st; float hc=textureGrad(tA,c,dX,dY).a, hp=hc; 
          for(int i=0;i<28;i++){ if(hc>=layer||float(i)>=N) break; c+=dlt; layer-=1./N; hp=hc; hc=textureGrad(tA,c,dX,dY).a; }
          float af=hc-layer, bf=hp-layer-1./N; float w=clamp(af/(af-bf+1e-5),0.,1.); st=mix(c,c-dlt,w); }
        #endif
        vec4 A=textureGrad(tA,st,dX,dY); gN=textureGrad(tN,st,dX,dY); hh=A.a; diffuseColor.rgb*=A.rgb*vColor;
        vec3 an=abs(vWN); vec2 gu=an.y>.6?vWP.xz:an.x>an.z?vWP.zy:vWP.xy; gG=texture2D(tG,gu*.125); vec4 g2=texture2D(tG,gu*.037+.31); gG=mix(gG,g2,.45);
        diffuseColor.rgb*=mix(1.,mix(.62,1.32,smoothstep(.3,.7,gG.a)),uGrime);
        #ifdef IS_FLOOR
          gPud=smoothstep(.56,.63,g2.r*.6+gG.r*.4+uWet*.2)*uGrime; float wl=.62; float inW=gPud*smoothstep(wl+.12,wl-.05,hh-gPud*.25); diffuseColor.rgb*=mix(1.,.34,max(inW,gPud*.55)); gPud=inW;
        #else
          float damp=smoothstep(.45,.75,gG.b+.35*smoothstep(1.1,.0,vWP.y))*uGrime; diffuseColor.rgb*=mix(1.,.5,damp); gPud=damp*.55;
          float moss=smoothstep(.56,.72,gG.g+.25*smoothstep(.8,0.,vWP.y))*smoothstep(.9,.5,hh)*uGrime; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.026,.010),moss*.75);
        #endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ vec3 dq=max(abs(dFdx(normal)),abs(dFdy(normal))); material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(dot(dq,dq)*.7,.45))); }')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e6)) gl_FragColor.rgb=vec3(0.);\ngl_FragColor.rgb=min(gl_FragColor.rgb,vec3(24.));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gN.b*uRgh,.05,1.); roughnessFactor=mix(roughnessFactor,.11,gPud*.93);')
      .replace('#include <normal_fragment_maps>', `{ vec2 nn=(gN.rg*2.-1.)*uNS*(1.-gPud*.93); float fd=smoothstep(26.,9.,dist); normal=normalize(normal+(gT*nn.x+gB*nn.y)*1.35*mix(.35,1.,fd)); }`)
      .replace('#include <aomap_fragment>', 'float cavity=mix(1.,gN.a,.85); reflectedLight.directDiffuse*=mix(1.,cavity,.75); reflectedLight.indirectDiffuse*=cavity; reflectedLight.directSpecular*=mix(cavity,1.,gPud); reflectedLight.indirectSpecular*=mix(cavity*.4,uReflOn>.5?.05:.5,gPud);\n#ifdef IS_FLOOR\n if(uReflOn>.5){ vec2 ruv=gl_FragCoord.xy/uReflRes; ruv.x=1.-ruv.x; vec3 dn=normal-Ng; ruv+=vec2(-dn.x,dn.y)*.22; float nv=clamp(dot(V,Ng),0.,1.); float fr=.03+.97*pow(1.-nv,5.); float gl=mix(.10*cavity,1.,gPud); vec3 rf=textureLod(tRefl,ruv,mix(4.2,.6,gPud)).rgb; totalEmissiveRadiance+=min(rf,vec3(8.))*gl*(fr*1.1+.035); }\n#endif\n');
  };
  if (o.pom !== 0) m.defines.POM = 1; m.customProgramCacheKey = () => 'shell2' + (o.floor ? 'f' : '') + (o.pom === 0 ? '0' : '1');
  return m;
}

// Object-space triplanar PBR for simple geometry (no UVs needed).
export function triMaterial(key, o = {}) {
  const s = surface(key), { scale = 1, color = 0xffffff, rough = 1, normal = 1, metal = 0, side = T.FrontSide, grime: gr = 0.6, ...rest } = o;
  const m = new T.MeshStandardMaterial({ color, roughness: 1, metalness: metal, side, ...rest });
  const u = { tA: { value: s.a }, tN: { value: s.n }, tG: { value: grime() }, uM: { value: scale / s.metres }, uDepth: { value: s.depth }, uNS: { value: normal }, uRgh: { value: rough }, uPom: { value: 0 }, uGrime: { value: gr } };
  m.userData.u = u;
  m.onBeforeCompile = (S) => {
    Object.assign(S.uniforms, u);
    S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying mat3 vO2V;').replace('#include <project_vertex>', `#include <project_vertex>
      vec3 oScl=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz)); vO2V=normalMatrix; vWN=normal/oScl;
      #ifdef USE_INSTANCING
        vec3 iS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vWP=position*iS+instanceMatrix[3].xyz; vO2V=normalMatrix*mat3(instanceMatrix[0].xyz/iS.x,instanceMatrix[1].xyz/iS.y,instanceMatrix[2].xyz/iS.z); vWN=normal;
      #else
        vWP=position*oScl+modelMatrix[3].xyz*.37;
      #endif`);
    S.fragmentShader = S.fragmentShader.replace('#include <common>', `#include <common>\n${TRI_HEAD} varying mat3 vO2V; vec3 oN;`)
      .replace('#include <color_fragment>', `oN=normalize(vWN); vec3 tw=pow(abs(oN),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 P=vWP*uM;
        vec4 ax=texture2D(tA,P.zy), ay=texture2D(tA,P.xz), az=texture2D(tA,P.xy), nx=texture2D(tN,P.zy), ny=texture2D(tN,P.xz), nz=texture2D(tN,P.xy); diffuseColor.rgb*=(ax*tw.x+ay*tw.y+az*tw.z).rgb; gN=nx*tw.x+ny*tw.y+nz*tw.z; gG=texture2D(tG,(abs(oN.y)>.6?vWP.xz:vWP.xy+vWP.zz)*.22); diffuseColor.rgb*=mix(1.,mix(.5,1.35,smoothstep(.28,.72,gG.a)),uGrime); diffuseColor.rgb*=mix(.6,1.,gN.a);`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ vec3 dq=max(abs(dFdx(normal)),abs(dFdy(normal))); material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(dot(dq,dq)*.7,.45))); }')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e6)) gl_FragColor.rgb=vec3(0.);\ngl_FragColor.rgb=min(gl_FragColor.rgb,vec3(24.));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*gN.b*uRgh,.05,1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 g=vec3(0.); g.zy+=(nx.rg*2.-1.)*tw.x; g.xz+=(ny.rg*2.-1.)*tw.y; g.xy+=(nz.rg*2.-1.)*tw.z; g-=oN*dot(g,oN); normal=normalize(normal+(normalize(vO2V[0])*g.x+normalize(vO2V[1])*g.y+normalize(vO2V[2])*g.z)*uNS*1.2); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=mix(1.,gN.a,.6); reflectedLight.indirectDiffuse*=gN.a; reflectedLight.indirectSpecular*=gN.a;');
  };
  m.customProgramCacheKey = () => 'tri2'; return m;
}
