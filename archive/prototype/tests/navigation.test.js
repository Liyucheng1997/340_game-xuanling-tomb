import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPath} from '../src/navigation.js';
import {blocked} from '../src/state.js';
test('守陵者可以绕过棺台追至南侧入口',()=>{const obstacles=[{x:0,z:-10,w:4.4,d:6},...[-7,7].flatMap(x=>[-16,-6,5,14].map(z=>({x,z,w:1.65,d:1.65})))];const path=findPath({x:0,z:-17},{x:0,z:15},obstacles);assert.ok(path.length>32);assert.ok(path.some(p=>Math.abs(p.x)>=3));for(const p of path)assert.equal(blocked(p.x,p.z,obstacles,.58),false);const last=path.at(-1);assert.ok(Math.hypot(last.x,last.z-15)<1.1);});
