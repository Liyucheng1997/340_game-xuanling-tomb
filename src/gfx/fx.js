import * as T from 'three';
import { softDot, smokeTexture } from './textures.js';

export const fxTime = { value: 0 };

const noiseGLSL = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

// Billboarded procedural flame; HDR colours feed the bloom pass.
export function flameMaterial(kind = 'fire') {
  const palettes = {
    fire: [new T.Vector3(3.2, 2.5, 1.4), new T.Vector3(2.2, 0.75, 0.18)],
    ghost: [new T.Vector3(1.6, 3.2, 2.6), new T.Vector3(0.2, 1.3, 0.9)],
    flare: [new T.Vector3(4, 2.2, 1.8), new T.Vector3(3, 0.3, 0.15)],
    candle: [new T.Vector3(3.4, 2.8, 1.8), new T.Vector3(2.4, 1, 0.3)],
  };
  const [a, b] = palettes[kind];
  return new T.ShaderMaterial({
    uniforms: { uTime: fxTime, uA: { value: a }, uB: { value: b }, uIntensity: { value: 1 } },
    vertexShader: `
      varying vec2 vUv; varying float vSeed;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.);
        vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
        mv.xy += position.xy * sc;
        vSeed = fract(dot(modelMatrix[3].xyz, vec3(12.9898,78.233,37.719)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uIntensity;
      varying vec2 vUv; varying float vSeed;
      ${noiseGLSL}
      void main(){
        vec2 p = vUv*2.-1.;
        float t = uTime*3.2 + vSeed*40.;
        float n = vnoise(vec2(p.x*3.+vSeed*9., p.y*2.2 - t));
        float y = vUv.y;
        p.x += (n-.5)*.45*y;
        float width = mix(.62, .02, pow(y, .8)) * (.8 + .4*n);
        float d = abs(p.x)/max(width, .001);
        float shape = smoothstep(1., .25, d) * smoothstep(0., .12, y) * smoothstep(1., .45, y + (n-.5)*.35);
        float core = smoothstep(.55, 0., d) * smoothstep(.75, .1, y);
        vec3 col = mix(uB, uA, core);
        float a = shape * uIntensity;
        gl_FragColor = vec4(col*a, a);
      }`,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  });
}

const flameGeo = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
let haloMat = null;

// Returns a group containing flame + halo; scale the group for bigger fires.
export function makeFlame(kind = 'fire', height = 0.4) {
  const g = new T.Group();
  const f = new T.Mesh(flameGeo, flameMaterial(kind));
  f.scale.set(height * 0.55, height, 1);
  f.renderOrder = 10; f.frustumCulled = false;
  g.add(f);
  haloMat ||= new T.SpriteMaterial({ map: softDot(), color: 0xffa050, transparent: true, opacity: 0.16, depthWrite: false, blending: T.AdditiveBlending });
  const halo = new T.Sprite(kind === 'ghost' ? haloMat.clone() : haloMat);
  if (kind === 'ghost') halo.material.color.set(0x60ffc8);
  halo.scale.setScalar(height * 3.2); halo.position.y = height * 0.45;
  g.add(halo);
  g.userData.flame = f; g.userData.halo = halo;
  return g;
}

