// Chapter 1 · 盗洞 — tutorial: tunnel, crawlspace, spike passage, side chamber, the 自来石 door.
const NOTE_HAN_1 = {
  id: 'han1', title: '韩三的手札 · 其一',
  text: `一九五八年，九月初九。

老陈打头，我和小周跟在后面。墓道砖是汉砖，可这墓的规制，比汉还老。

小周说他听见前头有人咳嗽，我骂他胆小。可刚才我一回头——

墓门前站着一个人，背对着我们，一动不动。
我喊，他不应。我再照过去，那里只有一堵墙。

工兵铲我留在这儿了。腿走不动了，老陈，你们先走。`,
};

export default {
  id: 'ch1',
  index: 0,
  title: '盗洞',
  chapter: '第一章',
  subtitle: '秦岭 · 一九八八年 · 秋',
  intro: '爷爷临终前，把半本手札和一枚摸金符塞进我手里。\n手札最后一页只写了八个字：长明不熄，守陵不眠。\n三十年前，他和两个同伴从这里下去，只有他一个人回来。',
  par: 360,
  loadout: { battery: 1, bandage: 1 },
  ambience: 'tunnel',
  map: [
    '##########################',
    '####,,,,,,,,,#############',
    '####,,L,X,L,,#############',
    '####,j,,,,,j,#############',
    '########D#################',
    '########:#################',
    '#,j,,###.#################',
    '#,K,b###.#################',
    '#,,,,e..:#################',
    '#b,,,###z#################',
    '#N,jT###P#################',
    '########p#################',
    '########q#################',
    '########H#################',
    '########.#################',
    '########.#################',
    '########:k~~~#############',
    '########C###~#############',
    '########.###~#############',
    '########.###~---c~~#######',
    '########.#########~#######',
    '########M#########~B######',
    '########.#########~#######',
    '########Y#########~#######',
    '########R#########~#######',
    '##################S#######',
    '##########################',
  ],
  legend: {
    S: { type: 'start', floor: '^', dir: 'n' },
    X: [{ type: 'trigger', id: 'hall', floor: ',' }],
    L: { type: 'lampTree', floor: ',', kind: 'ghost', branches: 6 },
    D: { type: 'door', id: 'tomb', floor: ':', kind: 'stone', key: 'nailkey', zilaishi: true, lockedMsg: '石门纹丝不动——门后顶着自来石。' },
    K: [{ type: 'altar', floor: ',' }, { type: 'pickup', item: 'nailkey', on: 'altar' }],
    N: { type: 'nest', id: 'n1', floor: ',', max: 5, radius: 7 },
    T: { type: 'pickup', floor: ',', item: 'treasure', model: 'mirror', treasure: { id: 'c1t1', name: '青铜蟠螭镜', desc: '镜背铸着缠绕的螭龙，镜面仍能照出人影。' } },
    j: { type: 'jars', floor: ',' },
    b: { type: 'bones', floor: ',' },
    e: { type: 'trigger', id: 'side', floor: '.' },
    z: { type: 'checkpoint', floor: '.', dir: 'n' },
    P: { type: 'spikes', floor: '.', period: 3.2, offset: 0 },
    p: { type: 'spikes', floor: '.', period: 3.2, offset: 1.1 },
    q: { type: 'spikes', floor: '.', period: 3.2, offset: 2.2 },
    H: { type: 'trigger', id: 'spikes', floor: '.' },
    k: [{ type: 'checkpoint', floor: '~', dir: 'w' }, { type: 'trigger', id: 'breach' }],
    C: [{ type: 'corpse', floor: '.', wall: 'e' }, { type: 'pickup', item: 'shovel', ox: -0.4, oz: 0.3 }, { type: 'note', note: NOTE_HAN_1, ox: 0.1, oz: -0.5 }],
    M: { type: 'mural', floor: '.', kind: 'procession', wall: 'w', text: '壁画上是一支送葬的队伍，绵延不绝。走在最前面的那个人……没有脸。' },
    Y: { type: 'pickup', floor: '.', item: 'treasure', model: 'bi', treasure: { id: 'c1t2', name: '青玉谷纹璧', desc: '谷纹细密，温润如新。压在塌方的碎砖下面。' } },
    R: { type: 'rubble', floor: '.', big: true },
    B: [{ type: 'pickup', floor: '~', item: 'battery', ox: -0.3 }, { type: 'pickup', item: 'treasure', model: 'figurine', ox: 0.4, oz: 0.2, treasure: { id: 'c1t3', name: '玉舞人', desc: '舞袖翩然的玉人，只有半截手指长。不知是谁遗落在盗洞里。' } }],
    c: { type: 'trigger', id: 'crawl', floor: '~' },
  },
  extra: [
    { type: 'model', name: 'guardian', at: [[8, 1]], yaw: Math.PI, glow: 0x2f8a5a, tint: 0xa8a29a, solid: [0.55, 0.55] },
    { type: 'figure', kind: 'attendant', dir: 's', at: [[5, 1], [7, 1, { ox: -0.4 }], [9, 1, { ox: 0.4 }], [11, 1]] },
    { type: 'figure', kind: 'soldier', at: [[4, 2, { dir: 'e' }], [12, 2, { dir: 'w' }]] },
    { type: 'figure', kind: 'attendant', dir: 'e', at: [[1, 8, { ox: -0.35 }]] },
    { type: 'model', name: 'skeleton-crawl', at: [[3, 9]], yaw: -1.2 },
    { type: 'model', name: 'handbone', y: 1.25, at: [[8, 15, { ox: -0.98, rz: -1.35 }], [8, 19, { ox: 0.98, y: 0.7, rz: 1.45, yaw: 0.4 }], [18, 22, { ox: -0.9, y: 0.9, rz: -1.2 }]] },
    { type: 'model', name: 'handbone', at: [[8, 21, { ox: 0.5, rx: -0.2 }]] },
  ],
  setup(L) {
    L.objective('沿着爷爷当年的盗洞，找到墓道');
    L.after(1.2, () => L.say('（这就是爷爷当年打的盗洞……三十年了，居然还没塌。）', 5));
    L.after(2.5, () => L.hint('WASD 移动 · 鼠标环视 · F 开关矿灯 · Shift 疾跑', 9));
    L.on('trigger:crawl', () => { L.hint('前面塌了一半——按住 C 蹲下钻过去', 7); L.after(3, () => L.sfx('drag', { pos: { x: 37, y: 0.4, z: 47 }, volume: 0.8 })); });
    L.on('trigger:breach', () => {
      L.ambience('tomb');
      L.say('（砖墙被凿穿了……外面是墓道。青砖券顶，是汉代的做法。）', 5);
      L.objective('搜查墓道');
    });
    L.on('pickup:shovel', () => L.hint('按 1 切换到工兵铲，鼠标左键挥动。E 与物品互动', 8));
    L.on('note:han1', () => {
      L.after(0.5, () => L.say('（韩三……爷爷的同伴。原来他死在了这里。）', 5));
      // Exactly what the note describes: someone at the far end, facing away.
      L.after(2.5, () => { L.game.lampFlicker(0.7); L.dread.apparition({ x: 17, z: 25.4, yaw: 0, pose: 'back', life: 1.6, near: 4, onGone: () => L.after(1.2, () => L.say('（……刚才那里，站着一个人。背对着我。）', 5)) }); });
    });
    L.on('trigger:spikes', () => {
      L.say('（地砖下面有机括在响……）', 4);
      L.hint('铜刺升起前地砖会发出咔哒声。看准间隙通过', 7);
    });
    L.on('door:locked:tomb', () => {
      if (L.flags.lockedOnce) return;
      L.flags.lockedOnce = true;
      L.say('（是自来石。石门一关，门后的石条就滑下来顶死。得找根拐钉钥匙从门缝伸进去推开。）', 7);
      L.objective('寻找拐钉钥匙');
    });
    L.on('trigger:side', () => { L.say('（……什么声音？沙沙的，像有东西在爬。）', 4); L.music('tension', 20); });
    L.on('nest:wake:n1', () => L.hint('尸蟞！挥动工兵铲（左键）拍死它们', 6));
    L.on('pickup:nailkey', () => { L.objective('回到墓门，用拐钉钥匙推开自来石'); L.say('（一头弯成直角的铁钉——就是它。）', 4); });
    L.on('door:open:tomb', () => { L.objective('进入前殿'); L.music('explore'); L.after(1.4, () => L.sfx('breath-near', { pos: { x: 17, y: 1.5, z: 6 }, volume: 1.2 })); });
    L.on('trigger:hall', () => {
      L.say('（……长明灯。两千年了，它竟然还亮着。）', 5);
      L.complete(4.5);
    });
  },
};
