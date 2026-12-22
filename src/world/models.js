import * as T from 'three';
import { hasSculpt, sculptMesh, loadSculpts, sculptData } from '../gfx/sculpt.js';

// Every baked model the game ships, with the micro-relief density that suits its size.
export const MODELS = {
  'xueshi-body': 6, 'xueshi-head': 9, 'zongzi-body': 6, 'zongzi-head': 9, 'shiwang-body': 6, 'shiwang-head': 8, shibie: 14,
  'fp-fist': 14, 'fp-shovel': 14, 'fp-flare': 14, 'misc-battery': 14, 'misc-bandage': 14, 'misc-note': 14, 'misc-letter': 14, 'misc-candle': 14, skull: 12,
  guardian: 3, attendant: 4, 'attendant-head': 9, 'soldier-headless': 4, 'soldier-head': 9, pushou: 9, dragonpillar: 2, dragonhead: 4, 'doorleaf-stone': 3, 'doorleaf-bronze': 3, 'rubble-a': 5, 'rubble-b': 4, 'rubble-c': 4,
  bronzetree: 2, facebird: 9, ding: 4, lamptree: 4, walllamp: 7, brazier: 4, lever: 6, leverarm: 8, beam: 3,
  ...Object.fromEntries('mirror bi cup seal sword mask bell figurine tiger birdkey jademask tigerweight spear hoof nailkey rice mojin'.split(' ').map((k) => ['loot-' + k, 12])),
  'coffin-body-red': 7, 'coffin-body-black': 7, 'coffin-lid-red': 7, 'coffin-lid-black': 7, 'sarcophagus-body': 2.5, 'sarcophagus-lid': 2.5,
  'skeleton-lying': 8, 'skeleton-sitting': 8, 'skeleton-crawl': 8, 'skeleton-armor': 8, 'bonepile-a': 8, 'bonepile-b': 8, skullwall: 8, explorer: 9, horse: 6, 'jar-a': 6, 'jar-b': 6, 'jar-c': 6, 'jar-d': 6, altar: 3, handbone: 9,
};
export const loadModels = (onProgress) => loadSculpts(Object.keys(MODELS), onProgress);
export const has = hasSculpt;

export function model(name, { x = 0, y = 0, z = 0, ry = 0, scale = 1, ...opt } = {}) {
  const m = sculptMesh(name, { detailScale: MODELS[name] ?? 4, detail: 0.85, ...opt });
  m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(scale); return m;
}

// Level-of-detail and wall occlusion for sculpted meshes; refreshed a few times per second.
const P = new T.Vector3();
export class SculptCuller {
  constructor(root, visible) { this.items = []; this.visible = visible; this.t = 0; this.root = root; }
  scan() { this.items = []; this.root.traverse((o) => { if (o.isMesh && o.userData.sculpt && !o.isInstancedMesh) { const hi = (o.userData.hi ||= o.geometry); this.items.push({ o, hi, lo: hi.userData.low, skinned: !!o.isSkinnedMesh, r: hi.boundingSphere?.radius || 1, seen: 0 }); } }); }
  update(dt, cam, low) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.12; const now = performance.now();
    for (const i of this.items) {
      const o = i.o; if (!o.parent) continue; P.copy(i.hi.boundingSphere.center); o.localToWorld(P); const s = o.matrixWorld.getMaxScaleOnAxis(), r = i.r * s, d = P.distanceTo(cam);
      if (i.lo) { const far = (low ? 1.5 : 6) + r * (low ? 1.5 : 5); o.geometry = d - r > far ? i.lo : i.hi; }
      if (i.skinned) continue; if (d < r + 5 || this.visible(cam, P, r)) i.seen = now; o.visible = now - i.seen < 500;
    }
  }
}
export { sculptData };
