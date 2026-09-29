import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Renderer, cameras, post-processing and quality presets.
const FXShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uDamage: { value: 0 }, uPoison: { value: 0 }, uLow: { value: 0 },
    uFear: { value: 0 }, uFade: { value: 0 }, uGrain: { value: 1 }, uVig: { value: 0.85 }, uGas: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uDamage, uPoison, uLow, uFear, uFade, uGrain, uVig, uGas;
    varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      float wob = uPoison * .8 + uGas * .5;
      uv += wob * .0035 * vec2(sin(uv.y * 18. + uTime * 2.), cos(uv.x * 16. + uTime * 1.6));
      vec2 dir = uv - .5;
      float ca = (.0012 + uFear * .006 + uDamage * .012) * length(dir) * 2.;
      vec3 col = vec3(texture2D(tDiffuse, uv + dir * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir * ca).b);
      float lum = dot(col, vec3(.299, .587, .114));
      col = mix(col, vec3(lum), uLow * .65);
      col = mix(col, col * vec3(.72, 1.08, .78), max(uPoison, uGas) * .7);
      float v = smoothstep(.95, .18, length(dir * vec2(1.15, 1.)));
      col *= mix(1., v, uVig);
      float edge = smoothstep(.25, .75, length(dir));
      col = mix(col, vec3(.35, .0, .0) * (.3 + lum) + col * .25, uDamage * edge);
      col = mix(col, col * vec3(1.1, .7, .7), uLow * edge * (.5 + .5 * sin(uTime * 6.)) * .6);
      col += (rand(uv * vec2(1920., 1080.) + fract(uTime * 37.)) - .5) * uGrain * (.02 + lum * .12);
      col *= 1. - uFade;
      gl_FragColor = vec4(max(col, 0.), 1.);
    }`,
};

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x020303);
    this.scene.fog = new T.FogExp2(0x030404, 0.05);
    this.camera = new T.PerspectiveCamera(72, innerWidth / innerHeight, 0.04, 90);
    this.viewScene = new T.Scene();
    this.viewCamera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.01, 5);
    this.viewScene.add(this.viewCamera);
    this.quality = 'high';
    this.buildComposer();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  buildComposer() {
    const q = this.quality;
    const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: q === 'high' ? 4 : 0 });
    this.composer?.dispose?.();
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const vp = new RenderPass(this.viewScene, this.viewCamera);
    vp.clear = false; vp.clearDepth = true;
    this.composer.addPass(vp);
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.55, 0.6, 0.85);
    this.bloom.enabled = q !== 'low';
    this.composer.addPass(this.bloom);
    this.fx = new ShaderPass(FXShader);
    this.composer.addPass(this.fx);
    this.composer.addPass(new OutputPass());
    this.resize();
  }

  setQuality(q) {
    this.quality = q;
    const r = this.renderer;
    r.shadowMap.enabled = q !== 'low';
    this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    this.buildComposer();
  }

  setBrightness(b) { this.renderer.toneMappingExposure = b; }

  resize() {
    const w = innerWidth, h = innerHeight;
    if (!w || !h) return; // hidden/minimised window: keep the last valid size
    const pr = this.quality === 'high' ? Math.min(devicePixelRatio, 1.5) : this.quality === 'medium' ? 1 : 0.8;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.camera.aspect = this.viewCamera.aspect = w / h;
    this.camera.updateProjectionMatrix(); this.viewCamera.updateProjectionMatrix();
    if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); }
  }

  render() { this.composer.render(); }
}
