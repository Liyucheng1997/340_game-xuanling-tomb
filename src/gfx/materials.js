import * as T from 'three';
import * as tex from './textures.js';
import { shellMaterial, triMaterial } from './surfaces.js';

// Shared material library: parallax shell surfaces for architecture, triplanar PBR for props.
let lib = null;
export function materials() {
  if (lib) return lib;
  const D = T.DoubleSide, S = (o) => new T.MeshStandardMaterial(o);
  lib = {
    wall: shellMaterial('brick'), frieze: shellMaterial('frieze', { color: 0xe8dcc8 }), ashlar: shellMaterial('ashlar'), ashlarDark: shellMaterial('ashlar', { color: 0x9a9a94 }),
    floor: shellMaterial('slab', { floor: true }), earth: shellMaterial('earth', { pom: 0, normal: 1.25 }), earthFloor: shellMaterial('earth', { floor: true, pom: 0, normal: 1.1, color: 0xc8b8a4 }),
    ceiling: shellMaterial('ashlar', { color: 0xb0aca2, pom: 0 }), sandFloor: shellMaterial('sand', { floor: true, grime: 0.15 }), pitFloor: shellMaterial('earth', { floor: true, pom: 0, color: 0x6a5a4c, wet: 0.6 }),
    stars: starMaterial(),
    stone: triMaterial('stone'), stoneDark: triMaterial('stone', { color: 0x8a8a84 }), carved: triMaterial('stone', { color: 0xc8c0a8 }),
    lacquer: triMaterial('lacquer', { color: 0x9a928a, rough: 1.35 }), lacquerBlack: triMaterial('lacquer', { color: 0x4a4040 }), wood: triMaterial('wood', { color: 0xd8c8b4 }), woodDark: triMaterial('wood', { color: 0x8a7a6c }), root: triMaterial('wood', { scale: 4, color: 0x7a6450 }),
    bronze: triMaterial('metal', { color: 0xa88850, metal: 0.8 }), bronzeDark: triMaterial('metal', { color: 0x6a6448, metal: 0.6 }), gold: triMaterial('metal', { color: 0xe0b050, metal: 0.95, rough: 0.7 }),
    jade: S({ color: 0x7fb89a, roughness: 0.2, metalness: 0.05, emissive: 0x1d4a3a, emissiveIntensity: 0.15 }), jadeWhite: S({ color: 0xd9e3cf, roughness: 0.25 }), eyeStone: S({ color: 0x3f6a58, roughness: 0.15 }),
    bone: triMaterial('stone', { scale: 4, color: 0xffeecb }), cloth: triMaterial('cloth', { color: 0xd8c8a0 }), clothRed: triMaterial('cloth', { color: 0xc04030 }), clothBlue: triMaterial('cloth', { color: 0x58687c }), jacket: triMaterial('cloth', { color: 0x8a9460, side: D }),
    leather: triMaterial('leather'), glove: triMaterial('leather', { color: 0xb09a80 }), rope: triMaterial('cloth', { scale: 1.6, color: 0xc8a870 }), iron: triMaterial('metal', { color: 0x70706c, metal: 0.8 }), steel: triMaterial('metal', { metal: 0.9, color: 0xc8ccc8, rough: 0.8 }), paint: triMaterial('metal', { color: 0x5a6a48, metal: 0.1 }),
    hair: hairMaterial(), nail: S({ color: 0x2a2620, roughness: 0.4 }), eye: new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.8, 1.4) }),
    ceramic: triMaterial('stone', { scale: 2, color: 0xc88a60 }), ceramicGlaze: S({ color: 0x3a5a4a, roughness: 0.25 }), wax: S({ color: 0xcfc3a0, roughness: 0.45, emissive: 0x5a2c0c, emissiveIntensity: 0.35 }),
    paper: new T.MeshLambertMaterial({ color: 0xb8aa84, side: D }), talisman: new T.MeshLambertMaterial({ map: tex.talismanTexture(), side: D }), web: webMaterial(), black: new T.MeshBasicMaterial({ color: 0x000000 }), coal: triMaterial('stone', { scale: 3, color: 0x282420 }),
  };
  return lib;
}

