import { icon } from './icons.js';
import { ITEMS, SLOT_ITEMS, count, formatTime } from '../game/rules.js';
import { CELL } from '../game/grid.js';

// All DOM: HUD, menus, journal, reader, chapter cards and result screens.
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DIRS8 = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

const TIPS = [
  '粽子认的是活人气。离它三步之内，按住 V 屏住呼吸。',
  '关掉矿灯（F），粽子在黑暗里看不远——但你也一样。',
  '冷烟火扔进尸蟞巢穴附近，能把巢烧掉。',
  '地砖发出咔哒声后，铜刺马上就会升起来。',
  '蹲着走（C）脚步声最轻，弩箭也射不中你。',
  '中了尸毒要尽快敷糯米，毒不会自己很快消退。',
  '尸王冲锋时，引它撞上石柱。',
  '按 J 打开手札，能看到走过的路。',
];

export class UI {
  constructor(game) {
    this.game = game;
    this.root = $('#ui');
    this.root.innerHTML = this.template();
    this.el = {
      hud: $('#hud'), prompt: $('#prompt'), promptText: $('#prompt .label'), ring: $('#prompt .ring circle'), promptKey: $('#prompt kbd'),
      objective: $('#objective'), objText: $('#objective .text'), compass: $('#compass-strip'),
      health: $('#v-health i'), stamina: $('#v-stamina'), staminaBar: $('#v-stamina i'), breath: $('#v-breath'), breathBar: $('#v-breath i'),
      status: $('#status'), lampBar: $('#lamp i'), lampCount: $('#lamp .n'), lamp: $('#lamp'),
      hotbar: $('#hotbar'), subtitle: $('#subtitle'), hint: $('#hint'), toasts: $('#toasts'), timer: $('#timer'),
      crosshair: $('#crosshair'), fade: $('#fade'), lockTip: $('#locktip'),
    };
    this.subT = 0; this.hintT = 0; this.objT = 0;
    this.lastHotbar = '';
    this.bind();
  }

