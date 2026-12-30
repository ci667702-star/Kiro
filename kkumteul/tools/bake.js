// 보기 그림 여섯을 미리 연습시켜 athletes.js를 만든다: node tools/bake.js
const fs = require('fs'), path = require('path');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const E = require('../engine.js')(), S = require('../samples.js');
const GENS = 45;
if (isMainThread) {
  Promise.all(S.map((s, i) => new Promise((ok, no) => new Worker(__filename, { workerData: i }).on('message', ok).on('error', no)))).then(list => {
    fs.writeFileSync(path.join(__dirname, '../athletes.js'),
      '/* tools/bake.js가 만든 파일. 보기 그림을 운동장에서 ' + GENS + '세대 연습시킨 결과 */\nconst ATHLETES = ' + JSON.stringify(list) + ';\n');
    list.forEach(a => console.log(a.name, a.dist, a.t20));
  });
} else {
  const s = S[workerData], body = E.buildBody(s.items), ev = new E.Evolution(body.dim, 11 + workerData), hist = [];
  for (let g = 0; g < GENS; g++) { ev.tell(ev.ask().map(q => E.evaluate(body, q, 'field'))); hist.push(ev.pop[ev.order[0]]); }
  const cand = [ev.best, ev.m, ...hist.slice(-14)], heats = cand.map(c => E.heat(body, c, 'field'));
  const genome = [...cand[heats.indexOf(Math.max(...heats))]].map(v => +v.toFixed(3));
  const r = new E.Runner(body, genome, 'field');
  while (r.t < 60 && r.dist() < 20) r.step();
  parentPort.postMessage({ sample: s.id, name: s.name, genome, world: 'field', gen: GENS, dist: +E.evaluate(body, genome, 'field').toFixed(1), t20: +r.t.toFixed(1) });
}
