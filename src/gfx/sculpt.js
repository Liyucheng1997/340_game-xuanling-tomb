import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { detailArray } from './texgen.js';

// Runtime for models baked by tools/sculpt: decoding, material and skeleton setup.
const lib = new Map();
const base = import.meta.env?.BASE_URL || './';

function decode(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x4c55434d) throw new Error('bad model file');
  const hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), at = 8 + hl;
  const S = (k, stride) => { const [o, l] = head.s[k], out = new Uint8Array(head.n * stride); MeshoptDecoder.decodeVertexBuffer(out, head.n, stride, new Uint8Array(buf, at + o, l)); return out; };
  const qp = new Uint16Array(S('pos', 8).buffer), pos = new Float32Array(head.n * 3), k = head.ext / 65535;
  for (let i = 0; i < head.n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = qp[i * 4 + a] * k + head.lo[a];
  const qn = new Int8Array(S('nor', 4).buffer), nor = new Float32Array(head.n * 3); for (let i = 0; i < head.n; i++) for (let a = 0; a < 3; a++) nor[i * 3 + a] = qn[i * 4 + a] / 127;
  for (let i = 0; i < head.n; i++) { const k3 = i * 3, l = Math.hypot(nor[k3], nor[k3 + 1], nor[k3 + 2]); if (l < 0.3) { nor[k3] = 0; nor[k3 + 1] = 1; nor[k3 + 2] = 0; } else { nor[k3] /= l; nor[k3 + 1] /= l; nor[k3 + 2] /= l; } }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('aCol', new T.BufferAttribute(S('col', 4), 4, true)); g.setAttribute('aAux', new T.BufferAttribute(S('aux', 4), 4, true));
  if (head.bones) { g.setAttribute('skinIndex', new T.BufferAttribute(S('si', 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(S('sw', 4), 4, true)); }
  const I = (k, n) => { const [o, l] = head.s[k], idx = new Uint8Array(n * 4); MeshoptDecoder.decodeIndexBuffer(idx, n, 4, new Uint8Array(buf, at + o, l)); const i32 = new Uint32Array(idx.buffer); return new T.BufferAttribute(head.n < 65536 ? new Uint16Array(i32) : i32, 1); };
  g.setIndex(I('idx', head.i)); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.shared = true;
  if (head.i1) { const lo = new T.BufferGeometry(); for (const k in g.attributes) lo.setAttribute(k, g.attributes[k]); lo.setIndex(I('idx1', head.i1)); lo.boundingSphere = g.boundingSphere; lo.boundingBox = g.boundingBox; lo.userData.shared = true; g.userData.low = lo; }
  return { geometry: g, bones: head.bones, meta: head.meta || {} };
}

export async function loadSculpts(names, onProgress) {
  await MeshoptDecoder.ready; let done = 0;
  await Promise.all(names.map(async (n) => { if (!lib.has(n)) { const r = await fetch(`${base}models/${n}.bin`); const buf = r.ok && !(r.headers.get('content-type') || '').includes('html') ? await r.arrayBuffer() : null; if (buf) lib.set(n, decode(buf)); else console.warn('missing model', n); } onProgress?.(++done / names.length, n); }));
}
export const hasSculpt = (n) => lib.has(n);
export const sculptData = (n) => { const m = lib.get(n); if (!m) throw new Error(`sculpt not loaded: ${n}`); return m; };

// Vertex-coloured PBR with triplanar micro-normals in rest-pose object space, baked AO and wet look.
const mats = new Map();
export function sculptMaterial({ key = 'std', detailScale = 3, detail = 1, wet = 0, tint = 0xffffff, side = T.FrontSide, sss = 0, glow = 0x000000, rough = 1, legs = null, uniforms = null } = {}) {
  const id = `${key}|${detailScale}|${detail}|${wet}|${tint}|${side}|${sss}|${glow}|${rough}|${!!legs}`;
  if (!uniforms && mats.has(id)) return mats.get(id);
  const m = new T.MeshStandardMaterial({ color: tint, side, emissive: glow });
  const u = { uDetail: { value: detailArray() }, uDS: { value: detailScale }, uDK: { value: detail }, uWet: { value: wet }, uSSS: { value: sss }, uRough: { value: rough }, uLegT: legs || { value: 0 }, ...uniforms };
  if (legs) m.defines = { ...m.defines, LEGS: 1 };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aCol; attribute vec4 aAux; varying vec4 vCol; varying vec4 vAux; varying vec3 vOP; varying vec3 vON; varying mat3 vO2V; uniform float uLegT;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#if defined(LEGS) && defined(USE_INSTANCING)
 { float lk=smoothstep(.055,.13,abs(position.x)); float ph=uLegT*26.+instanceMatrix[3].x*9.+sign(position.x)*1.57+floor(position.z*14.)*2.1; transformed.z+=sin(ph)*.022*lk; transformed.y+=max(0.,cos(ph))*.020*lk; }
#endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vCol=aCol; vAux=aAux; vOP=position; vON=normal;
      mat3 o2v=normalMatrix;
      #ifdef USE_SKINNING
        o2v=normalMatrix*mat3(skinMatrix);
      #endif
      #ifdef USE_INSTANCING
        o2v=normalMatrix*mat3(instanceMatrix);
      #endif
      vO2V=o2v;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      uniform sampler2DArray uDetail; uniform float uDS,uDK,uWet,uSSS,uRough; varying vec4 vCol; varying vec4 vAux; vec4 cCol, cAux; varying vec3 vOP; varying vec3 vON; varying mat3 vO2V; float gDet;`)
      .replace('#include <color_fragment>', `cCol=clamp(vCol,0.,1.); cAux=clamp(vAux,0.,1.); vec3 sc=cCol.rgb; sc=sc*(sc*(sc*.305306+.682171)+.012523); diffuseColor.rgb*=sc;
        vec3 oN=normalize(vON+vec3(1e-5,2e-5,1e-5)), tw=pow(abs(oN),vec3(4.)); tw/=tw.x+tw.y+tw.z; float ly=floor(cAux.z*3.+.5), ds=uDS*(ly>.5&&ly<1.5?2.6:1.), dk=uDK*(ly>.5&&ly<1.5?.7:1.);
        vec3 dx=texture(uDetail,vec3(vOP.zy*ds,ly)).rgb, dy=texture(uDetail,vec3(vOP.xz*ds,ly)).rgb, dz=texture(uDetail,vec3(vOP.xy*ds,ly)).rgb;
        gDet=dx.b*tw.x+dy.b*tw.y+dz.b*tw.z; diffuseColor.rgb*=mix(1.,.55+.8*gDet,min(dk,1.));
        diffuseColor.rgb*=mix(.35,1.,cAux.x);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(cCol.a*uRough+(.5-gDet)*.25*uDK,.05,1.); roughnessFactor=mix(roughnessFactor,.16+.25*(1.-gDet),uWet);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cAux.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 g=vec3(0.); vec2 a=(dx.rg-.5)*tw.x, b=(dy.rg-.5)*tw.y, c=(dz.rg-.5)*tw.z; g.zy+=a; g.xz+=b; g.xy+=c; g-=oN*dot(g,oN); normal=normalize(normal-normalize(vO2V[0]+1e-9)*g.x*dk*1.5-normalize(vO2V[1]+1e-9)*g.y*dk*1.5-normalize(vO2V[2]+1e-9)*g.z*dk*1.5); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ vec3 dq=max(abs(dFdx(normal)),abs(dFdy(normal))); material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(dot(dq,dq)*.7,.45))); float fd=length(vViewPosition); material.roughness=mix(material.roughness,max(material.roughness,.62),smoothstep(5.,16.,fd)); }')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e6)) gl_FragColor.rgb=vec3(0.);\ngl_FragColor.rgb=min(gl_FragColor.rgb,vec3(mix(24.,.9,smoothstep(3.,14.,length(vViewPosition)))));')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=totalEmissiveRadiance*cAux.w+diffuseColor.rgb*cAux.w*cAux.w*2.;')
      .replace('#include <aomap_fragment>', `float bao=cAux.x; reflectedLight.indirectDiffuse*=bao; reflectedLight.indirectSpecular*=bao*bao; reflectedLight.directSpecular*=mix(bao,1.,.35); reflectedLight.directDiffuse*=mix(bao,1.,.6);
        if(uSSS>0.){ float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.5); reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(1.,.25,.12)*fr*uSSS; }`);
  };
  m.customProgramCacheKey = () => 'sculpt1' + (legs ? 'L' : '');
  if (!uniforms) mats.set(id, m);
  return m;
}

export function sculptMesh(name, opts = {}) {
  const d = sculptData(name), m = new T.Mesh(d.geometry, opts.material || sculptMaterial(opts));
  m.castShadow = opts.cast ?? true; m.receiveShadow = true; m.userData.sculpt = true;
  return m;
}

// Skinned instance: returns { mesh, bones: {name: Bone} }.
export function sculptSkinned(name, opts = {}) {
  const d = sculptData(name), bones = {}, list = [];
  for (const b of d.bones) { const o = new T.Bone(); o.name = b.name; bones[b.name] = o; list.push(o); const p = d.bones.find((q) => q.name === b.parent); if (p) { bones[p.name].add(o); o.position.set(b.pos[0] - p.pos[0], b.pos[1] - p.pos[1], b.pos[2] - p.pos[2]); } else o.position.set(...b.pos); }
  const mesh = new T.SkinnedMesh(d.geometry, opts.material || sculptMaterial(opts));
  mesh.add(...list.filter((b) => !b.parent)); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(list));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.sculpt = true;
  return { mesh, bones };
}
