// Chapter 2 · 四兽镇墓 — statue puzzle, arrow corridor, beetle burial pit with a jump.
const NOTE_ZHOU_1 = {
  id: 'zhou1', title: '周立的手札 · 其一',
  text: `九月初十。韩三没跟上来。

前殿里蹲着四尊镇墓兽，鹿角、瞪眼，舌头吐到胸口，全朝着外头。
老陈摸着底座看了半天，说不对：镇墓兽该朝里守着墓主，朝外……是在防里面的东西出去。

中室的石门上有个虎形的凹槽。老陈说虎符八成在东边的殉葬坑里。
那边的甬道他不让我进，说墙上有眼。

我在西耳室的墙上看见一幅画，四只兽围着一个方块。我抄下来了：
「四兽朝宗，其门乃开。」`,
};

export default {
  id: 'ch2',
  index: 1,
  title: '四兽镇墓',
  chapter: '第二章',
  subtitle: '前殿 · 殉葬坑',
  intro: '墓门后面是前殿。四尊镇墓兽守着通往中室的石门。\n它们全都朝着外面——\n不是防人进来，是防里面的东西出去。',
  par: 540,
  loadout: { shovel: 1, flare: 1, bandage: 1, battery: 1, rice: 1 },
  ambience: 'tomb',
  pitCause: '跌进了殉葬坑，被坑底的铜刺贯穿',
  map: [
    '##############################',
    '#################,,,,,=,,,,N,#',
    '#################,n,,,=,,=,,,#',
    '#################A,,b,=,,,,,,#',
    '#################,,,,,=,b,,,Q#',
    '#################,,=,,=,,,,,,#',
    '##############X##,,,,,=,,,,k,#',
    '##############.############.##',
    '##############.############.##',
    '##############.############a##',
    '##############.############.##',
    '##############D############.##',
    '#########,l,,,,,,,l,#######.##',
    '#,,,s####,,I,,Z,,I,,#######a##',
    '#,U,,####,,,,,,,,,,,#######.##',
    '#,,,,####,,,,,,,,,,,#######.##',
    '#V,,,....,W,,,O,,,E,h......M##',
    '#,,,,####,,,,,,,,,,,##########',
    '#,,F,####,,,,,,,,,,,##########',
    '#G,j,####,,I,,Y,,I,,##########',
    '#########,L,,,,,,,LR##########',
    '##############.###############',
    '##############.###############',
    '##############.###############',
    '##############.###############',
    '##############S###############',
    '##############################',
  ],
  legend: {
    S: { type: 'start', floor: '.', dir: 'n' },
    X: { type: 'trigger', id: 'exit', floor: '.' },
    D: { type: 'door', id: 'zhongshi', floor: ':', kind: 'bronze', key: 'tiger', requires: 'beasts', lockedMsg: '青铜门上有个虎形的凹槽，四道细缝连向四尊镇墓兽的底座。', requiresMsg: '虎符嵌进去了，可门还是不动……四尊镇墓兽。' },
    Z: { type: 'statue', id: 'sN', floor: ',', facing: 0, target: 2 },
    Y: { type: 'statue', id: 'sS', floor: ',', facing: 2, target: 0 },
    W: { type: 'statue', id: 'sW', floor: ',', facing: 3, target: 1 },
    E: { type: 'statue', id: 'sE', floor: ',', facing: 1, target: 3 },
    O: { type: 'ding', floor: ',', scale: 1.3 },
    I: { type: 'pillar', floor: ',', kind: 'lacquer' },
    l: { type: 'wallLamp', floor: ',', wall: 'n', kind: 'fire' },
    L: { type: 'wallLamp', floor: ',', wall: 's', kind: 'fire' },
    R: { type: 'pickup', floor: ',', item: 'treasure', model: 'seal', treasure: { id: 'c2t1', name: '白玉螭钮印', desc: '印钮是一条盘着的螭龙，印面四个篆字已经磨平了。' } },
    s: { type: 'skeleton', floor: ',', pose: 'sitting', wall: 'n' },
    U: { type: 'note', floor: ',', note: NOTE_ZHOU_1 },
    V: { type: 'mural', floor: ',', kind: 'beasts', wall: 'w', text: '四只长着鹿角的怪兽，围着中间一块方形的门。题字：「四兽朝宗，其门乃开。」——它们的头，都朝向中央。' },
    F: { type: 'pickup', floor: ',', item: 'flare', n: 2 },
    G: { type: 'pickup', floor: ',', item: 'treasure', model: 'cup', treasure: { id: 'c2t2', name: '错金银耳杯', desc: '杯耳上嵌着金银丝，杯底一圈朱漆小字：「宜子孙」。' } },
    j: { type: 'jars', floor: ',' },
    h: [{ type: 'checkpoint', floor: '.', dir: 'e' }, { type: 'trigger', id: 'east' }],
    M: { type: 'mural', floor: '.', kind: 'crouch', wall: 'e', text: '壁画上，箭矢从墙里飞出，站着的人全倒下了。只有俯下身的人还活着。题字：「昂首者死，俯身者生。」' },
    a: { type: 'plate', floor: '.', emit: 'e', spread: 1 },
    k: [{ type: 'checkpoint', floor: ',', dir: 'w' }, { type: 'trigger', id: 'pit' }],
    A: [{ type: 'altar', floor: ',' }, { type: 'pickup', item: 'tiger', on: 'altar' }],
    N: { type: 'nest', id: 'nE', floor: ',', max: 6, radius: 8 },
    n: { type: 'nest', id: 'nW', floor: ',', max: 6, radius: 8 },
    b: { type: 'bones', floor: ',' },
    Q: { type: 'pickup', floor: ',', item: 'treasure', model: 'bell', treasure: { id: 'c2t3', name: '青铜甬钟', desc: '钟体布满乳钉，轻轻一敲，嗡鸣在殉葬坑里回荡了很久。' } },
  },
  extra: [
    { type: 'figure', kind: 'soldier', dir: 'e', at: [[9, 13, { ox: -0.4 }], [9, 14, { ox: -0.4 }], [9, 18, { ox: -0.4 }], [9, 19, { ox: -0.4 }]] },
    { type: 'figure', kind: 'soldier', dir: 'w', at: [[19, 13, { ox: 0.4 }], [19, 14, { ox: 0.4 }], [19, 18, { ox: 0.4 }], [19, 19, { ox: 0.4 }]] },
    { type: 'figure', kind: 'attendant', dir: 's', at: [[12, 12, { oz: -0.3 }], [16, 12, { oz: -0.3 }]], creep: true, solid: false },
    { type: 'figure', kind: 'attendant', dir: 'n', at: [[12, 20, { oz: 0.3 }], [16, 20, { oz: 0.3 }]] },
    { type: 'figure', kind: 'attendant', dir: 's', at: [[2, 13], [4, 19, { dir: 'n' }]] },
    { type: 'model', name: 'skullwall', yaw: Math.PI, oz: -0.92, at: [[18, 1], [19, 1], [20, 1], [21, 1], [23, 1], [24, 1], [25, 1], [26, 1]] },
    { type: 'model', name: 'horse', at: [[24, 5, { yaw: 0.4 }], [20, 5, { yaw: 2.2, oz: 0.3 }]] },
    { type: 'model', name: 'skeleton-crawl', at: [[21, 4, { yaw: -1.7 }], [26, 4, { yaw: 1.1 }]] },
    { type: 'model', name: 'skeleton-armor', at: [[18, 5, { yaw: 0.8 }], [27, 2, { yaw: 2.4 }]] },
    { type: 'model', name: 'handbone', at: [[22, 2, { y: -3.95 }], [22, 5, { y: -3.95, yaw: 1 }], [24, 2, { rz: 0.2 }]] },
  ],
  setup(L) {
    L.objective('查看前殿');
    L.after(1, () => L.say('（前殿比想象的还大。四个角落里……蹲着什么东西。）', 5));
    // The attendants by the north wall creep closer whenever your back is turned.
    L.after(28, () => { if (!L.flags.beasts) L.say('（那两尊侍女俑……刚才是站在那儿的吗？）', 5); });
    const statues = ['sN', 'sS', 'sW', 'sE'];
    L.on('door:locked:zhongshi', () => {
      if (L.game.player.has('tiger')) return;
      L.objective(L.flags.beasts ? '到东边的殉葬坑找回虎符' : '找到虎符，并让四尊镇墓兽朝向中央');
    });
    L.on('statue', () => {
      const ok = statues.every((id) => L.get(id).correct());
      if (ok && !L.flags.beasts) {
        L.flags.beasts = true;
        L.sfx('lever'); L.shake(0.3);
        L.say('（咔哒——石门深处传来机括咬合的声音。）', 4);
        for (const f of L.entities) if (f.type === 'figure') { f.yaw = 0; f.head.rotation.y = f.head.rotation.z = 0; f.still = true; } // every head snaps back to the front
        L.sfx('stone-turn', { volume: 1 });
        L.objective(L.game.player.has('tiger') ? '把虎符嵌进中室石门' : '到东边的殉葬坑找回虎符');
      }
    });
    L.on('trigger:east', () => L.say('（甬道墙上一排排小孔……老陈说「墙上有眼」，原来是这个意思。）', 5));
    L.on('trigger:pit', () => {
      L.say('（殉葬坑……坑底全是白骨。）', 4);
      L.hint('Shift 助跑，空格起跳，越过深坑', 7);
    });
    L.on('pickup:tiger', () => {
      L.say('（虎符一离开石台，坑底的骨堆就动了起来——）', 4);
      L.get('nE').burst(6); L.get('nW').burst(6);
      L.music('chase', 25);
      L.objective(L.flags.beasts ? '带着虎符回到中室石门' : '带着虎符回到前殿，转动四尊镇墓兽');
      L.hint('尸蟞怕火——选中冷烟火(3)按左键扔出去', 7);
    });
    L.on('door:open:zhongshi', () => { L.objective('进入中室'); L.music('explore'); });
    L.on('trigger:exit', () => { L.say('（门后吹来一阵冷风，带着一股说不出的香味。）', 4); L.complete(3); });
  },
};
