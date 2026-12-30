// 연습 방법에 따라 20m를 완주하는 비율이 어떻게 달라지나: node tools/robust.js (1분쯤)
// 시드 3, 4로 잰 결과: 1등 그대로 107/160 → 예선으로 고르면 143/160
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const E = require('../engine.js')();
const S = require('../samples.js');
const st = (...pts) => ({ t: 'stroke', w: 22, color: '#000', pts });
const shapes = [...S.map(s => [s.name, s.items]),
  ['냉장고', [st([267, 168], [683, 180], [670, 445], [280, 432], [267, 168]), st([336, 432], [322, 600]), st([614, 445], [628, 600])]],
  ['세모', [st([500, 100], [800, 600], [200, 600], [500, 100])]]];
const { bumpOf } = E, time20 = (b, g, u, m) => E.time20(b, g, 'field', u, m);
if (isMainThread) {
  const jobs = []; shapes.forEach((_, i) => ['flat', 'bump'].forEach(m => jobs.push([i, m])));
  const out = []; let live = 0;
  const next = () => { if (!jobs.length) return; const w = new Worker(__filename, { workerData: jobs.shift() }); w.on('message', m => out.push(m)); w.on('exit', () => { next(); if (out.length === shapes.length * 2) { out.sort((a, b) => a.k.localeCompare(b.k)); if (!live++) out.forEach(o => console.log(o.k.padEnd(12), o.t)); } }); };
  for (let i = 0; i < 10; i++) next();
} else {
  const [i, mode] = workerData, [name, items] = shapes[i], body = E.buildBody(items);
  const res = { best: 0, mean: 0, picked: 0 }, tt = { best: 0, mean: 0, picked: 0 }; let n = 0;
  for (const seed of [3]) {
    const ev = new E.Evolution(body.dim, seed), r = E.rng(seed * 77), hist = [];
    for (let g = 0; g < 60; g++) {
      const bump = mode === 'bump' ? bumpOf(r) : null, pop = ev.ask();
      const fit = pop.map(q => { const u = new E.Runner(body, q, 'field', { bump }); for (let k = 0; k < 1920; k++) u.step(); return u.dist(); });
      ev.tell(fit); hist.push(pop[ev.order[0]]);
    }
    const cand = [ev.best, ev.m, ...hist.slice(-14)], vb = [bumpOf(r), bumpOf(r), bumpOf(r)];
    const score = cand.map(c => vb.reduce((p, b) => p + time20(body, c, b, 30), 0));
    const picked = cand[score.indexOf(Math.min(...score))];
    for (let k = 0; k < 10; k++) { const b = bumpOf(r); n++; for (const [key, g] of [['best', ev.best], ['mean', ev.m], ['picked', picked]]) { const t = time20(body, g, b, 40); if (t < 40) { res[key]++; tt[key] += t; } } }
  }
  parentPort.postMessage({ k: name + ' ' + mode, t: Object.keys(res).map(k => `${k} ${res[k]}/${n} ${(tt[k] / (res[k] || 1)).toFixed(0)}초`).join(' | ') });
}
