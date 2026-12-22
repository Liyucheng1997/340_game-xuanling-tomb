import './style.css';
import { Game } from './game/game.js';
import { loadModels } from './world/models.js';

// Let the loading text paint before the procedural textures are generated.
setTimeout(async () => {
  const canvas = document.getElementById('scene');
  let game;
  try {
    const bar = document.getElementById('loadbar'), pct = document.getElementById('loadpct');
    await loadModels((k) => { if (bar) bar.style.transform = `scaleX(${k})`; if (pct) pct.textContent = Math.round(k * 100) + '%'; });
    game = new Game(canvas);
  } catch (err) {
    document.getElementById('ui').innerHTML = '<div id="loading">无法启动三维场景。请使用支持 WebGL 2 的桌面浏览器，并开启硬件加速。</div>';
    throw err;
  }
  game.start();
  // Development-only hooks for automated browser checks; stripped from production builds.
  if (import.meta.env.DEV) {
    window.__game = game;
    const YAW = { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 };
    window.__dev = {
      go(i) { game.startChapter(i); game.beginPlay(); game.ui.fade(0, 10); game.input.dragLook = true; },
      tp(c, r, dir = 'n', pitch = 0) { game.player.pos.set((c + 0.5) * 2, 0, (r + 0.5) * 2); game.player.yaw = typeof dir === 'number' ? dir : YAW[dir]; game.player.pitch = pitch; },
      god() { game.hurt = () => {}; },
      // Advance the simulation without requestAnimationFrame (works while the tab is hidden).
      step(seconds = 1, hold = []) {
        for (const k of hold) game.input.keys.add(k);
        for (let t = 0; t < seconds; t += 1 / 60) game.tick(1 / 60, false);
        for (const k of hold) game.input.keys.delete(k);
        game.tick(1 / 60, true);
        return { state: game.state, pos: game.player.pos.toArray().map((v) => +v.toFixed(2)), hp: +game.player.vitals.health.toFixed(1), prompt: document.querySelector('#prompt .label')?.textContent, obj: game.objective };
      },
      press(code) { game.input.pressed.add(code); game.input.keys.add(code); game.tick(1 / 60, false); game.input.keys.delete(code); },
      click() { game.input.clicked.add(0); game.tick(1 / 60, false); },
    };
    window.__ready = true;
    const q = new URLSearchParams(location.search);
    if (q.has('ch')) window.__dev.go(Number(q.get('ch')));
  }
}, 60);
