// Dev-only turntable: /viewer.html?m=<model>&v=yaw,pitch,zoom;yaw,pitch,zoom&t=x,y,z&light=lamp|studio
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { initTexgen } from '../../src/gfx/texgen.js';
import { loadSculpts, sculptMesh, sculptData, sculptSkinned } from '../../src/gfx/sculpt.js';
const q = new URLSearchParams(location.search), names = (q.get('m') || 'test').split(','), views = (q.get('v') || '20,8,1;110,8,1;200,8,1').split(';').map((s) => s.split(',').map(Number));
const canvas = document.getElementById('c'), r = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = Number(q.get('ev') || 1); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
initTexgen(r); const scene = new T.Scene(); scene.background = new T.Color(q.get('bg') ? '#' + q.get('bg') : 0x15171a);
scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
const studio = (q.get('light') || 'studio') === 'studio'; scene.environmentIntensity = studio ? 0.35 : 0.02;
await loadSculpts(names);
let x = 0; const grp = new T.Group(); scene.add(grp);
for (const n of names) { const d = sculptData(n), opt = { wet: Number(q.get('wet') || 0), sss: Number(q.get('sss') || 0), detailScale: Number(q.get('ds') || 3), detail: Number(q.get('dk') || 1) }; const m = d.bones && q.get('pose') ? sculptSkinned(n, opt) : { mesh: sculptMesh(n, opt) }; if (m.bones && q.get('pose')) for (const p of q.get('pose').split(';')) { const [b, rx, ry, rz] = p.split(','); m.bones[b]?.rotation.set(+rx || 0, +ry || 0, +rz || 0); } const bb = d.geometry.boundingBox; if (names.length > 1) { m.mesh.position.x = x - bb.min.x; x += bb.max.x - bb.min.x + 0.15; } grp.add(m.mesh); }
grp.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(grp), c = bb.getCenter(new T.Vector3()), size = bb.getSize(new T.Vector3()), R = size.length() / 2; if (q.get('t')) c.set(...q.get('t').split(',').map(Number));
const fl = new T.Mesh(new T.CircleGeometry(R * 6, 40), new T.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.9 })); fl.rotation.x = -Math.PI / 2; fl.position.y = bb.min.y; fl.receiveShadow = true; if (!q.get('nofloor')) scene.add(fl);
const key = new T.SpotLight(0xfff0dc, 1, 0, 0.7, 0.6, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = R * 0.008; key.shadow.camera.near = R * 0.3; key.shadow.camera.far = R * 9;
const rim = new T.DirectionalLight(0x88aaff, studio ? 1.6 : 0); scene.add(key, key.target, rim, rim.target); key.target.position.copy(c); rim.target.position.copy(c);
const W = innerWidth, H = innerHeight, cols = Number(q.get('cols') || views.length), rows = Math.ceil(views.length / cols), fov = 28;
r.setScissorTest(true);
views.forEach(([yaw, pitch, zoom = 1], i) => {
  const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180, w = W / cols, h = H / rows, dist = R / Math.tan(fov / 2 * Math.PI / 180) / zoom * Math.max(1, h / w) * 0.95;
  // Models face -z, so yaw 0 looks at the front.
  const cam = new T.PerspectiveCamera(fov, w / h, dist * 0.02, dist * 8 + R * 8); const dir = new T.Vector3(Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p));
  cam.position.copy(c).addScaledVector(dir, dist); cam.lookAt(c);
  const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), dir).normalize();
  if (studio) key.position.copy(c).addScaledVector(dir, R * 3).addScaledVector(right, R * 2.4).add(new T.Vector3(0, R * 2.6, 0)); else key.position.copy(cam.position).addScaledVector(right, 0.12).add(new T.Vector3(0, 0.15, 0));
  key.intensity = studio ? 3.2 : 3; rim.position.copy(c).addScaledVector(dir, -R * 3).addScaledVector(right, -R * 2).add(new T.Vector3(0, R * 2, 0));
  const vx = (i % cols) * w, vy = H - h - Math.floor(i / cols) * h; r.setViewport(vx, vy, w, h); r.setScissor(vx, vy, w, h); r.render(scene, cam);
});
document.getElementById('e').textContent = names.map((n) => `${n} ${(sculptData(n).geometry.index.count / 3000) | 0}k tris`).join(' · ');
window.__ready = true;
