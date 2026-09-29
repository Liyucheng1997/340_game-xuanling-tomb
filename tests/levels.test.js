import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLevel, reachable, floorAt } from '../src/game/grid.js';
import { WUXING_ORDER } from '../src/game/rules.js';
import ch1 from '../src/levels/ch1.js';
import ch2 from '../src/levels/ch2.js';
import ch3 from '../src/levels/ch3.js';
import ch4 from '../src/levels/ch4.js';
import ch5 from '../src/levels/ch5.js';
import menu from '../src/levels/menu.js';

const CHAPTERS = { ch1, ch2, ch3, ch4, ch5 };

for (const [name, def] of Object.entries(CHAPTERS)) {
  test(`${name}：地图结构完整、所有实体可达`, () => {
    const width = def.map[0].length;
    def.map.forEach((row, i) => assert.equal(row.length, width, `第 ${i} 行宽度不一致`));
    const g = parseLevel(def);
    const starts = g.entities.filter((e) => e.type === 'start');
    assert.equal(starts.length, 1, '必须有且只有一个起点');
    const seen = reachable(g, starts[0], { crouch: true, pits: true });
    for (const e of g.entities) assert.ok(seen.has(`${e.c},${e.r}`), `${e.type} ${e.id || ''} @${e.c},${e.r} 不可达`);
    const ids = g.entities.filter((e) => e.id).map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, `实体 id 重复：${ids}`);
    for (const d of g.entities.filter((e) => e.type === 'door')) {
      const ew = !floorAt(g, d.c - 1, d.r) && !floorAt(g, d.c + 1, d.r);
      const ns = !floorAt(g, d.c, d.r - 1) && !floorAt(g, d.c, d.r + 1);
      assert.ok(ew || ns, `门 ${d.id} 两侧必须是墙`);
    }
    assert.ok(g.entities.some((e) => e.type === 'trigger' && e.id === 'exit') || g.entities.some((e) => e.type === 'ropeExit') || name === 'ch1', '需要出口');
    assert.equal(typeof def.setup, 'function');
  });

  test(`${name}：图例没有重复键（对象字面量会静默覆盖）`, () => {
    const src = readFileSync(new URL(`../src/levels/${name}.js`, import.meta.url), 'utf8');
    const legend = src.slice(src.indexOf('legend: {'));
    const keys = [...legend.matchAll(/\n {4}([A-Za-z0-9]): /g)].map((m) => m[1]);
    const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
    assert.deepEqual(dup, []);
  });
}

test('第一章：不蹲下无法通过塌方，退路只有盗洞', () => {
  const g = parseLevel(ch1);
  const start = g.entities.find((e) => e.type === 'start');
  const standing = reachable(g, start, { crouch: false });
  const door = g.entities.find((e) => e.type === 'door');
  assert.equal(standing.has(`${door.c},${door.r}`), false);
});

test('第三章：真棺在天权位，且与壁画中的北斗形状一致', () => {
  const g = parseLevel(ch3);
  const coffins = g.entities.filter((e) => e.type === 'coffin');
  assert.equal(coffins.length, 7);
  const truth = coffins.find((c) => c.loot?.item === 'birdkey');
  assert.equal(truth.star, '天权');
  const byStar = Object.fromEntries(coffins.map((c) => [c.star, c]));
  // 斗魁四星（天枢、天璇、天玑、天权）在西，斗柄三星向东北延伸。
  assert.ok(byStar['天枢'].c < byStar['天权'].c && byStar['天权'].c < byStar['摇光'].c);
  assert.ok(byStar['摇光'].r < byStar['玉衡'].r);
  const candle = g.entities.find((e) => e.type === 'candleSpot');
  const floors = g.cells.filter((c) => c.floor?.style === 'stars');
  assert.equal(candle.c, Math.max(...floors.map((c) => c.c)), '蜡烛在东南角（最东）');
  assert.equal(candle.r, Math.max(...floors.map((c) => c.r)), '蜡烛在东南角（最南）');
});

test('第四章：五根机关正好对应五行，翻板下都是深坑', () => {
  const g = parseLevel(ch4);
  const labels = g.entities.filter((e) => e.type === 'lever').map((e) => e.label).sort();
  assert.deepEqual(labels, [...WUXING_ORDER].sort());
  for (const f of g.entities.filter((e) => e.type === 'flip')) assert.equal(floorAt(g, f.c, f.r).pit, true);
  const start = g.entities.find((e) => e.type === 'start');
  const noPits = reachable(g, start, { crouch: true, pits: false });
  const exit = g.entities.find((e) => e.id === 'exit');
  assert.ok(noPits.has(`${exit.c},${exit.r}`), '存在一条不踩翻板的安全路线');
});

test('终章：四盏长明灯与尸王都在殿内', () => {
  const g = parseLevel(ch5);
  assert.equal(g.entities.filter((e) => e.type === 'lamp').length, 4);
  assert.equal(g.entities.filter((e) => e.type === 'boss').length, 1);
  assert.ok(g.entities.some((e) => e.type === 'ropeExit'));
});

test('标题画面场景可解析', () => {
  const g = parseLevel(menu);
  assert.ok(g.entities.length >= 5);
});
