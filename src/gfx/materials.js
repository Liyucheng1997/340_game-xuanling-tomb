import * as T from 'three';
import * as tex from './textures.js';

// Shared material library. Textures are cloned per material so repeats can differ.
let lib = null;

function withRepeat(t, x, y = x) {
  if (!t) return null;
  const c = t.clone();
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
}

// Matte (no specular) variant for cloth and hair: dark fabrics otherwise pick up a
// plastic-looking sheen from the coaxial headlamp.
function matte(set, opts = {}, repeat = 1) {
  return new T.MeshLambertMaterial({ map: withRepeat(set.map, repeat), normalMap: withRepeat(set.normalMap, repeat), ...opts });
}

function standard(set, opts = {}, repeat = 1) {
  return new T.MeshStandardMaterial({
    map: withRepeat(set.map, repeat), normalMap: withRepeat(set.normalMap, repeat),
    roughnessMap: set.roughnessMap ? withRepeat(set.roughnessMap, repeat) : null,
    ...opts,
  });
}

export function materials() {
  if (lib) return lib;
  const brick = tex.brickTextures(), slab = tex.slabTextures(), earth = tex.earthTextures(), stone = tex.stoneTextures();
  const lacquer = tex.lacquerTextures(), wood = tex.woodTextures(), bronze = tex.bronzeTextures(), sand = tex.sandTextures();
  const bone = tex.boneTextures(), cloth = tex.clothTextures(), skin = tex.skinTextures();
  lib = {
    // Level shell materials use world-space UVs, so repeat stays 1.
    wall: standard(brick, { color: 0xb8bab2, roughness: 0.92, vertexColors: true, normalScale: new T.Vector2(1.4, 1.4) }),
    wallDark: standard(brick, { color: 0x7d807a, roughness: 0.95, vertexColors: true }),
    floor: standard(slab, { color: 0xb0aea2, roughness: 1, vertexColors: true, normalScale: new T.Vector2(1.2, 1.2) }),
    earth: standard(earth, { color: 0xd2b89c, roughness: 1, vertexColors: true, normalScale: new T.Vector2(1.6, 1.6) }),
    ceiling: standard(brick, { color: 0x8a8c86, roughness: 1, vertexColors: true }),
    stars: new T.MeshStandardMaterial({ map: tex.starTexture(), roughness: 1, vertexColors: true, emissive: 0xffffff, emissiveMap: tex.starTexture(), emissiveIntensity: 0.45 }),
    sandFloor: standard(sand, { color: 0xc9b89a, roughness: 1, vertexColors: true }),
    pitFloor: standard(earth, { color: 0x5a4c40, roughness: 1, vertexColors: true }),
    // Props.
    stone: standard(stone, { color: 0xa6a89c, roughness: 0.9 }),
    stoneDark: standard(stone, { color: 0x626860, roughness: 0.95 }),
    carved: standard(stone, { color: 0x8f8a78, roughness: 0.85 }, 2),
    lacquer: standard(lacquer, { color: 0xffffff, roughness: 0.55 }),
    lacquerBlack: standard(lacquer, { color: 0x3a3534, roughness: 0.5 }),
    wood: standard(wood, { color: 0xb09078, roughness: 0.9 }),
    woodDark: standard(wood, { color: 0x5a4a3e, roughness: 0.95 }),
    root: new T.MeshLambertMaterial({ color: 0x3a291b }),
    bronze: standard(bronze, { color: 0xffffff, metalness: 0.75, roughness: 0.55 }),
    bronzeDark: standard(bronze, { color: 0x77705c, metalness: 0.7, roughness: 0.65 }),
    gold: new T.MeshStandardMaterial({ color: 0xd4af62, metalness: 1, roughness: 0.32 }),
    jade: new T.MeshStandardMaterial({ color: 0x7fb89a, roughness: 0.2, metalness: 0.05, emissive: 0x1d4a3a, emissiveIntensity: 0.4 }),
    eyeStone: new T.MeshStandardMaterial({ color: 0x3f6a58, roughness: 0.2, emissive: 0x0d2a20, emissiveIntensity: 0.6 }),
    jadeWhite: new T.MeshStandardMaterial({ color: 0xd9e3cf, roughness: 0.25, emissive: 0x2a3326, emissiveIntensity: 0.3 }),
    bone: standard(bone, { color: 0xa89c80, roughness: 0.8 }),
    cloth: matte(cloth, { color: 0x6a6450 }),
    clothRed: matte(cloth, { color: 0x6a2a20 }),
    clothBlue: matte(cloth, { color: 0x283040 }),
    jacket: matte(cloth, { color: 0x56623f }),
    leather: new T.MeshStandardMaterial({ color: 0x3e2c20, roughness: 0.7 }),
    rope: matte(cloth, { color: 0x7c6848 }, 4),
    iron: new T.MeshStandardMaterial({ color: 0x3a3a38, metalness: 0.8, roughness: 0.6 }),
    steel: new T.MeshStandardMaterial({ color: 0x8a8d88, metalness: 0.9, roughness: 0.35 }),
    skin: standard(skin, { color: 0xb8b0a0, roughness: 0.75 }),
    skinDark: standard(skin, { color: 0x6a4a40, roughness: 0.7 }),
    corpse: standard(skin, { color: 0x7d857a, roughness: 0.62 }),
    corpseRed: standard(skin, { color: 0x6e3f36, roughness: 0.55 }),
    hair: new T.MeshLambertMaterial({ color: 0x0c0a09, alphaMap: tex.hairTexture(), alphaTest: 0.45, side: T.DoubleSide }),
    nail: new T.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.4 }),
    eye: new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.8, 1.4) }),
    ceramic: standard(stone, { color: 0x8a5a3a, roughness: 0.8 }, 2),
    ceramicGlaze: new T.MeshStandardMaterial({ color: 0x3a5a4a, roughness: 0.25 }),
    wax: new T.MeshStandardMaterial({ color: 0xe8e0c8, roughness: 0.6, emissive: 0x2a2010, emissiveIntensity: 0.3 }),
    paper: new T.MeshStandardMaterial({ color: 0xd8cca8, roughness: 1, side: T.DoubleSide }),
    talisman: new T.MeshStandardMaterial({ map: tex.talismanTexture(), roughness: 1, side: T.DoubleSide }),
    web: new T.MeshBasicMaterial({ map: tex.webTexture(), transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }),
    black: new T.MeshBasicMaterial({ color: 0x000000 }),
    coffinHead: new T.MeshStandardMaterial({ map: tex.coffinHeadTexture(), roughness: 0.6 }),
    beetle: new T.MeshStandardMaterial({ color: 0x3a1a12, metalness: 0.4, roughness: 0.25 }),
    boss: standard(bronze, { color: 0x9a8a6a, metalness: 0.85, roughness: 0.45 }),
  };
  return lib;
}

export function muralMaterial(kind) {
  return new T.MeshStandardMaterial({ map: tex.muralTexture(kind), roughness: 1 });
}

export function plaqueMaterial(text, bg, fg) {
  return new T.MeshStandardMaterial({ map: tex.plaqueTexture(text, bg, fg), roughness: 0.7 });
}