// Dust motes that only show up inside the headlamp cone.
export function createDust(count = 1400) {
  const geo = new T.BufferGeometry();
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('seed', new T.BufferAttribute(seeds, 3));
  const uniforms = {
    uTime: fxTime, uCam: { value: new T.Vector3() }, uLampPos: { value: new T.Vector3() }, uLampDir: { value: new T.Vector3(0, 0, -1) },
    uLamp: { value: 1 }, uSize: { value: 13 }, uTint: { value: new T.Color(1, 0.95, 0.85) },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 seed; uniform float uTime; uniform vec3 uCam; uniform vec3 uLampPos; uniform vec3 uLampDir; uniform float uLamp; uniform float uSize;
      varying float vA;
      const float BOX = 12.;
      void main(){
        vec3 p = seed * BOX;
        p += vec3(sin(uTime*.13 + seed.y*30.)*.5, -uTime*(.02 + seed.z*.05), cos(uTime*.1 + seed.x*20.)*.5);
        p = mod(p - uCam + BOX*.5, BOX) - BOX*.5 + uCam;
        vec3 L = p - uLampPos; float dist = length(L);
        float cone = smoothstep(.84, .975, dot(L/max(dist,.001), uLampDir));
        vA = cone * (1. - smoothstep(1.5, 11., dist)) * smoothstep(.8, 2.4, dist) * uLamp * .75;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_PointSize = uSize * (.5 + seed.x) / max(-mv.z, .1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uTint; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; gl_FragColor = vec4(uTint * a * 1.1, a); }`,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = false;
  return { object: pts, uniforms };
}

// CPU particle pool rendered as a single Points draw.
export class Particles {
  constructor(max = 500, { additive = false, texture = 'dot' } = {}) {
    this.max = max; this.list = [];
    const geo = new T.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    geo.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('aColor', new T.BufferAttribute(this.col, 4).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('aSize', new T.BufferAttribute(this.size, 1).setUsage(T.DynamicDrawUsage));
    this.geo = geo;
    const mat = new T.ShaderMaterial({
      uniforms: { uMap: { value: texture === 'smoke' ? smokeTexture() : softDot() }, uScale: { value: 420 } },
      vertexShader: `
        attribute vec4 aColor; attribute float aSize; uniform float uScale; varying vec4 vC;
        void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = aSize * uScale / max(-mv.z,.05); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D uMap; varying vec4 vC;
        void main(){ vec4 t = texture2D(uMap, gl_PointCoord); float a = t.a * vC.a; if(a < .003) discard; gl_FragColor = vec4(vC.rgb * ${additive ? 'a' : '1.'}, a); }`,
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
    });
    this.object = new T.Points(geo, mat);
    this.object.frustumCulled = false;
    this.object.renderOrder = 5;
  }
  emit(o) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({
      x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, life: 0, max: o.life || 1,
      size: o.size || 0.1, grow: o.grow || 0, r: o.r ?? 1, g: o.g ?? 1, b: o.b ?? 1, a: o.a ?? 1,
      gravity: o.gravity || 0, drag: o.drag || 0, floor: o.floor ?? -99, fade: o.fade ?? 1,
    });
  }
  update(dt) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life += dt;
      if (p.life >= p.max) { L.splice(i, 1); continue; }
      p.vy -= p.gravity * dt;
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vy *= k; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
    }
    for (let i = 0; i < this.max; i++) {
      const p = L[i];
      if (!p) { this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      const t = p.life / p.max;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.size[i] = p.size + p.grow * p.life;
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b;
      this.col[i * 4 + 3] = p.a * (p.fade ? Math.min(1, t * 8) * (1 - t) : 1);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }
  clear() { this.list.length = 0; }
}

// A fixed pool of point lights reassigned to the most relevant sources each frame.
// Keeping the count constant avoids shader recompiles when lights come and go.
export class LightPool {
  constructor(scene, size = 8) {
    this.sources = new Set();
    this.lights = [];
    for (let i = 0; i < size; i++) {
      const l = new T.PointLight(0xffffff, 0, 10, 2);
      l.userData.src = null;
      scene.add(l);
      this.lights.push(l);
    }
  }
  add(src) {
    const s = { position: src.position || new T.Vector3(), color: new T.Color(src.color ?? 0xffaa55), intensity: src.intensity ?? 20, distance: src.distance ?? 10,
      flicker: src.flicker ?? 0.2, enabled: src.enabled ?? true, seed: Math.random() * 100, priority: src.priority ?? 1, halo: src.halo ?? 1, level: 0 };
    this.sources.add(s);
    return s;
  }
  remove(s) { this.sources.delete(s); }
  clear() { this.sources.clear(); for (const l of this.lights) { l.intensity = 0; l.userData.src = null; } }
  update(cam, time, dt, reach = null) {
    const ranked = [];
    for (const s of this.sources) {
      // Lights behind shut doors or far around corners must not bleed through masonry.
      if (reach && !reach(s.position)) { s.level = Math.max(0, s.level - dt * 3); if (s.level <= 0) continue; } else s.reached = true;
      if (!s.enabled) { s.level = Math.max(0, s.level - dt * 4); if (s.level <= 0) continue; }
      const d = s.position.distanceTo(cam);
      if (d > s.distance + 18) continue;
      ranked.push([d / (s.priority * (0.5 + s.intensity / 40)), s]);
    }
    ranked.sort((a, b) => a[0] - b[0]);
    const chosen = new Set(ranked.slice(0, this.lights.length).map((r) => r[1]));
    const free = [];
    for (const l of this.lights) {
      if (l.userData.src && chosen.has(l.userData.src)) chosen.delete(l.userData.src);
      else { l.userData.src = null; free.push(l); }
    }
    for (const s of chosen) { const l = free.pop(); if (!l) break; l.userData.src = s; l.userData.fade = 0; }
    for (const l of this.lights) {
      const s = l.userData.src;
      if (!s) { l.intensity = 0; continue; }
      if (s.enabled && (!reach || reach(s.position))) s.level = Math.min(1, s.level + dt * 3);
      l.userData.fade = Math.min(1, (l.userData.fade || 0) + dt * 5);
      const fl = 1 + (Math.sin(time * 11 + s.seed) * 0.5 + Math.sin(time * 23.7 + s.seed * 2) * 0.3 + Math.sin(time * 5.1 + s.seed) * 0.2) * s.flicker;
      l.position.copy(s.position); l.color.copy(s.color); l.distance = s.distance;
      l.intensity = s.intensity * fl * s.level * l.userData.fade;
    }
  }
}
