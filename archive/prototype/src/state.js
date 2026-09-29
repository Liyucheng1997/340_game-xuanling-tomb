export const symbols = ['山', '水', '雷', '火'];
export const solution = [0, 1, 2];
export function createState() { return { phase: 'intro', seals: [], health: 100, stamina: 100, kits: 3, puzzle: [3, 3, 3], unlocked: false, relic: false, elapsed: 0, dodges: 0 }; }
export function collectSeal(state, id) { if (state.seals.includes(id)) return false; state.seals.push(id); return true; }
export function solvePuzzle(state) { if (state.seals.length !== 3 || !state.puzzle.every((v, i) => v === solution[i])) return false; state.unlocked = true; return true; }
export function heal(state) { if (state.kits < 1 || state.health >= 100 || state.health <= 0) return false; state.kits--; state.health = Math.min(100, state.health + 45); return true; }
export function damage(state, amount) { state.health = Math.max(0, state.health - amount); if (!state.health) state.phase = 'dead'; }
export function canEscape(state, position) { return state.relic && Math.abs(position.x) < 3 && position.z > 13; }
export function blocked(x, z, obstacles, radius = 0.42) { return x < -13.1 || x > 13.1 || z < -20.5 || z > 16.3 || obstacles.some(o => Math.abs(x-o.x) < o.w/2+radius && Math.abs(z-o.z) < o.d/2+radius); }
