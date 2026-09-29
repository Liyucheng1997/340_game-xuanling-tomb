import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLevel, resolveCircle, solidCell, buildNav, findPath, hasLOS, cellAt, CELL } from '../src/game/grid.js';

const def = {
  map: [
    '#######',
    '#.....#',
    '#.###.#',
    '#.#-#.#',
    '#..D..#',
    '#######',
  ],
  legend: { D: { type: 'door', id: 'd', floor: ':' } },
};

test('解析地图：墙体、地面、实体与券顶方向', () => {
  const g = parseLevel(def);
  assert.equal(g.w, 7); assert.equal(g.h, 6);
  assert.equal(cellAt(g, 0, 0).floor, null);
  assert.equal(cellAt(g, 1, 2).arch, 'z', '南北向甬道两侧是墙，应为纵向券顶');
  assert.equal(cellAt(g, 3, 1).arch, 'x', '东西向甬道应为横向券顶');
  assert.equal(cellAt(g, 1, 1).arch, null, '拐角不做券顶');
  assert.equal(cellAt(g, 3, 4).noArch, true, '门所在格不做券顶');
  const door = g.entities.find((e) => e.type === 'door');
  assert.deepEqual([door.c, door.r, door.x, door.z], [3, 4, 3.5 * CELL, 4.5 * CELL]);
  assert.throws(() => parseLevel({ map: ['#?#'] }), /Unknown map character/);
});

test('碰撞：墙体推出，低矮塌方只有蹲下能进', () => {
  const g = parseLevel(def);
  const p = { x: 1.1 * CELL, z: 1.5 * CELL };
  assert.equal(resolveCircle(g, p, 0.3), true);
  assert.ok(p.x >= CELL + 0.3 - 1e-9, '被推离西墙');
  assert.equal(solidCell(g, 3, 3, 1.8), true, '站立时 1.4 米高的塌方是实心的');
  assert.equal(solidCell(g, 3, 3, 1.2), false, '蹲下可以钻过');
  g.colliders.push({ x: 5.5 * CELL, z: 2.5 * CELL, hw: 0.5, hd: 0.5, on: true });
  const q = { x: 5.5 * CELL, z: 2.5 * CELL - 0.6 };
  resolveCircle(g, q, 0.3);
  assert.ok(Math.abs(q.z - (2.5 * CELL - 0.8)) < 1e-6, '被碰撞箱沿最短方向推出');
});

test('寻路绕开关闭的门，视线被门阻挡', () => {
  const g = parseLevel(def);
  const door = { x: 3.5 * CELL, z: 4.5 * CELL, hw: 0.2, hd: 1, on: true, sight: true };
  g.colliders.push(door);
  const a = { x: 1.5 * CELL, z: 4.5 * CELL }, b = { x: 5.5 * CELL, z: 4.5 * CELL };
  assert.equal(hasLOS(g, a.x, a.z, b.x, b.z), false);
  const around = findPath(buildNav(g), a, b);
  assert.ok(around.length > 0, '可以绕北侧环路到达');
  assert.ok(around.some((p) => p.z < 2 * CELL), '路径经过北侧甬道');
  door.on = false;
  assert.equal(hasLOS(g, a.x, a.z, b.x, b.z), true);
  const direct = findPath(buildNav(g), a, b);
  assert.ok(direct.length <= 2, '门打开后直线通过');
});
