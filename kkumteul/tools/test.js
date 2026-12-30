// 규칙이 깨지지 않았는지 확인: node tools/test.js
const assert = require('assert');
const E = require('../engine.js')(), S = require('../samples.js');
global.ATHLETES = new Function(require('fs').readFileSync(__dirname + '/../athletes.js', 'utf8') + 'return ATHLETES')();
let n = 0;
const test = (name, f) => { f(); n++; console.log('통과', name); };
const st = (w, ...pts) => ({ t: 'stroke', w, color: '#000', pts });
const linked = b => { const seen = new Set([0]), q = [0]; while (q.length) { const c = b.cells[q.pop()]; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = c.c + x, r = c.r + y, i = k < 0 || k >= b.cols ? undefined : b.cellAt.get(r * b.cols + k); if (i !== undefined && !seen.has(i)) { seen.add(i); q.push(i); } } } return seen.size === b.cells.length; };

test('sin이 Math.sin과 같다', () => { for (let x = -50; x < 50; x += 0.37) assert(Math.abs(E.sin(x) - Math.sin(x)) < 1e-6); });
test('모든 보기 그림이 한 덩어리 몸이 된다', () => { for (const s of S) { const b = E.buildBody(s.items); assert(b && b.cells.length <= 52 && linked(b), s.name); } });
test('떨어진 조각도 이어진다', () => { const b = E.buildBody([st(30, [100, 100], [200, 100]), st(30, [700, 600], [850, 600]), st(30, [450, 300], [450, 380])]); assert(linked(b)); });
test('가는 선, 큰 그림, 종이를 다 채운 그림', () => { for (const it of [[st(12, [50, 350], [950, 350])], [st(12, [500, 20], [500, 680])], [st(46, [0, 0], [1000, 700]), st(46, [1000, 0], [0, 700])], [{ t: 'fill', color: '#000', loops: [[[-5, -5], [1005, -5], [1005, 705], [-5, 705]]] }]]) { const b = E.buildBody(it); assert(b && linked(b)); assert(Number.isFinite(E.evaluate(b, new Float64Array(b.dim).fill(1), 'field'))); } });
test('너무 작은 점은 몸이 되지 않는다', () => { assert.equal(E.buildBody([st(12, [500, 300])]), null); assert.equal(E.buildBody([]), null); });
test('힘을 안 쓰면 제자리에 있고 에너지가 늘지 않는다', () => { for (const s of S) { const b = E.buildBody(s.items), r = new E.Runner(b, null, 'field'); for (let i = 0; i < 960; i++) r.step(); const x = r.dist(); for (let i = 0; i < 960; i++) r.step(); assert(Math.abs(r.dist() - x) < 0.3, s.name); assert(Math.max(...r.vx.map(Math.abs)) < 0.2, s.name); } });
test('센 근육을 아무렇게나 써도 터지거나 땅에 묻히지 않는다', () => { const R = E.rng(5); for (const s of S) for (const w of Object.keys(E.WORLDS)) { const b = E.buildBody(s.items), r = new E.Runner(b, Float64Array.from({ length: b.dim }, () => R.gauss() * 6), w); for (let i = 0; i < 1920; i++) r.step(); for (let i = 0; i < b.n; i++) assert(r.y[i] > r.ground(r.x[i]) - 0.02 && r.y[i] < 30 && Number.isFinite(r.x[i])); for (let i = 0; i < b.springs.length; i++) { const q = b.springs[i]; assert(Math.hypot(r.x[q.a] - r.x[q.b], r.y[q.a] - r.y[q.b]) < r.l0[i] * 2.2); } } });
test('같은 유전자는 언제나 같은 거리', () => { const b = E.buildBody(S[0].items), g = new Float64Array(b.dim).fill(0.7); assert.equal(E.evaluate(b, g, 'hill'), E.evaluate(E.buildBody(S[0].items), g, 'hill')); });
test('20세대면 1세대의 두 배 넘게 간다', () => { const b = E.buildBody(S[3].items), ev = new E.Evolution(b.dim, 9); let f; for (let g = 0; g < 20; g++) { ev.tell(ev.ask().map(q => E.evaluate(b, q, 'field'))); if (!g) f = ev.bestF; } console.log('   ', f.toFixed(1), '→', ev.bestF.toFixed(1)); assert(ev.bestF > f * 2); });
test('미리 넣은 선수의 유전자 수가 몸과 맞는다', () => { for (const a of ATHLETES) { const b = E.buildBody(S.find(s => s.id === a.sample).items); assert.equal(a.genome.length, b.dim); } });
console.log(n + '개 모두 통과');
