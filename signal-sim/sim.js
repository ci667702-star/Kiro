// 교차로 시뮬레이션 엔진. 화면 코드가 없어 브라우저와 node 양쪽에서 돈다.
(function (root) {
  'use strict';
  const ROAD = { approach: 150, box: 18, exit: 90, carLen: 4.5 };
  // 차량 추종 모델(IDM) 값: 희망 속도 50km/h, 차간 시간 1.2초, 정지 간격 2m, 가속 2, 감속 3 m/s²
  const CAR = { v0: 50 / 3.6, T: 1.2, s0: 2, a: 2, b: 3 };
  const SIG = { yellow: 3, allRed: 2 };
  const DT = 0.1;
  const DIRS = ['N', 'S', 'E', 'W'];           // 진입 방향
  const phaseOf = d => (d === 'N' || d === 'S' ? 0 : 1); // 0: 남북, 1: 동서
  const SAT = 1800; // 차로당 포화교통량(대/시간), 신호 시간 계산에만 쓴다

  function rng(seed) { // mulberry32
    let t = seed >>> 0;
    return () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }

  /* 제어 방식: 지금 초록을 끝낼지 결정한다 */
  function websterGreens(demand) {
    const y = [demand.ns / 2 / SAT, demand.ew / 2 / SAT], Y = Math.min(0.9, y[0] + y[1]);
    const lost = 2 * (SIG.yellow + SIG.allRed);
    const cycle = Math.min(120, Math.max(40, (1.5 * lost + 5) / (1 - Y)));
    const g = cycle - lost, n = Math.min(g - 10, Math.max(10, g * y[0] / ((y[0] + y[1]) || 1)));
    return [n, g - n];
  }
  const CONTROLLERS = {
    fixed: { name: '고정 신호', desc: '차가 있든 없든 30초마다 바뀐다', make: () => ({ greens: [30, 30], end: (s, t) => t >= 30 }) },
    tuned: { name: '맞춤 고정 신호', desc: '평균 교통량에 맞춰 미리 계산한 시간대로 바뀐다',
      make: demand => { const g = websterGreens(demand); return { greens: g, end: (s, t) => t >= g[s.phase] }; } },
    adaptive: { name: '감응 신호', desc: '정지선 앞 35m의 차를 감지해 그때그때 바뀐다',
      make: () => ({
        end(s, t) {
          if (t < 8 || !s.waiting(1 - s.phase)) return false; // 최소 초록 8초, 반대편에 차가 없으면 유지
          return t >= 50 || !s.approaching(s.phase, 35);      // 오는 차가 끊기거나 50초가 지나면 넘긴다
        } }) }
  };

  class Sim {
    constructor({ controller = 'fixed', demand = { ns: 600, ew: 600 }, seed = 1 } = {}) {
      this.key = controller; this.demand = demand; this.time = 0;
      this.phase = 0; this.state = 'green'; this.stateT = 0;
      this.arrived = 0; this.passed = 0; this.delay = 0; this.nextId = 1;
      this.ctl = CONTROLLERS[controller].make(demand);
      this.lanes = [];
      DIRS.forEach((dir, i) => [0, 1].forEach(k => {
        const perHour = (phaseOf(dir) ? demand.ew : demand.ns) / 2;
        const lane = { dir, k, phase: phaseOf(dir), cars: [], outside: [], rand: rng(seed * 1000 + i * 10 + k), mean: perHour > 0 ? 3600 / perHour : Infinity, next: 0 };
        lane.next = this.gap(lane); this.lanes.push(lane);
      }));
    }
    // 도착 간격은 지수분포. 도착 시각은 seed로만 정해져 제어 방식이 달라도 똑같다.
    gap(l) { return l.mean === Infinity ? Infinity : 1.2 + -Math.log(1 - l.rand()) * Math.max(0, l.mean - 1.2); }
    light(phase) { return phase === this.phase ? this.state : 'red'; }
    approaching(phase, dist) { return this.lanes.some(l => l.phase === phase && l.cars.some(c => c.s < ROAD.approach && c.s > ROAD.approach - dist)); }
    waiting(phase) { return this.approaching(phase, 60); }
    stepSignal() {
      this.stateT += DT;
      if (this.state === 'green') { if (this.ctl.end(this, this.stateT)) this.setState('yellow'); }
      else if (this.state === 'yellow') { if (this.stateT >= SIG.yellow) this.setState('allRed'); }
      else if (this.stateT >= SIG.allRed) { this.phase = 1 - this.phase; this.setState('green'); }
    }
    setState(s) { this.state = s; this.stateT = 0; }
    step() {
      this.time += DT;
      this.stepSignal();
      const end = ROAD.approach + ROAD.box + ROAD.exit;
      for (const l of this.lanes) {
        while (l.next <= this.time) { l.outside.push({ id: this.nextId++, wait: 0 }); this.arrived++; l.next += this.gap(l); }
        this.enter(l);
        const green = this.light(l.phase) === 'green';
        let lead = null;
        for (const c of l.cars) {
          let gap = lead ? lead.s - ROAD.carLen - c.s : Infinity, dv = lead ? c.v - lead.v : 0;
          const toLine = ROAD.approach - c.s;
          if (toLine > 0 && !green) {
            // 노란불에 편하게 설 수 없는 거리면 그대로 지나간다
            if (this.light(l.phase) === 'yellow' && c.v * c.v / (2 * Math.max(0.1, toLine)) > 4) c.commit = true;
            if (!c.commit && toLine < gap) { gap = toLine; dv = c.v; }
          }
          const want = CAR.s0 + Math.max(0, c.v * CAR.T + c.v * dv / (2 * Math.sqrt(CAR.a * CAR.b)));
          const acc = Math.max(-8, CAR.a * (1 - Math.pow(c.v / CAR.v0, 4) - Math.pow(want / Math.max(0.1, gap), 2)));
          c.v = Math.max(0, c.v + acc * DT); c.s += c.v * DT;
          const lost = Math.max(0, 1 - c.v / CAR.v0) * DT;
          this.delay += lost;
          if (c.v < 1.4) c.wait += DT;
          lead = c;
        }
        while (l.cars.length && l.cars[0].s > end) { l.cars.shift(); this.passed++; }
        this.delay += l.outside.length * DT; // 화면 밖까지 밀린 차도 지연에 넣는다
        for (const c of l.outside) c.wait += DT;
      }
    }
    enter(l) {
      if (!l.outside.length) return;
      const last = l.cars[l.cars.length - 1], gap = last ? last.s - ROAD.carLen : Infinity;
      if (gap < 8) return;
      const c = l.outside.shift();
      c.s = 0; c.v = last ? Math.min(CAR.v0, Math.sqrt(last.v * last.v + 5 * (gap - CAR.s0))) : CAR.v0;
      l.cars.push(c);
    }
    run(seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) this.step(); return this; }
    get avgDelay() { return this.arrived ? this.delay / this.arrived : 0; }
    get stopped() { let n = 0; for (const l of this.lanes) { n += l.outside.length; for (const c of l.cars) if (c.v < 1.4) n++; } return n; }
  }

  const SCENARIOS = {
    night: { name: '한산한 밤', demand: { ns: 200, ew: 100 } },
    day: { name: '평소 낮', demand: { ns: 600, ew: 600 } },
    rush: { name: '한쪽만 몰리는 출근길', demand: { ns: 300, ew: 1300 } },
    jam: { name: '양쪽 다 막힐 때', demand: { ns: 1300, ew: 1300 } }
  };
  const api = { Sim, CONTROLLERS, SCENARIOS, ROAD, CAR, SIG, DT, websterGreens };
  if (typeof module !== 'undefined') module.exports = api; else root.SignalSim = api;
})(globalThis);
