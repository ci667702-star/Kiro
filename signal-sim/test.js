// node test.js : 물리 규칙 검사와 조건별 측정
const assert = require('assert');
const { Sim, CONTROLLERS, SCENARIOS, ROAD, websterGreens } = require('./sim.js');
const keys = Object.keys(CONTROLLERS), scs = Object.entries(SCENARIOS);
for (const [, s] of scs) for (const k of keys) {
  const sim = new Sim({ controller: k, demand: s.demand, seed: 3 });
  let last = null, prev = new Map();
  for (let i = 0; i < 9000; i++) {
    sim.step();
    const inBox = [false, false];
    for (const l of sim.lanes) for (let j = 0; j < l.cars.length; j++) {
      const c = l.cars[j];
      if (j) assert(l.cars[j - 1].s - ROAD.carLen - c.s > 0, '앞차와 겹침');
      if (c.s > ROAD.approach && c.s - ROAD.carLen < ROAD.approach + ROAD.box) inBox[l.phase] = true;
      const p = prev.get(c.id);
      if (p <= ROAD.approach && c.s > ROAD.approach) assert(sim.light(l.phase) === 'green' || c.commit, '빨간불 통과');
      prev.set(c.id, c.s);
    }
    assert(!(inBox[0] && inBox[1]), `교차로 안 충돌 ${k} t=${sim.time.toFixed(1)}`);
  }
  const present = sim.lanes.reduce((n, l) => n + l.cars.length + l.outside.length, 0);
  assert.strictEqual(sim.arrived, sim.passed + present, '차가 사라지거나 생김');
}
for (const [, s] of scs) { const a = keys.map(k => new Sim({ controller: k, demand: s.demand, seed: 9 }).run(900).arrived); assert(a.every(x => x === a[0]), '도착 차량 수가 다름'); }
console.log('규칙 검사 통과: 추돌·교차 충돌·신호 위반 없음, 차량 수 보존, 도착 동일');
const N = 20;
for (const [, s] of scs) {
  const v = keys.map(k => { let t = 0; for (let i = 1; i <= N; i++) t += new Sim({ controller: k, demand: s.demand, seed: i }).run(900).avgDelay; return t / N; });
  console.log(s.name.padEnd(14), keys.map((k, i) => `${CONTROLLERS[k].name} ${v[i].toFixed(1)}초`).join(' | '), `| 고정 대비 ${(100 * (v[2] / v[0] - 1)).toFixed(0)}% | 맞춤 대비 ${(100 * (v[2] / v[1] - 1)).toFixed(0)}%`, websterGreens(s.demand).map(Math.round));
}
