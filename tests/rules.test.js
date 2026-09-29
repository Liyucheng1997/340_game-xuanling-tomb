import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInventory, addItem, takeItem, count, createVitals, damage, heal, curePoison, tickPoison, drainBattery, swapBattery, grade, leverStep, WUXING_ORDER, formatTime } from '../src/game/rules.js';

test('行囊：拾取与消耗', () => {
  const inv = createInventory({ flare: 1 });
  assert.equal(addItem(inv, 'flare', 2), 3);
  assert.equal(takeItem(inv, 'flare', 3), true);
  assert.equal(takeItem(inv, 'flare'), false);
  assert.equal(count(inv, 'hoof'), 0);
});

test('气血、尸毒与死亡', () => {
  const v = createVitals();
  assert.equal(heal(v, 10), false, '满血不消耗药包');
  damage(v, 30, 50);
  assert.equal(v.health, 70); assert.equal(v.poison, 50);
  tickPoison(v, 10);
  assert.ok(v.health < 70, '尸毒持续扣血'); assert.ok(v.poison < 50 && v.poison > 30, '尸毒消退很慢');
  assert.equal(curePoison(v), true); assert.equal(v.poison, 0);
  assert.equal(curePoison(v), false, '没中毒不浪费糯米');
  damage(v, 500);
  assert.equal(v.alive, false);
  assert.equal(heal(v, 40), false, '死亡后不能治疗');
});

test('矿灯电池', () => {
  const v = createVitals(), inv = createInventory({ battery: 1 });
  assert.equal(swapBattery(v, inv), false, '满电时不更换');
  assert.equal(drainBattery(v, 400, true), true, '约六分钟耗尽');
  assert.equal(v.battery, 0);
  assert.equal(drainBattery(v, 10, false), false);
  assert.equal(swapBattery(v, inv), true);
  assert.equal(v.battery, 100); assert.equal(count(inv, 'battery'), 0);
});

test('章节评定', () => {
  const perfect = grade({ treasures: 3, treasureTotal: 3, deaths: 0, seconds: 100, par: 300 });
  assert.equal(perfect.label, '甲上'); assert.equal(perfect.score, 100);
  const rough = grade({ treasures: 0, treasureTotal: 3, deaths: 4, seconds: 900, par: 300, ruleBroken: true });
  assert.equal(rough.label, '丙');
  assert.ok(grade({ treasures: 1, treasureTotal: 3, deaths: 0, seconds: 300, par: 300, ruleBroken: true }).score
    < grade({ treasures: 1, treasureTotal: 3, deaths: 0, seconds: 300, par: 300 }).score, '破了摸金规矩要扣分');
  assert.equal(formatTime(125.7), '2:05');
});

test('五行相生机关：拉错即从头开始', () => {
  let step = 0;
  for (const e of WUXING_ORDER) step = leverStep(step, e);
  assert.equal(step, 5);
  assert.equal(leverStep(2, '水'), 0);
  assert.deepEqual(WUXING_ORDER, ['木', '火', '土', '金', '水']);
});