function starMaterial() {
  const m = shellMaterial('ashlar', { pom: 0, color: 0xffffff, normal: 0.6 }), map = tex.starTexture(), inner = m.onBeforeCompile;
  m.onBeforeCompile = (S) => { inner(S); S.uniforms.tStar = { value: map };
    S.fragmentShader = S.fragmentShader.replace('uniform float uWet, uReflOn;', 'uniform float uWet, uReflOn; uniform sampler2D tStar; vec3 gStar;')
      .replace('float roughnessFactor=', 'gStar=texture2D(tStar,vUv/16.).rgb; float pl=smoothstep(.62,.5,gG.a); diffuseColor.rgb=mix(diffuseColor.rgb,gStar*(.55+.8*hh),pl); float roughnessFactor=')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gStar*gStar*gStar*pl*1.4;'); };
  m.customProgramCacheKey = () => 'stars2'; return m;
}

function hairMaterial() {
  const m = new T.MeshLambertMaterial({ color: 0x0d0a08, alphaMap: tex.hairTexture(), alphaTest: 0.4, side: T.DoubleSide }), u = { uTime: { value: 0 }, uSway: { value: 1 } };
  m.userData.u = u;
  m.onBeforeCompile = (S) => { Object.assign(S.uniforms, u); S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uSway;').replace('#include <begin_vertex>', '#include <begin_vertex>\n float hw=1.-uv.y; hw*=hw; transformed.x+=sin(uTime*1.7+position.y*9.+position.z*20.)*.012*hw*uSway; transformed.z+=cos(uTime*1.3+position.x*14.)*.014*hw*uSway;').replace('varying vec3 vViewPosition;', 'varying vec3 vViewPosition;'); S.fragmentShader = S.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=.35+.65*fract(sin(floor(vAlphaMapUv.x*90.)*12.9)*43758.5); outgoingLight=min(outgoingLight,vec3(.5));\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'hair'; return m;
}

function webMaterial() { return new T.MeshStandardMaterial({ map: tex.webTexture(), transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide, roughness: 0.6, color: 0x9a9a90 }); }

export function muralMaterial(kind) {
  const m = triMaterial('stone', { scale: 1.2, normal: 0.8 }), map = tex.muralTexture(kind), inner = m.onBeforeCompile;
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = (S) => { inner(S); S.uniforms.tMur = { value: map }; S.fragmentShader = S.fragmentShader.replace('varying mat3 vO2V;', 'varying mat3 vO2V; uniform sampler2D tMur;').replace('float roughnessFactor=', `vec4 mu=texture2D(tMur,vUv); vec2 e=1./vec2(textureSize(tMur,0)); vec2 mg=vec2(texture2D(tMur,vUv+vec2(e.x*1.5,0.)).a-texture2D(tMur,vUv-vec2(e.x*1.5,0.)).a, texture2D(tMur,vUv+vec2(0.,e.y*1.5)).a-texture2D(tMur,vUv-vec2(0.,e.y*1.5)).a); float worn=smoothstep(.70,.56,gN.b+.0)*0.; diffuseColor.rgb=mix(mu.rgb*(.55+.75*diffuseColor.rgb*6.),diffuseColor.rgb,worn); float roughnessFactor=`).replace('normal=normalize(normal+(normalize(vO2V[0])*g.x', 'g.xy-=mg*.9; normal=normalize(normal+(normalize(vO2V[0])*g.x'); };
  m.customProgramCacheKey = () => 'mural2'; return m;
}
export function plaqueMaterial(text, bg, fg) { return new T.MeshLambertMaterial({ map: tex.plaqueTexture(text, bg, fg) }); }
