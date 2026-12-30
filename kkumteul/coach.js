/* 코치: 한 세대 48마리를 여러 워커에 나눠 뛰게 하고 다음 세대를 만든다 */
const Coach = (() => {
  // file:// 에서는 워커가 다른 파일을 못 읽으므로 엔진 함수의 소스를 그대로 넣는다
  const SRC = `const E=(${KkumteulEngine})();const B=new Map();
    onmessage=e=>{const m=e.data;
      if(m.items){B.clear();B.set(m.id,E.buildBody(m.items));return;}
      const b=B.get(m.id);
      postMessage({job:m.job,from:m.from,fit:m.g.map(g=>E[m.how](b,g,m.world))});};`;

  class Pool {
    constructor() {
      this.w = []; this.job = 0; this.wait = new Map();
      const n = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 2));
      try {
        const url = URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' }));
        for (let i = 0; i < n; i++) {
          const w = new Worker(url);
          w.onmessage = e => this.done(e.data);
          w.onerror = () => this.fail();
          this.w.push(w);
        }
      } catch (_) { this.w = []; }
    }
    // 워커를 못 쓰는 환경이면 화면 쪽에서 조금씩 계산한다
    fail() {
      this.w.forEach(w => w.terminate()); this.w = [];
      for (const j of this.wait.values()) this.local(j);
      this.wait.clear();
    }
    setBody(id, items, body) { this.id = id; this.body = body; this.w.forEach(w => w.postMessage({ id, items })); }
    run(pop, world, how = 'evaluate') {
      return new Promise(res => {
        const j = { pop, world, how, res, fit: new Array(pop.length), left: pop.length, body: this.body };
        if (!this.w.length) return this.local(j);
        const job = ++this.job, k = Math.ceil(pop.length / this.w.length);
        this.wait.set(job, j);
        this.w.forEach((w, i) => { const g = pop.slice(i * k, i * k + k); if (g.length) w.postMessage({ id: this.id, job, from: i * k, g, world, how }); });
      });
    }
    done(m) {
      const j = this.wait.get(m.job);
      if (!j) return;
      m.fit.forEach((f, i) => { j.fit[m.from + i] = f; });
      j.left -= m.fit.length;
      if (!j.left) { this.wait.delete(m.job); j.res(j.fit); }
    }
    async local(j) {
      for (let i = 0; i < j.pop.length; i++) {
        j.fit[i] = E[j.how](j.body, j.pop[i], j.world);
        if (i % 2) await new Promise(r => setTimeout(r));
      }
      j.res(j.fit);
    }
  }
  const pool = new Pool();
  let ids = 0;

  class Coach {
    constructor(doodle, world, seed) {
      this.doodle = doodle; this.world = world; this.id = ++ids;
      this.ev = new E.Evolution(doodle.body.dim, seed || (Math.random() * 1e9) | 0);
      this.hist = [];           // 세대마다 { f: 1등 기록, g: 1등 유전자 }
      this.crowd = [];
      pool.setBody(this.id, doodle.items, doodle.body);
    }
    get gen() { return this.ev.gen; }
    get best() { return this.ev.best; }
    get record() { return this.ev.bestF; }
    async next() {
      const pop = this.ev.ask(), fit = await pool.run(pop, this.world);
      this.ev.tell(fit);
      const o = this.ev.order;
      this.hist.push({ f: fit[o[0]], g: pop[o[0]] });
      // 보여 줄 도전자: 1등부터 꼴찌까지 고르게
      this.crowd = Array.from({ length: 9 }, (_, i) => pop[o[Math.round(i * (o.length - 1) / 8)]]);
    }
    // 평지에서 8초만 잘 달리는 유전자가 뽑히지 않도록, 최근 1등들을 예선에 붙여 하나를 고른다
    async pick() {
      const c = [this.ev.best, Float64Array.from(this.ev.m), ...this.hist.slice(-14).map(h => h.g)];
      const s = await pool.run(c, this.world, 'heat');
      return c[s.indexOf(Math.max(...s))];
    }
  }
  Coach.workers = () => pool.w.length;
  return Coach;
})();
