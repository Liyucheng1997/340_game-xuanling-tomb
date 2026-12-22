// Chapter 4 · 流沙 — hollow-tile flip floor, corpse gas, five-elements quicksand room, boulder run.
const NOTE_ZHOU_3 = {
  id: 'zhou3', title: '周立的手札 · 其三',
  text: `九月十二。

前面的地砖是翻板，老陈一脚踩空，幸亏抓住了边。坑底全是铜刺。
他教我拿铲子敲着走：实心的砖声音脆，底下空的，声音发闷，像敲在鼓上。

再往下是尸气。绿的，贴着地面流。
老陈说闭住气往前冲，岩缝里有风的地方能换气。

我的腿越来越沉了。`,
};

export default {
  id: 'ch4',
  index: 3,
  title: '流沙',
  chapter: '第四章',
  subtitle: '墓道深处 · 五行机关',
  intro: '玄鸟钥匙打开的青铜门后面，是一条向下的墓道。\n空气越来越沉，砖缝里渗着细沙。\n脚下的每一块砖，都可能是空的。',
  par: 620,
  loadout: { shovel: 1, hoof: 1, flare: 2, rice: 2, bandage: 2, battery: 1 },
  ambience: 'tomb',
  pitCause: '脚下的翻板一空，坠入了铜刺坑',
  floors: {
    f: { h: 4, style: 'brick', pit: true },
    '|': { h: 4, style: 'brick' },
  },
  map: [
    '############################',
    '##S#########################',
    '##.#########################',
    '##n##########X...:##########',
    '#qQF#############.##########',
    '#FQF#############.##########',
    '#FQQ#############.##########',
    '#xFQ#############.##########',
    '#FQQ#############.##########',
    '#FQF#############.##########',
    '#QQF#############.##########',
    '#FQF#############.:#########',
    '##k##############.##########',
    '##h##############.##########',
    '##g##############.##########',
    '##g##############.##########',
    '##gv#############.##########',
    '##g##############.##########',
    '##g##############.##########',
    '##g##############.##########',
    '##d############,,,,,########',
    '#oooooJoo######,,W,,########',
    '#Utoooooo######T,,,,########',
    '#oopooooo######,,,,,########',
    '#ooooopooE.....c,,,,########',
    '#oooooooo######,,,,,########',
    '#VoopoooH######,,,,,########',
    '#oooYoooo######,,,,b########',
    '###############,,O,,########',
    '############################',
  ],
  legend: {
    S: { type: 'start', floor: '.', dir: 's' },
    n: [{ type: 'note', floor: ':', note: NOTE_ZHOU_3 }, { type: 'trigger', id: 'flip' }],
    Q: { type: 'slab', floor: '|' },
    q: [{ type: 'slab', floor: '|' }, { type: 'pickup', item: 'treasure', model: 'spear', treasure: { id: 'c4t1', name: '越式青铜矛', desc: '矛身铸着鸟篆铭文，是南方的样式。' } }],
    F: { type: 'flip', floor: 'f' },
    x: [{ type: 'flip', floor: 'f' }, { type: 'pitCorpse' }],
    k: [{ type: 'checkpoint', floor: ':', dir: 's' }],
    h: { type: 'trigger', id: 'gas', floor: 'g' },
    v: [{ type: 'vent', floor: ':', wall: 'e' }, { type: 'mural', kind: 'wuxing', wall: 'e', text: '五个圆圈连成一环：木、火、土、金、水，箭头首尾相接。题字：「五行相生，始于东木。」', oy: 0.3 }, { type: 'checkpoint', dir: 's' }],
    d: { type: 'door', id: 'sandIn', floor: ':', kind: 'stone', open: true, script: true },
    t: { type: 'trigger', id: 'sand', floor: 'o', rearm: true },
    J: { type: 'lever', id: 'metal', floor: 'o', label: '金', wall: 'n' },
    U: { type: 'lever', id: 'wood', floor: 'o', label: '木', wall: 'w' },
    V: { type: 'lever', id: 'water', floor: 'o', label: '水', wall: 'w' },
    H: { type: 'lever', id: 'fire', floor: 'o', label: '火', wall: 'e' },
    Y: { type: 'lever', id: 'earth', floor: 'o', label: '土', wall: 's' },
    p: { type: 'sandPipe', floor: 'o' },
    E: { type: 'door', id: 'sandOut', floor: ':', kind: 'stone', script: true, lockedMsg: '石门严丝合缝，门缝里在往外渗沙。' },
    c: { type: 'checkpoint', floor: ',', dir: 'e' },
    W: [{ type: 'altar', floor: ',' }, { type: 'pickup', item: 'wick', on: 'altar' }],
    T: { type: 'pickup', floor: ',', item: 'treasure', model: 'tigerweight', treasure: { id: 'c4t2', name: '鎏金铜虎镇', desc: '压席用的小铜虎，蜷着身子，鎏金还剩一半。' } },
    b: { type: 'pickup', floor: ',', item: 'treasure', model: 'bell', treasure: { id: 'c4t3', name: '青铜铎', desc: '铎舌还在，一晃就响——最好别晃。' } },
    O: { type: 'boulder', id: 'boulder', floor: ',', path: [[17, 28], [17, 20], [17, 4], [17, 3]] },
    X: { type: 'trigger', id: 'exit', floor: '.' },
  },
  extra: [
    { type: 'model', name: 'handbone', at: [[2, 14, { ox: -0.98, y: 1.2, rz: -1.4 }], [2, 15, { ox: 0.98, y: 1.5, rz: 1.35 }], [2, 17, { ox: -0.98, y: 0.8, rz: -1.2 }], [2, 18, { ox: 0.98, y: 1.1, rz: 1.5 }], [2, 19, { ox: -0.98, y: 1.6, rz: -1.5 }]] },
    { type: 'model', name: 'skeleton-sitting', at: [[2, 19, { oz: 0.1, ox: 0.62, yaw: Math.PI / 2 }]] },
    { type: 'figure', kind: 'soldier', dir: 's', at: [[15, 20, { oz: -0.3 }], [19, 20, { oz: -0.3 }]] },
    { type: 'figure', kind: 'attendant', at: [[15, 27, { dir: 'e', ox: -0.35 }], [19, 23, { dir: 'w', ox: 0.35 }], [19, 25, { dir: 'w', ox: 0.35 }]] },
    { type: 'model', name: 'skeleton-lying', at: [[17, 8, { ox: -0.55, yaw: 0.2 }], [18, 11, { yaw: 1.5 }]] },
  ],
  setup(L) {
    L.objective('穿过墓道');
    L.on('trigger:flip', () => {
      L.say('（这一片地砖……颜色一模一样。）', 4);
      L.hint('选中工兵铲，对准地砖按左键敲击——声音发闷的，底下是空的', 9);
    });
    L.on('trigger:gas', () => {
      L.say('（咳……这股味道——是尸气！）', 3);
      L.hint('按住 V 屏住呼吸穿过尸气。岩缝里有新鲜空气可以换气', 8);
    });
    // Five-element levers: pull in the generating order 木→火→土→金→水.
    const order = ['wood', 'fire', 'earth', 'metal', 'water'];
    L.flags.step = 0;
    L.on('trigger:sand', () => {
      if (L.flags.solved) return;
      L.get('sandIn').close();
      L.sand.start(0.022);
      L.shake(0.4);
      L.say('（身后的石门落下来了——头顶在往下漏沙！）', 4);
      L.objective('按五行相生的次序拉下五根机关');
      L.music('tension');
    });
    L.on('lever', (lever) => {
      if (L.flags.solved || !L.sand.active) { lever.reset(1.2); return; }
      if (order[L.flags.step] === lever.id) {
        L.flags.step++;
        L.sfx('chime', { volume: 0.4 });
        if (L.flags.step === order.length) {
          L.flags.solved = true;
          L.sand.drain();
          L.after(1.5, () => L.get('sandOut').open());
          L.say('（沙子停了……地面在往下陷——不，是沙在往下流！）', 5);
          L.objective('继续深入');
          L.music('explore');
        }
      } else {
        L.flags.step = 0;
        L.sand.surge(0.18);
        L.say('（不对！沙子更急了……）', 3);
        L.sfx('crack');
        for (const id of order) L.get(id).reset(0.6);
      }
    });
    L.onRespawn(() => {
      if (!L.flags.solved) {
        L.sand.reset();
        L.get('sandIn').open(true);
        L.flags.step = 0;
        for (const id of order) L.get(id).reset(0);
      }
      if (L.flags.wick && !L.flags.escaped) L.after(2.5, () => L.get('boulder').start());
    });
    L.on('pickup:wick', () => {
      L.flags.wick = true;
      L.setCheckpoint(L.get('boulder').spec.path[0], 'n', { c: 17, r: 21 });
      L.say('（灯芯一拿起来，脚底下就开始震——）', 3);
      L.after(0.8, () => { L.get('boulder').start(); L.objective('跑！'); L.music('chase'); });
      L.hint('Shift 疾跑！甬道中段有一个侧龛可以躲', 6);
    });
    L.on('boulder:done', () => { L.flags.escaped = true; L.music('explore'); });
    L.on('trigger:exit', () => L.complete(2.5));
  },
};