  template() {
    const slots = SLOT_ITEMS.map((id, i) => `<div class="slot" data-id="${id}"><kbd>${i + 1}</kbd>${icon(id)}<span class="n"></span><small>${ITEMS[id].name}</small></div>`).join('');
    return `
    <div id="fade"></div>
    <div id="hud" class="hidden">
      <div id="crosshair"><i></i></div>
      <div id="prompt" class="hidden"><svg class="ring" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/></svg><kbd>E</kbd><span class="label"></span></div>
      <div id="objective"><small>此行所寻</small><div class="text"></div></div>
      <div id="compass"><div id="compass-strip"></div><i class="mark"></i></div>
      <div id="vitals">
        <div class="vital" id="v-health"><label>气血</label><div class="bar"><i></i></div></div>
        <div class="vital fade" id="v-stamina"><label>体力</label><div class="bar"><i></i></div></div>
        <div class="vital fade" id="v-breath"><label>屏息</label><div class="bar"><i></i></div></div>
        <div id="status"></div>
      </div>
      <div id="lamp">${icon('lamp')}<div class="bar"><i></i></div><span>${icon('battery', 'small')}<b class="n">0</b></span><kbd>F</kbd><kbd>R</kbd></div>
      <div id="hotbar">${slots}</div>
      <div id="subtitle"></div>
      <div id="hint"></div>
      <div id="toasts"></div>
      <div id="timer" class="hidden"></div>
    </div>
    <div id="locktip" class="hidden">点击画面，继续控制视角</div>

    <section class="screen" id="s-menu">
      <div class="menu-side">
        <div class="seal">玄</div>
        <h1 class="title">玄陵</h1>
        <div class="title-sub">长 明 之 下</div>
        <p class="tagline">灯不灭，人不归。</p>
        <nav class="menu-buttons">
          <button data-act="continue" class="primary">继续探险</button>
          <button data-act="new">新的探险</button>
          <button data-act="chapters">章节选择</button>
          <button data-act="settings">设置</button>
          <button data-act="help">操作说明</button>
        </nav>
        <div class="menu-foot">原创古墓探险 · 第一人称 · 建议佩戴耳机，在暗处游玩</div>
        <div class="mobile-warn">本作需要键盘与鼠标，请使用电脑游玩</div>
      </div>
    </section>

    <section class="screen paper-screen" id="s-chapters"><div class="panel wide">
      <div class="eyebrow">CHAPTERS · 章节</div><h2>章节选择</h2>
      <div class="chapter-list"></div>
      <div class="actions"><button data-act="back">返回</button></div>
    </div></section>

    <section class="screen paper-screen" id="s-settings"><div class="panel">
      <div class="eyebrow">SETTINGS · 设置</div><h2>设置</h2>
      <div class="settings-grid">
        <label>鼠标灵敏度<input type="range" min="0.3" max="3" step="0.05" data-set="sensitivity"><output></output></label>
        <label>视野<input type="range" min="60" max="95" step="1" data-set="fov"><output></output></label>
        <label>画面亮度<input type="range" min="0.6" max="1.8" step="0.05" data-set="brightness"><output></output></label>
        <label>主音量<input type="range" min="0" max="1" step="0.05" data-set="master"><output></output></label>
        <label>音乐<input type="range" min="0" max="1" step="0.05" data-set="music"><output></output></label>
        <label>音效<input type="range" min="0" max="1" step="0.05" data-set="sfx"><output></output></label>
        <label>画面质量<select data-set="quality"><option value="high">精细（阴影 + 泛光 + 抗锯齿）</option><option value="medium">均衡</option><option value="low">流畅（关闭阴影与泛光）</option></select></label>
        <label class="check"><input type="checkbox" data-set="headBob">镜头随步伐晃动</label>
        <label class="check"><input type="checkbox" data-set="invertY">反转鼠标 Y 轴</label>
      </div>
      <div class="brightness-test"><span>几乎看不见</span><span>隐约可见</span><span>清晰可见</span></div>
      <p class="small">调整亮度，直到中间的字「隐约可见」。</p>
      <div class="actions"><button data-act="back" class="primary">完成</button></div>
    </div></section>

    <section class="screen paper-screen" id="s-help"><div class="panel">
      <div class="eyebrow">CONTROLS · 操作</div><h2>操作说明</h2>
      <div class="help-grid">
        <div><kbd>W A S D</kbd>移动</div><div><kbd>鼠标</kbd>环视</div>
        <div><kbd>Shift</kbd>疾跑</div><div><kbd>空格</kbd>跳跃</div>
        <div><kbd>C</kbd>蹲下（按住）</div><div><kbd>V</kbd>屏住呼吸（按住）</div>
        <div><kbd>E</kbd>互动 / 长按撬开</div><div><kbd>左键</kbd>使用手中物品</div>
        <div><kbd>1–5</kbd>/ 滚轮 切换物品</div><div><kbd>F</kbd>开关矿灯</div>
        <div><kbd>R</kbd>更换电池</div><div><kbd>J</kbd>/<kbd>Tab</kbd>手札与地图</div>
        <div><kbd>Esc</kbd>暂停</div><div></div>
      </div>
      <p class="small">工兵铲：挥砍尸蟞，击退粽子，对准地砖敲击可以听出底下是否空心。<br>黑驴蹄子：贴近粽子使用，一击制服。冷烟火：投掷照明，驱散尸蟞。<br>糯米：拔除尸毒。药包：恢复气血。</p>
      <div class="actions"><button data-act="back" class="primary">明白了</button></div>
    </div></section>

    <section class="screen paper-screen" id="s-pause"><div class="panel narrow">
      <div class="eyebrow">PAUSED · 暂歇</div><h2>长明灯还亮着</h2>
      <div class="pause-obj"></div>
      <nav class="menu-buttons vertical">
        <button data-act="resume" class="primary">继续</button>
        <button data-act="journal">手札与地图</button>
        <button data-act="settings">设置</button>
        <button data-act="help">操作说明</button>
        <button data-act="restart">重新开始本章</button>
        <button data-act="quit">返回主菜单</button>
      </nav>
    </div></section>

    <section class="screen paper-screen" id="s-journal"><div class="panel journal">
      <div class="journal-tabs">
        <button data-tab="map" class="on">舆图</button><button data-tab="notes">手札</button><button data-tab="clues">线索</button><button data-tab="loot">明器</button><button data-tab="items">行囊</button>
      </div>
      <div class="journal-body"></div>
      <div class="actions"><button data-act="close" class="primary">合上手札 <kbd>J</kbd></button></div>
    </div></section>

    <section class="screen" id="s-reader"><div class="letter">
      <h3></h3><div class="letter-body"></div>
      <div class="actions"><button data-act="close" class="primary">收起 <kbd>E</kbd></button></div>
    </div></section>

    <section class="screen" id="s-card"><div class="card">
      <div class="card-chapter"></div><h1 class="card-title"></h1><div class="card-sub"></div>
      <div class="card-intro"></div>
      <button class="card-go" data-act="go">点击画面，执灯入墓</button>
    </div></section>

    <section class="screen" id="s-death"><div class="death">
      <div class="death-title">灯 灭</div>
      <p class="death-cause"></p>
      <p class="death-tip"></p>
      <nav class="menu-buttons"><button data-act="retry" class="primary">从存档点再来</button><button data-act="quit">返回主菜单</button></nav>
    </div></section>

    <section class="screen paper-screen" id="s-complete"><div class="panel">
      <div class="eyebrow complete-eyebrow"></div><h2 class="complete-title"></h2>
      <div class="stamp"></div>
      <div class="stats"></div>
      <div class="actions"><button data-act="menu">返回主菜单</button><button data-act="next" class="primary">继续前行 →</button></div>
    </div></section>

    <section class="screen" id="s-ending"><div class="ending">
      <div class="ending-text"></div>
      <div class="ending-stats"></div>
      <div class="credits">玄陵 · 长明之下<br>原创古墓探险 · Three.js 程序化建模与 Web Audio 合成音效<br>题材取自中国民间摸金传说，人物与故事均为原创</div>
      <nav class="menu-buttons"><button data-act="menu" class="primary">回到地面</button></nav>
    </div></section>

    <div id="loading"><div class="spinner"></div><span>正在点亮长明灯……</span></div>`;
  }

