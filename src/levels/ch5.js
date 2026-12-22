// Chapter 5 · 长明殿 — the corpse king, four everlasting lamps, and the collapse.
const NOTE_ZHOU_4 = {
  id: 'zhou4', title: '周立 · 绝笔',
  text: `不记得是几号了。

老陈进了主墓室，我在门口望风。四盏长明灯，每一盏都连着一根看不见的线，线的那头是石椁。
灯一晃，椁里就有东西翻个身。

老陈喊我：灭灯！灭了灯它就起不来！
可我的腿已经不听使唤了。尸毒走到了膝盖。

老陈，你走吧。回去以后，别让你家里人再来了。`,
};

const LETTER = {
  id: 'letter', title: '爷爷的信',
  text: `给后来的人：

如果你读到这封信，说明你比我有种，也说明我当年没做完的事，落到了你头上。

那年我只灭了一盏灯，就被它掀翻在地。韩三和小周都留在了下面，我一个人从北边的老洞爬了出去。
三十年，我每天晚上都梦见那四盏灯。

四灯不灭，其王不死。灯灭了，它就再也起不来了。
北墙后面有我当年挖的洞，顺着走，有绳子。

——陈，一九五八年冬，补记于洞口`,
};

export default {
  id: 'ch5',
  index: 4,
  title: '长明殿',
  chapter: '终章',
  subtitle: '主墓室',
  intro: '四盏长明灯燃了两千年。\n爷爷说，灯不灭，人不归。\n我终于明白，他说的不是我们。',
  par: 540,
  loadout: { shovel: 1, hoof: 2, flare: 3, rice: 2, bandage: 2, battery: 2 },
  ambience: 'hall',
  map: [
    '############################',
    '############################',
    '#############~~~~~~~~~~R####',
    '#############~##############',
    '#############~##############',
    '#############~##############',
    '#############~##############',
    '#############N##############',
    '#######n************########',
    '#######****I***I****########',
    '#######**A*******B**########',
    '#######*************########',
    '#######*I*********I*########',
    '#######*************########',
    '#######******Z******########',
    '#######*************########',
    '#######*I*********I*########',
    '#######*************########',
    '#######**C*******D**########',
    '#######****I***I****########',
    '#######******t****y*########',
    '#############E##############',
    '#############.##############',
    '#############.##############',
    '#############M##############',
    '#############U##############',
    '#############.##############',
    '#############k##############',
    '#############S##############',
    '############################',
  ],
  floors: { '*': { h: 9, style: 'stars' } },
  legend: {
    S: { type: 'start', floor: '.', dir: 'n' },
    k: { type: 'trigger', id: 'enter', floor: '.' },
    M: { type: 'mural', floor: '.', kind: 'lamp', wall: 'w', text: '四盏灯排成方阵，每一盏都牵出一道青色的线，汇向中央一个红色的人形。题字：「四灯不灭，其王不死。」' },
    U: [{ type: 'corpse', floor: '.', wall: 'e' }, { type: 'note', note: NOTE_ZHOU_4, ox: 0.2, oz: 0.4 }, { type: 'pickup', item: 'hoof', ox: -0.3, oz: -0.5 }],
    E: { type: 'door', id: 'entry', floor: ':', kind: 'bronze', open: true, script: true },
    t: [{ type: 'trigger', id: 'arena', floor: '*' }],
    n: { type: 'nest', id: 'n1', floor: '*', max: 6, radius: 30, dormant: true },
    y: { type: 'nest', id: 'n2', floor: '*', max: 6, radius: 30, dormant: true },
    I: { type: 'pillar', floor: '*', kind: 'stone', height: 9 },
    A: { type: 'lamp', id: 'lampA', floor: '*' },
    B: { type: 'lamp', id: 'lampB', floor: '*' },
    C: { type: 'lamp', id: 'lampC', floor: '*' },
    D: { type: 'lamp', id: 'lampD', floor: '*' },
    Z: [{ type: 'sarcophagus', id: 'tomb', floor: '*' }, { type: 'boss', id: 'king' }],
    N: { type: 'door', id: 'escape', floor: ':', kind: 'stone', script: true, lockedMsg: '北墙上有一道新鲜的裂缝，后面是空的。' },
    R: { type: 'ropeExit', floor: '^' },
  },
  extra: [
    { type: 'bronzetree', at: [[13, 10, { oz: -0.6 }]], yaw: 0.2 },
    { type: 'light', at: [[12, 11, { oz: -0.3 }]], y: 1.2, color: 0x5dffc4, intensity: 26, distance: 12 },
    { type: 'light', at: [[15, 10]], y: 6, color: 0x4fc0a0, intensity: 26, distance: 12 },
    { type: 'model', name: 'skullwall', yaw: Math.PI, oz: -0.92, at: [[8, 8], [9, 8], [10, 8], [11, 8], [15, 8], [16, 8], [17, 8], [18, 8]] },
    { type: 'figure', kind: 'soldier', at: [[7, 11, { dir: 'e', ox: -0.5 }], [7, 14, { dir: 'e', ox: -0.5 }], [7, 17, { dir: 'e', ox: -0.5 }], [19, 11, { dir: 'w', ox: 0.5 }], [19, 14, { dir: 'w', ox: 0.5 }], [19, 17, { dir: 'w', ox: 0.5 }]] },
    { type: 'figure', kind: 'attendant', dir: 'n', at: [[9, 20, { oz: 0.4 }], [11, 20, { oz: 0.4 }], [15, 20, { oz: 0.4 }], [17, 20, { oz: 0.4 }]] },
    { type: 'model', name: 'skeleton-crawl', at: [[13, 22, { yaw: Math.PI, ox: -0.4 }], [10, 15, { yaw: 2 }]] },
    { type: 'model', name: 'handbone', at: [[13, 26, { ox: -0.98, y: 1.3, rz: -1.4 }], [13, 23, { ox: 0.98, y: 0.9, rz: 1.4 }]] },
  ],
  setup(L) {
    L.objective('进入主墓室');
    L.on('trigger:enter', () => L.say('（前面……就是主墓室了。）', 3));
    L.on('note:zhou4', () => L.say('（小周……他们都没能出去。）', 4));
    L.on('trigger:arena', () => {
      if (L.flags.fight) return;
      L.flags.fight = true;
      L.get('entry').close();
      L.setCheckpoint({ c: 13, r: 20 }, 'n');
      L.get('king').awaken();
      L.music('boss');
      L.objective('熄灭四盏长明灯（0 / 4）');
      L.after(2, () => L.hint('靠近长明灯，按住 E 将它扑灭。尸王冲撞时引它撞上石柱', 9));
    });
    L.on('lamp:out', () => {
      const n = ['lampA', 'lampB', 'lampC', 'lampD'].filter((id) => !L.get(id).lit).length;
      L.objective(n < 4 ? `熄灭四盏长明灯（${n} / 4）` : '趁尸王倒下，用黑驴蹄子了结它！');
      L.get('king').weaken(n);
      if (n === 2) { L.get('n1').wake(); L.get('n2').wake(); L.say('（地缝里爬出来的是……尸蟞！）', 3); }
    });
    L.on('boss:dead', () => {
      L.music('none');
      L.say('（……结束了。）', 4);
      L.objective('查看石椁');
      L.get('tomb').enableSearch();
    });
    L.on('search:tomb', () => {
      L.read(LETTER);
      L.game.player.inv.counts.letter = 1;
      L.flags.collapse = true;
      L.after(0.4, () => {
        L.collapse.start(80);
        L.get('escape').open();
        L.setCheckpoint({ c: 13, r: 11 }, 'n');
        L.objective('墓室要塌了！从北墙的盗洞逃出去！');
        L.music('chase');
      });
    });
    L.onRespawn(() => {
      if (L.flags.fight && !L.flags.bossDead) L.after(1.5, () => L.get('king').awaken(true));
      if (L.flags.collapse) L.collapse.start(80);
    });
    L.on('rope', () => L.finishGame());
  },
};
