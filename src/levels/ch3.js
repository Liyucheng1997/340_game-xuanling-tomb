// Chapter 3 · 七星疑棺 — stealth past a patrolling corpse, the candle rule, seven coffins.
const NOTE_ZHOU_2 = {
  id: 'zhou2', title: '周立的手札 · 其二',
  text: `九月十一。中室是一座星宿殿，顶上画满了二十八宿。
七口棺材按北斗的样子摆着，老陈说这叫七星疑棺，只有一口是真的，其余的……都是给盗墓的人准备的。

老陈在东南角点了一支蜡烛。这是摸金的规矩：人点烛，鬼吹灯。
烛火要是灭了，就把东西放回去，磕三个头退出来，不能回头。

西边偏殿里有东西在走。脚步声很轻，一步一顿。
老陈说，粽子不认人，认的是活人的一口气。
屏住气，它就找不到你。`,
};

export default {
  id: 'ch3',
  index: 2,
  title: '七星疑棺',
  chapter: '第三章',
  subtitle: '中室 · 北斗之下',
  intro: '人点烛，鬼吹灯。\n摸金的规矩传了一千年：进了墓室，先在东南角点一支蜡烛。\n烛火若灭，便要把拿的东西放回去，磕头退出。',
  par: 600,
  loadout: { shovel: 1, hoof: 1, flare: 2, rice: 1, bandage: 2, battery: 1, candle: 1 },
  ambience: 'hall',
  map: [
    '################################',
    '#################X##############',
    '#################D##############',
    '##########***l*******l****######',
    '##########*I************I*######',
    '##########****************######',
    '##########**************7*######',
    '##,H,,####***2************######',
    '##,,,T####******3*********######',
    '##b,,B####*I************I*######',
    '###.######************6***######',
    '#,,,,,,,##**********5*****######',
    '#,z,,,,,##****************######',
    '#,,,,,,,##*******4********######',
    '#,,i,i,,##*I************I*######',
    '#,,,O,,,##*1**************######',
    '#,,i,i,,##****************######',
    '#,,,,,,,##*****Y***Y******######',
    '#,,,,,,,##**L*********L**C######',
    '#,,,,,w,#########:##############',
    '######.#######,,,,,,,###########',
    '######.#######m,,,,,n###########',
    '######........,,,,,,,###########',
    '##############,u,,,,,###########',
    '#################.##############',
    '#################.##############',
    '#################.##############',
    '#################k##############',
    '#################S##############',
    '################################',
  ],
  legend: {
    S: { type: 'start', floor: '.', dir: 'n' },
    k: { type: 'trigger', id: 'enter', floor: '.' },
    X: { type: 'trigger', id: 'exit', floor: '.' },
    D: { type: 'door', id: 'north', floor: ':', kind: 'bronze', key: 'birdkey', hold: 1.2, lockedMsg: '青铜门上有一个鸟形的锁孔。' },
    m: { type: 'mural', floor: ',', kind: 'dipper', wall: 'w', text: '北斗七星的星图。第四颗星「天权」没有填色，被朱砂圈了两道。旁边写着：「七星疑冢，天权晦暗，是为真身。」' },
    n: { type: 'mural', floor: ',', kind: 'candle', wall: 'e', text: '一个人在墓室的角落点起蜡烛，身后是一口开着的棺材。题字：「人点烛，鬼吹灯。」角落里注着四个小字：「东南一角」。' },
    u: [{ type: 'note', floor: ',', note: NOTE_ZHOU_2 }, { type: 'checkpoint', dir: 'n' }],
    l: { type: 'wallLamp', floor: '*', wall: 'n', kind: 'ghost' },
    L: { type: 'wallLamp', floor: '*', wall: 's', kind: 'ghost' },
    I: { type: 'pillar', floor: '*', kind: 'stone', height: 8 },
    i: { type: 'pillar', floor: ',', kind: 'lacquer' },
    C: { type: 'candleSpot', id: 'candle', floor: '*' },
    Y: { type: 'lampTree', floor: '*', kind: 'ghost', branches: 6 },
    1: { type: 'coffin', id: 'c1', floor: '*', star: '天枢', content: 'item', loot: { item: 'treasure', model: 'jademask', treasure: { id: 'c3t1', name: '玉覆面', desc: '以玉片缀成的面罩，缺了一只眼睛。' } } },
    2: { type: 'coffin', id: 'c2', floor: '*', star: '天璇', content: 'zombie' },
    3: { type: 'coffin', id: 'c3', floor: '*', star: '天玑', content: 'empty' },
    4: { type: 'coffin', id: 'c4', floor: '*', star: '天权', content: 'item', style: 'black', loot: { item: 'birdkey' }, extra: { item: 'treasure', model: 'mask', treasure: { id: 'c3t2', name: '金面具', desc: '薄如蝉翼的金箔面具，眉眼含笑。' } } },
    5: { type: 'coffin', id: 'c5', floor: '*', star: '玉衡', content: 'zombie' },
    6: { type: 'coffin', id: 'c6', floor: '*', star: '开阳', content: 'empty' },
    7: { type: 'coffin', id: 'c7', floor: '*', star: '摇光', content: 'zombie' },
    z: { type: 'zombie', id: 'patrol', floor: ',', state: 'patrol', patrol: [[2, 12], [6, 12], [6, 18], [2, 18]] },
    O: { type: 'coffinDecor', floor: ',' },
    w: [{ type: 'trigger', id: 'west', floor: ',' }, { type: 'checkpoint', dir: 'n' }],
    H: { type: 'pickup', floor: ',', item: 'hoof', n: 2 },
    T: { type: 'pickup', floor: ',', item: 'treasure', model: 'sword', treasure: { id: 'c3t3', name: '青铜剑', desc: '剑身满布菱形暗纹，两千年了，刃口仍能割破手指。' } },
    B: { type: 'pickup', floor: ',', item: 'battery' },
    b: { type: 'bones', floor: ',' },
  },
  extra: [
    { type: 'figure', kind: 'attendant', dir: 'e', at: [[1, 12, { ox: -0.45 }], [1, 15, { ox: -0.45 }], [1, 18, { ox: -0.45 }]] },
    { type: 'figure', kind: 'attendant', dir: 'w', at: [[7, 12, { ox: 0.45 }], [7, 15, { ox: 0.45 }], [7, 17, { ox: 0.45 }]] },
    { type: 'figure', kind: 'soldier', dir: 's', at: [[5, 7, { oz: -0.4 }]] },
    { type: 'figure', kind: 'attendant', dir: 's', at: [[15, 20], [19, 20]] },
    { type: 'model', name: 'skeleton-crawl', at: [[17, 4, { yaw: 0.2, oz: 0.4 }], [11, 11, { yaw: 2.1 }]] },
    { type: 'model', name: 'skeleton-armor', at: [[24, 13, { yaw: -0.7 }], [16, 7, { yaw: 1.9 }]] },
    { type: 'light', at: [[13, 9]], y: 5.5, color: 0x4f9f90, intensity: 16, distance: 15 },
    { type: 'light', at: [[21, 9]], y: 5.5, color: 0x4f9f90, intensity: 16, distance: 15 },
    { type: 'model', name: 'ding', at: [[17, 11]], scale: 1.25, solid: [0.75, 0.75] },
  ],
  setup(L) {
    L.objective('进入中室');
    L.on('trigger:enter', () => L.say('（空气变了……这里有股淡淡的檀香味。）', 4));
    L.on('note:zhou2', () => { L.objective('在墓室东南角点上蜡烛，找出真棺'); L.hint('东南 = 画面右下方向。按 J 查看罗盘与地图', 7); });
    L.on('trigger:west', () => {
      L.dread.on = false;
      L.hint('粽子认活人气：靠近时按住 V 屏息 · C 蹲下放轻脚步 · F 关灯避开视线', 9);
      L.say('（……有脚步声。一步，一顿。）', 4);
    });
    L.on('pickup:hoof', () => L.hint('贴近粽子，选中黑驴蹄子(2)按左键——塞进它嘴里', 7));
    L.on('candle:lit', () => { L.say('（烛火直直地立着。好，开棺。）', 4); L.flags.candle = true; });
    L.on('coffin:open', (coffin) => {
      if (!L.flags.candle && !L.flags.warned) {
        L.flags.warned = true; L.flags.ruleBroken = true;
        L.say('（糟了……忘了点蜡烛。）', 4);
      }
      if (coffin.spec.content === 'zombie') L.music('chase', 20);
    });
    L.on('pickup:birdkey', () => {
      L.after(1.2, () => {
        L.get('candle').blowOut();
        L.say('（蜡烛……灭了。火苗灭之前，是绿色的。）', 4);
        L.sfx('whisper'); L.game.lampFlicker(1.6);
      });
      L.after(3.2, () => {
        for (const id of ['c2', 'c5', 'c7']) L.get(id).burst();
        L.sfx('scream', { volume: 1 }); L.sfx('stinger');
        L.objective('带着玄鸟钥匙，从北边的青铜门逃出去！');
        L.music('chase');
      });
    });
    L.on('door:open:north', () => L.say('（快！）', 2));
    L.on('trigger:exit', () => L.complete(2.5));
  },
};