  bind() {
    const g = this.game;
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      g.audio.play('ui');
      g.onUI(b.dataset.act, b);
    });
    for (const inp of this.root.querySelectorAll('[data-set]')) {
      inp.addEventListener('input', () => {
        const key = inp.dataset.set, v = inp.type === 'checkbox' ? inp.checked : inp.tagName === 'SELECT' ? inp.value : Number(inp.value);
        g.changeSetting(key, v);
        this.syncSettings(g.settings);
      });
    }
    $('#s-journal .journal-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (b) { g.audio.play('ui'); this.journalTab(b.dataset.tab); }
    });
    $('#s-card').addEventListener('click', () => { if (this.cardReady) g.onUI('go'); });
    this.el.lockTip.addEventListener('click', () => g.relock());
  }

  // ---------------------------------------------------------------- screens
  show(name) {
    for (const s of this.root.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 's-' + name);
    this.current = name;
  }
  hideScreens() { this.show(null); }
  hud(on) { this.el.hud.classList.toggle('hidden', !on); }
  loading(on) { $('#loading').classList.toggle('hidden', !on); }
  fade(v, ms = 600) { this.el.fade.style.transition = `opacity ${ms}ms`; this.el.fade.style.opacity = v; }
  lockTip(on) { this.el.lockTip.classList.toggle('hidden', !on); }

  menu(save) {
    $('[data-act="continue"]', this.root).style.display = save.started ? '' : 'none';
    $('[data-act="new"]', this.root).classList.toggle('primary', !save.started);
    this.show('menu');
  }

  chapters(save, chapters) {
    const list = $('#s-chapters .chapter-list');
    list.innerHTML = chapters.map((c, i) => {
      const locked = i > save.unlocked, best = save.best[c.id];
      return `<button class="chapter ${locked ? 'locked' : ''}" data-act="${locked ? '' : 'chapter'}" data-index="${i}" ${locked ? 'disabled' : ''}>
        <span class="ch-no">${c.chapter}</span><span class="ch-title">${locked ? '？？？' : c.title}</span>
        <span class="ch-sub">${locked ? '尚未抵达' : c.subtitle}</span>
        ${best ? `<span class="ch-best"><b>${best.grade}</b>${formatTime(best.time)} · 明器 ${best.treasures}/${best.total}</span>` : ''}
      </button>`;
    }).join('');
    this.show('chapters');
  }

  syncSettings(s) {
    for (const inp of this.root.querySelectorAll('[data-set]')) {
      const v = s[inp.dataset.set];
      if (inp.type === 'checkbox') inp.checked = !!v; else inp.value = v;
      const out = inp.parentElement.querySelector('output');
      if (out) out.textContent = inp.dataset.set === 'fov' ? `${v}°` : ['master', 'music', 'sfx'].includes(inp.dataset.set) ? `${Math.round(v * 100)}%` : Number(v).toFixed(2);
    }
  }

  pause(objective) { $('#s-pause .pause-obj').textContent = objective ? `此行所寻：${objective}` : ''; this.show('pause'); }

  card(def) {
    const s = $('#s-card');
    $('.card-chapter', s).textContent = def.chapter;
    $('.card-title', s).textContent = def.title;
    $('.card-sub', s).textContent = def.subtitle;
    const intro = $('.card-intro', s);
    intro.innerHTML = def.intro.split('\n').map((l, i) => `<p style="animation-delay:${1.2 + i * 1.3}s">${esc(l)}</p>`).join('');
    const go = $('.card-go', s);
    go.style.animationDelay = `${1.4 + def.intro.split('\n').length * 1.3}s`;
    this.cardReady = false;
    clearTimeout(this.cardTimer);
    this.cardTimer = setTimeout(() => { this.cardReady = true; }, 900);
    s.classList.remove('play'); void s.offsetWidth; s.classList.add('play');
    this.show('card');
  }

  death(cause) {
    $('#s-death .death-cause').textContent = cause || '你倒在了黑暗里。';
    $('#s-death .death-tip').textContent = '提示：' + TIPS[Math.floor(Math.random() * TIPS.length)];
    this.show('death');
  }

  complete(def, st) {
    const s = $('#s-complete');
    $('.complete-eyebrow', s).textContent = `${def.chapter} · 已完成`;
    $('.complete-title', s).textContent = def.title;
    $('.stamp', s).textContent = st.grade.label;
    $('.stats', s).innerHTML = `
      <div><span>用时</span><b>${formatTime(st.time)}</b></div>
      <div><span>明器</span><b>${st.treasures} / ${st.total}</b></div>
      <div><span>殒命</span><b>${st.deaths} 次</b></div>
      ${st.ruleBroken !== undefined ? `<div><span>摸金规矩</span><b>${st.ruleBroken ? '未守' : '守住了'}</b></div>` : ''}
      <div><span>评定</span><b>${st.grade.score} 分</b></div>`;
    $('[data-act="next"]', s).textContent = st.last ? '走向终点 →' : '继续前行 →';
    this.show('complete');
  }

  ending(totals) {
    const s = $('#s-ending');
    $('.ending-text', s).innerHTML = [
      '绳子的尽头，是一片灰白色的天。',
      '我爬出洞口的时候，身后的山体轰然塌陷，把玄陵重新埋回了地底。',
      '口袋里的摸金符还带着体温。',
      '爷爷，灯灭了。',
      '人回来了。',
    ].map((l, i) => `<p style="animation-delay:${0.8 + i * 1.8}s">${l}</p>`).join('');
    $('.ending-stats', s).innerHTML = `总用时 ${formatTime(totals.time)} · 明器 ${totals.treasures} / ${totals.total} · 殒命 ${totals.deaths} 次`;
    s.classList.remove('play'); void s.offsetWidth; s.classList.add('play');
    this.show('ending');
  }

  // ---------------------------------------------------------------- journal & reader
  journal(tab = this.jtab || 'map') { this.show('journal'); this.journalTab(tab); }
  journalTab(tab) {
    this.jtab = tab;
    for (const b of this.root.querySelectorAll('.journal-tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
    const body = $('#s-journal .journal-body'), g = this.game, inv = g.player.inv;
    if (tab === 'map') {
      body.innerHTML = `<div class="map-wrap"><canvas id="journal-map" width="620" height="520"></canvas><div class="map-side"><div class="eyebrow">${g.def?.chapter || ''} · ${g.def?.title || ''}</div><h3>此行所寻</h3><p>${esc(g.objective || '—')}</p><div class="legend"><span class="me">▲</span> 你的位置　<span class="door">▮</span> 门<br>只会画出你亲眼看过的地方。</div></div></div>`;
      this.drawMap($('#journal-map'));
    } else if (tab === 'notes') {
      const notes = g.notes;
      body.innerHTML = notes.length ? `<div class="note-list">${notes.map((n, i) => `<button class="note-item" data-act="readnote" data-index="${i}"><b>${esc(n.title)}</b><span>${esc(n.text.split('\n').find((l) => l.trim()) || '')}</span></button>`).join('')}</div>` : '<p class="empty">还没有找到任何手札。</p>';
    } else if (tab === 'clues') {
      body.innerHTML = g.clues.length ? `<ul class="clues">${g.clues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '<p class="empty">端详壁画（E）后，线索会记在这里。</p>';
    } else if (tab === 'loot') {
      const found = g.treasureLog;
      body.innerHTML = `<p class="small">本章已寻得 ${g.chapterTreasures()} / ${g.treasureTotal()} 件明器 · 累计 ${found.length} 件</p>` + (found.length ? `<div class="loot-grid">${found.map((t) => `<div class="loot"><b>${esc(t.name)}</b><span>${esc(t.desc)}</span></div>`).join('')}</div>` : '<p class="empty">尚无收获。</p>');
    } else if (tab === 'items') {
      const rows = Object.entries(ITEMS).filter(([id]) => count(inv, id) > 0).map(([id, it]) => `<div class="loot"><b>${it.name}${it.quest ? '' : ' ×' + count(inv, id)}</b><span>${it.desc}</span></div>`);
      body.innerHTML = rows.length ? `<div class="loot-grid">${rows.join('')}</div>` : '<p class="empty">行囊空空。</p>';
    }
  }

  drawMap(canvas) {
    const g = this.game, L = g.level;
    if (!canvas || !L) return;
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, grid = L.grid;
    const s = Math.min((W - 40) / grid.w, (H - 40) / grid.h), ox = (W - grid.w * s) / 2, oy = (H - grid.h * s) / 2;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#d9ccad'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { ctx.fillStyle = `rgba(90,70,40,${Math.random() * 0.05})`; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    const seen = g.explored;
    ctx.fillStyle = 'rgba(60,45,30,.85)';
    for (const cell of grid.cells) {
      if (!cell.floor || !seen.has(cell.c + ',' + cell.r)) continue;
      const x = ox + cell.c * s, y = oy + cell.r * s;
      ctx.fillStyle = cell.floor.pit ? 'rgba(40,25,15,.9)' : cell.floor.gas ? 'rgba(80,110,70,.5)' : cell.floor.style === 'earth' ? 'rgba(140,105,70,.45)' : 'rgba(120,95,60,.28)';
      ctx.fillRect(x, y, s + 0.5, s + 0.5);
    }
    ctx.strokeStyle = 'rgba(40,28,18,.9)'; ctx.lineWidth = Math.max(1.5, s / 10); ctx.lineCap = 'round';
    ctx.beginPath();
    for (const cell of grid.cells) {
      if (!cell.floor || !seen.has(cell.c + ',' + cell.r)) continue;
      const x = ox + cell.c * s, y = oy + cell.r * s, wall = (dc, dr) => { const n = grid.cells[(cell.r + dr) * grid.w + cell.c + dc]; return !n?.floor || cell.c + dc < 0 || cell.c + dc >= grid.w; };
      if (wall(0, -1)) { ctx.moveTo(x, y); ctx.lineTo(x + s, y); }
      if (wall(0, 1)) { ctx.moveTo(x, y + s); ctx.lineTo(x + s, y + s); }
      if (wall(-1, 0)) { ctx.moveTo(x, y); ctx.lineTo(x, y + s); }
      if (wall(1, 0)) { ctx.moveTo(x + s, y); ctx.lineTo(x + s, y + s); }
    }
    ctx.stroke();
    for (const e of L.entities) {
      if (e.type !== 'door' || !seen.has(e.spec.c + ',' + e.spec.r)) continue;
      ctx.fillStyle = e.isOpen ? 'rgba(60,45,30,.35)' : '#7a2a1c';
      const x = ox + e.spec.c * s, y = oy + e.spec.r * s;
      if (e.alongX) ctx.fillRect(x + 2, y + s / 2 - s / 8, s - 4, s / 4); else ctx.fillRect(x + s / 2 - s / 8, y + 2, s / 4, s - 4);
    }
    const p = g.player.pos, px = ox + (p.x / CELL) * s, py = oy + (p.z / CELL) * s;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-g.player.yaw);
    ctx.fillStyle = '#a3261a'; ctx.beginPath(); ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.35, s * 0.4); ctx.lineTo(0, s * 0.2); ctx.lineTo(-s * 0.35, s * 0.4); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(60,40,25,.8)'; ctx.font = '22px KaiTi, STKaiti, serif'; ctx.textAlign = 'center';
    ctx.fillText('北', W - 30, 34); ctx.beginPath(); ctx.moveTo(W - 30, 40); ctx.lineTo(W - 30, 70); ctx.stroke();
  }

  reader(note) {
    const s = $('#s-reader');
    $('h3', s).textContent = note.title;
    $('.letter-body', s).innerHTML = note.text.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<br>')).join('');
    this.show('reader');
  }

  // ---------------------------------------------------------------- HUD
  setObjective(text) {
    this.el.objText.textContent = text;
    this.el.objective.classList.remove('flash'); void this.el.objective.offsetWidth; this.el.objective.classList.add('flash');
    this.objT = 8;
  }
  subtitle(text, dur = 4) { this.el.subtitle.textContent = text; this.el.subtitle.classList.add('on'); this.subT = dur; }
  hint(text, dur = 6) { this.el.hint.innerHTML = esc(text).replace(/(?<![A-Za-z])(WASD|Shift|Tab|Esc|空格|左键|[A-Z]|[1-5])(?![A-Za-z])/g, '<kbd>$1</kbd>'); this.el.hint.classList.add('on'); this.hintT = dur; }
  toast(text, kind = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + kind; t.innerHTML = text;
    this.el.toasts.prepend(t);
    setTimeout(() => t.classList.add('out'), 3800);
    setTimeout(() => t.remove(), 4600);
    while (this.el.toasts.children.length > 4) this.el.toasts.lastChild.remove();
  }
  timer(sec) {
    if (sec === null || sec === undefined) { this.el.timer.classList.add('hidden'); return; }
    this.el.timer.classList.remove('hidden');
    this.el.timer.textContent = `坍塌 ${formatTime(sec)}`;
    this.el.timer.classList.toggle('urgent', sec < 20);
  }
  prompt(info, progress = 0) {
    if (!info) { this.el.prompt.classList.add('hidden'); this.el.crosshair.classList.remove('active'); return; }
    this.el.prompt.classList.remove('hidden');
    this.el.crosshair.classList.add('active');
    if (this.el.promptText.textContent !== info.label) this.el.promptText.textContent = info.label;
    this.el.prompt.classList.toggle('holding', !!info.hold);
    this.el.ring.style.strokeDashoffset = String(107 * (1 - progress));
  }

  update(dt, player) {
    const v = player.vitals;
    this.el.health.style.width = v.health + '%';
    this.el.health.parentElement.parentElement.classList.toggle('low', v.health < 30);
    this.el.staminaBar.style.width = v.stamina + '%';
    this.el.stamina.classList.toggle('show', v.stamina < 99);
    this.el.breathBar.style.width = v.breath + '%';
    this.el.breath.classList.toggle('show', v.breath < 99 || player.holdingBreath);
    const st = [];
    if (v.poison > 1) st.push(`<span class="poison">尸毒 ${Math.ceil(v.poison)}</span>`);
    if (player.holdingBreath) st.push('<span class="hold">屏息中</span>');
    if (player.crouching) st.push('<span>蹲伏</span>');
    const html = st.join('');
    if (html !== this.lastStatus) { this.el.status.innerHTML = html; this.lastStatus = html; }
    this.el.lampBar.style.width = v.battery + '%';
    this.el.lamp.classList.toggle('off', !player.lampOn);
    this.el.lamp.classList.toggle('low', v.battery < 20);
    this.el.lampCount.textContent = count(player.inv, 'battery');
    const hb = SLOT_ITEMS.map((id) => count(player.inv, id)).join(',') + player.selected;
    if (hb !== this.lastHotbar) {
      this.lastHotbar = hb;
      for (const slot of this.el.hotbar.children) {
        const id = slot.dataset.id, n = count(player.inv, id);
        slot.classList.toggle('empty', n === 0);
        slot.classList.toggle('sel', player.selected === id);
        slot.querySelector('.n').textContent = n > 1 || (id !== 'shovel' && n) ? n : '';
      }
    }
    // Compass strip: 8 directions, 90° visible.
    const yawDeg = ((-player.yaw * 180) / Math.PI + 360) % 360;
    if (!this.compassBuilt) {
      this.el.compass.innerHTML = [0, 1, 2].map(() => DIRS8.map((d, i) => `<span class="${i % 2 ? 'minor' : ''} ${d === '东南' ? 'se' : ''}">${d}</span>`).join('')).join('');
      this.compassBuilt = true;
    }
    const px = 60; // px per 45°
    this.el.compass.style.transform = `translateX(${-(yawDeg / 45) * px - 8 * px + 150 - px / 2}px)`;

    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.el.subtitle.classList.remove('on'); }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.el.hint.classList.remove('on'); }
    if (this.objT > 0) { this.objT -= dt; this.el.objective.classList.toggle('dim', this.objT <= 0); }
  }
  peekObjective() { this.objT = 5; this.el.objective.classList.remove('dim'); }
}
