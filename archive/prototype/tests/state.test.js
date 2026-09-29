import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createState,collectSeal,solvePuzzle,heal,damage,canEscape,blocked} from '../src/state.js';
test('完整通关路径需要三印、正确机关和遗物',()=>{const s=createState();assert.equal(solvePuzzle(s),false);for(let i=0;i<3;i++)assert.equal(collectSeal(s,i),true);assert.equal(collectSeal(s,0),false);assert.equal(solvePuzzle(s),false);s.puzzle=[0,1,2];assert.equal(solvePuzzle(s),true);assert.equal(canEscape(s,{x:0,z:15}),false);s.relic=true;assert.equal(canEscape(s,{x:0,z:15}),true);assert.equal(canEscape(s,{x:9,z:15}),false);});
test('药囊恢复上限及死亡不可治疗',()=>{const s=createState();assert.equal(heal(s),false);damage(s,30);assert.equal(heal(s),true);assert.equal(s.health,100);assert.equal(s.kits,2);damage(s,200);assert.equal(s.phase,'dead');assert.equal(heal(s),false);});
test('碰撞覆盖边界、角色半径和棺台',()=>{const obstacles=[{x:0,z:-10,w:4.4,d:6}];assert.equal(blocked(0,-10,obstacles),true);assert.equal(blocked(2.5,-10,obstacles),true);assert.equal(blocked(3,-10,obstacles),false);assert.equal(blocked(14,0,obstacles),true);assert.equal(blocked(0,15,obstacles),false);});
