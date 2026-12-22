import * as T from 'three';

// GPU texture synthesis. Every material set is painted by a fragment shader at load time:
//   A = albedo (sRGB) + height in alpha,  N = normal.xy, roughness, cavity AO.
export const NOISE = /* glsl */`
precision highp float; precision highp int;
uint hu(uvec2 p){ p = p*uvec2(1597334673u,3812015801u); uint n=(p.x^p.y)*1597334673u; n^=n>>15; n*=2654435769u; return n^(n>>13); }
float h1(vec2 p){ return float(hu(uvec2(ivec2(p)+32768)))/4294967295.; }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+vec2(311.,97.))); }
vec2 wrap(vec2 p, vec2 per){ return mod(p, per); }
vec2 g2(vec2 p){ float a=h1(p)*6.2831853; return vec2(cos(a),sin(a)); }
// Tileable gradient noise, about -1..1; per = period in lattice units.
float gn(vec2 p, vec2 per){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
  return 1.5*mix(mix(dot(g2(wrap(i,per)),f),dot(g2(wrap(i+vec2(1,0),per)),f-vec2(1,0)),u.x),mix(dot(g2(wrap(i+vec2(0,1),per)),f-vec2(0,1)),dot(g2(wrap(i+vec2(1,1),per)),f-vec2(1,1)),u.x),u.y); }
float fbm(vec2 p, vec2 per, int o){ float s=0.,a=.5,n=0.; for(int i=0;i<o;i++){ s+=gn(p,per)*a; n+=a; a*=.5; p=p*2.+vec2(5.,3.); per*=2.; } return s/n; }
float f01(vec2 p, vec2 per, int o){ return clamp(fbm(p,per,o)*.75+.5,0.,1.); }
float rid(vec2 p, vec2 per, int o){ float s=0.,a=.5,n=0.; for(int i=0;i<o;i++){ s+=(1.-abs(gn(p,per)))*a; n+=a; a*=.5; p=p*2.+vec2(5.,3.); per*=2.; } return s/n; }
// Worley: x=F1, y=F2, z=cell random.
vec3 wor(vec2 p, vec2 per, float j){ vec2 i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),c=wrap(i+o,per),d=o+.5+(h2(c)-.5)*j-f; float q=dot(d,d); if(q<a){b=a;a=q;id=h1(c+7.);}else if(q<b)b=q; } return vec3(sqrt(a),sqrt(b),id); }
float sat(float x){ return clamp(x,0.,1.); }
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
vec3 hex(int h){ vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.; return pow(c,vec3(2.2)); }
// Thin meandering cracks, 1 on the crack.
float cracks(vec2 uv, float n, float w){ vec2 p=uv*n; p+=vec2(fbm(uv*n*2.,vec2(n*2.),4),fbm(uv*n*2.+9.,vec2(n*2.),4))*.45; vec3 c=wor(p,vec2(n),1.); return 1.-ss(0.,w,c.y-c.x); }
`;

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene();
quad.frustumCulled = false; scene.add(quad);
const VERT = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (frag, uniforms = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

function draw(renderer, mat, rt, layer = 0) {
  const old = renderer.getRenderTarget(), tm = renderer.toneMapping;
  renderer.toneMapping = T.NoToneMapping;
  quad.material = mat; renderer.setRenderTarget(rt, layer); renderer.render(scene, cam); renderer.setRenderTarget(old);
  renderer.toneMapping = tm;
}
function target(size, type, format, srgb, mips, aniso = 8) {
  const rt = new T.WebGLRenderTarget(size, size, { type, format, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: aniso, colorSpace: srgb ? T.SRGBColorSpace : T.NoColorSpace });
  return rt;
}

let renderer = null, texScale = 1;
export function initTexgen(r, quality = 'high') { renderer = r; texScale = quality === 'low' ? 0.25 : quality === 'medium' ? 0.5 : 1; r.getContext().getExtension('EXT_color_buffer_float'); }

const sets = new Map();
// body must define: void surf(vec2 uv, out vec3 col, out float h, out float r)
// `metres` = world size of one tile, `depth` = relief depth in metres (drives normals).
export function texSet(key, { size = 1024, metres = 2, depth = 0.02, body }) {
  if (sets.has(key)) return sets.get(key);
  const S = Math.max(256, size * texScale);
  const hRT = target(S, T.HalfFloatType, T.RGBAFormat, false, false, 1), aRT = target(S, T.UnsignedByteType, T.RGBAFormat, true, true, 16), nRT = target(S, T.UnsignedByteType, T.RGBAFormat, false, true, 16);
  const pre = NOISE + body;
  const m1 = pass(`${pre}\nin vec2 vUv; out vec4 o; void main(){ vec3 c; float h,r; surf(vUv,c,h,r); o=vec4(h,r,0.,1.); }`);
  draw(renderer, m1, hRT);
  const m2 = pass(`${pre}\nin vec2 vUv; out vec4 o; void main(){ vec3 c; float h,r; surf(vUv,c,h,r); o=vec4(clamp(c,0.,1.),clamp(h,0.,1.)); }`);
  draw(renderer, m2, aRT);
  const m3 = pass(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tH; uniform float uPx, uK;
    float H(vec2 d){ return texture(tH, vUv+d*uPx).r; }
    void main(){ float c=H(vec2(0)); vec2 g=vec2(H(vec2(1,0))-H(vec2(-1,0)),H(vec2(0,1))-H(vec2(0,-1)))*.5+vec2(H(vec2(1,1))+H(vec2(1,-1))-H(vec2(-1,1))-H(vec2(-1,-1)),H(vec2(1,1))+H(vec2(-1,1))-H(vec2(1,-1))-H(vec2(-1,-1)))*.25;
      vec3 n=normalize(vec3(-g*.5*uK,1.)); float occ=0.; for(int i=0;i<24;i++){ float a=float(i)*2.4, r=1.5+float(i)*1.1; vec2 d=vec2(cos(a),sin(a))*r; occ+=clamp((H(d)-c)*uK*1.6/r,0.,1.); }
      o=vec4(n.xy*.5+.5, texture(tH,vUv).g, clamp(1.-occ/24.*1.7,0.,1.)); }`, { tH: { value: hRT.texture }, uPx: { value: 1 / S }, uK: { value: depth / (metres / S) } });
  draw(renderer, m3, nRT);
  for (const m of [m1, m2, m3]) m.dispose(); hRT.dispose();
  const set = { a: aRT.texture, n: nRT.texture, metres, depth, size: S };
  sets.set(key, set); return set;
}

// Four tiling micro-relief layers for sculpted models: rg = gradient, b = height.
let detail = null;
export function detailArray() {
  if (detail) return detail;
  const S = 512, rt = new T.WebGLArrayRenderTarget(S, S, 4, { depthBuffer: false, type: T.UnsignedByteType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8 });
  const bodies = [
    // 0 desiccated skin: wrinkle network + pores
    `float w=wor(uv*26.+fbm(uv*12.,vec2(12.),3)*.6,vec2(26.),1.).x; float w2=wor(uv*61.,vec2(61.),1.).x; float fold=rid(uv*vec2(7.,13.),vec2(7.,13.),4); return .45*ss(0.,.55,w)+.2*ss(0.,.5,w2)+.35*fold;`,
    // 1 coarse tabby weave with slubs
    `float N=48.; vec2 p=uv*N; float sl=1.+.35*gn(uv*vec2(6.,40.),vec2(6.,40.)); vec2 q=fract(p)-.5; float ch=mod(floor(p.x)+floor(p.y),2.); float a=sqrt(sat(1.-pow(q.y*2.05,2.)))*(.6+.4*cos(q.x*3.1416)*(ch*2.-1.)), b=sqrt(sat(1.-pow(q.x*2.05,2.)))*(.6-.4*cos(q.y*3.1416)*(ch*2.-1.)); return max(a,b)*.75*sl+.2*f01(uv*8.,vec2(8.),4);`,
    // 2 weathered stone grain
    `float g=f01(uv*22.,vec2(22.),5); float pit=ss(.0,.34,wor(uv*34.,vec2(34.),1.).x); return .6*g+.4*mix(.4,1.,pit)-.35*cracks(uv,5.,.03);`,
    // 3 corroded metal
    `float g=f01(uv*40.,vec2(40.),4); float pit=ss(.05,.28,wor(uv*28.,vec2(28.),1.).x); float cr=ss(.55,.62,f01(uv*9.,vec2(9.),5)); return .35*g+.3*pit+.35*cr;`,
  ];
  bodies.forEach((b, i) => {
    const m = pass(`${NOISE}\nin vec2 vUv; out vec4 o; float H(vec2 uv){ ${b} } void main(){ float e=1./${S}.; float h=H(vUv); vec2 g=vec2(H(vUv+vec2(e,0))-H(vUv-vec2(e,0)),H(vUv+vec2(0,e))-H(vUv-vec2(0,e)))*4.; o=vec4(g*.5+.5,clamp(h,0.,1.),1.); }`);
    draw(renderer, m, rt, i); m.dispose();
  });
  return (detail = rt.texture);
}
