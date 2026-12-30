// 여러 모양을 실제로 학습시켜 거리와 속도를 본다: node tools/experiment.js [세대] [세계] [시드] [모양] [지도]
const E = require('../engine.js')();
const S = require('../samples.js');
const gens = +process.argv[2] || 60, world = process.argv[3] || 'field', seed = +process.argv[4] || 1;
const only = process.argv[5];
for (const s of S.filter(q => !only || q.id === only)) {
  const body = E.buildBody(s.items);
  const ev = new E.Evolution(body.dim, seed);
  const t0 = Date.now(), log = [];
  let first;
  for (let g = 0; g < gens; g++) {
    const fit = ev.ask().map(q => E.evaluate(body, q, world));
    if (!g) first = [...fit].sort((a, b) => a - b)[fit.length >> 1];
    ev.tell(fit);
    if ([1, 5, 10, 20, 40, 60, 100, 150, 200].includes(g + 1)) log.push(`${g + 1}:${ev.bestF.toFixed(1)}`);
  }
  // 학습 때보다 오래(24초) 뛰게 해도 버티는지
  const r = new E.Runner(body, ev.best, world), d = [];
  for (let i = 1; i <= 24 * 240; i++) { r.step(); if (i % (8 * 240) === 0) d.push(r.dist().toFixed(1)); }
  console.log(s.name.padEnd(4), `칸${body.cells.length} 묶음${body.P} 용수철${body.springs.length} ${body.cols}x${body.rows}`, '중간' + first.toFixed(1), log.join(' '), '| 24초', d.join('→'), `| 세대당 ${((Date.now() - t0) / gens).toFixed(0)}ms`, 'σ' + ev.sigma.toFixed(2));
  if (process.argv[6]) for (let y = 0; y < body.rows; y++) console.log('   ' + Array.from({ length: body.cols }, (_, x) => { const c = body.cellAt.get(y * body.cols + x); return c === undefined ? '.' : body.patch[c]; }).join(''));
}
