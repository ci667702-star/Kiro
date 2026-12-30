/*
 * 꿈틀 엔진: 낙서 → 말랑한 몸 → 물리 → 진화
 *
 * 화면(DOM)을 전혀 쓰지 않는다. 그래서 브라우저, 웹 워커, node에서 똑같이 돈다.
 * 함수 하나로 감싼 이유: file:// 로 열면 워커가 다른 파일을 못 읽는다.
 * 이 함수의 소스를 문자열로 바꿔 워커에 넣으면 더블클릭 실행에서도 병렬 계산이 된다.
 */
function KkumteulEngine() {
  'use strict';

  // ───────────── 공통 ─────────────
  const PAPER = { w: 1000, h: 700 };
  const PX = 4;                 // 마스크 한 칸 = 그림 4단위
  const PAD = 6;                // 마스크 바깥 여백(칸)
  const MW = PAPER.w / PX + PAD * 2, MH = PAPER.h / PX + PAD * 2;
  const DT = 1 / 240;
  const TRIAL = 8;              // 한 번 연습하는 시간(초)
  const BODY = 2;               // 몸의 긴 쪽 길이(m)
  const MAX_CELLS = 52;

  // 브라우저마다 Math.sin 끝자리가 달라 결과가 갈릴 수 있어서 직접 계산한다.
  const TAU = 6.283185307179586;
  function sin(x) {
    x -= Math.floor(x / TAU + 0.5) * TAU;
    if (x > TAU / 4) x = TAU / 2 - x; else if (x < -TAU / 4) x = -TAU / 2 - x;
    const y = x * x;
    return x * (1 + y * (-1 / 6 + y * (1 / 120 + y * (-1 / 5040 + y * (1 / 362880 - y / 39916800)))));
  }
  const cos = x => sin(x + TAU / 4);

  function rng(seed) {
    let a = seed >>> 0;
    const r = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());
    return r;
  }

  // ───────────── 세계 ─────────────
  const WORLDS = {
    field: { name: '운동장', g: 9.8, mu: 0.9, h: () => 0, s: () => 0 },
    hill: {
      name: '언덕', g: 9.8, mu: 1.0,
      h: x => (x < 1.5 ? 0 : 0.32 * (1 - cos((x - 1.5) * 1.15))),
      s: x => (x < 1.5 ? 0 : 0.32 * 1.15 * sin((x - 1.5) * 1.15)),
    },
    ice: { name: '빙판', g: 9.8, mu: 0.12, h: () => 0, s: () => 0 },
    moon: { name: '달', g: 1.62, mu: 0.9, h: () => 0, s: () => 0 },
  };

  // ───────────── 그림 → 마스크 ─────────────
  function stampStroke(m, pts, r) {
    const rr = r * r;
    const dot = (cx, cy) => {
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(MW - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(MH - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= rr) m[y * MW + x] = 1;
      }
    };
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / PX));
      for (let k = 1; k <= n; k++) {
        dot((ax + (bx - ax) * k / n) / PX + PAD, (ay + (by - ay) * k / n) / PX + PAD);
      }
    }
  }

  function fillLoops(m, loops) {
    for (let y = 0; y < MH; y++) {
      const yy = (y + 0.5 - PAD) * PX, xs = [];
      for (const lp of loops) for (let i = 0; i < lp.length; i++) {
        const a = lp[i], b = lp[(i + 1) % lp.length];
        if ((a[1] <= yy) !== (b[1] <= yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = Math.max(0, Math.round(xs[i] / PX + PAD)), x1 = Math.min(MW, Math.round(xs[i + 1] / PX + PAD));
        for (let x = x0; x < x1; x++) m[y * MW + x] = 1;
      }
    }
  }

  function inkMask(items) {
    const m = new Uint8Array(MW * MH);
    for (const it of items) {
      if (it.t === 'stroke') stampStroke(m, it.pts, Math.max(it.w / 2 / PX, 1.2));
      else if (it.t === 'fill') fillLoops(m, it.loops);
      else if (it.t === 'eye') stampStroke(m, [[it.x, it.y]], it.r / PX);
    }
    return m;
  }

  // (sx, sy)에서 비어 있는 칸을 따라 번져 나간다.
  function flood(m, sx, sy) {
    const out = new Uint8Array(MW * MH);
    const s = sy * MW + sx;
    if (m[s]) return out;
    const st = [s];
    out[s] = 1;
    while (st.length) {
      const i = st.pop(), x = i % MW, y = (i / MW) | 0;
      if (x > 0 && !m[i - 1] && !out[i - 1]) { out[i - 1] = 1; st.push(i - 1); }
      if (x < MW - 1 && !m[i + 1] && !out[i + 1]) { out[i + 1] = 1; st.push(i + 1); }
      if (y > 0 && !m[i - MW] && !out[i - MW]) { out[i - MW] = 1; st.push(i - MW); }
      if (y < MH - 1 && !m[i + MW] && !out[i + MW]) { out[i + MW] = 1; st.push(i + MW); }
    }
    return out;
  }

  // 선으로 둘러싸인 안쪽까지 채운 몸 전체
  function solidMask(ink) {
    const o = flood(ink, 0, 0), m = new Uint8Array(ink.length);
    for (let i = 0; i < m.length; i++) m[i] = o[i] ? 0 : 1;
    return m;
  }

  function dilate(m, r) {
    const out = new Uint8Array(m.length), R = Math.ceil(r), off = [];
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= r * r) off.push([x, y]);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (!m[y * MW + x]) continue;
      const edge = !x || !y || x === MW - 1 || y === MH - 1 ||
        !m[y * MW + x - 1] || !m[y * MW + x + 1] || !m[(y - 1) * MW + x] || !m[(y + 1) * MW + x];
      if (!edge) { out[y * MW + x] = 1; continue; }
      for (const [dx, dy] of off) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < MW && Y < MH) out[Y * MW + X] = 1;
      }
    }
    return out;
  }

  // 마스크 테두리를 따라가며 부드러운 닫힌 선으로 바꾼다.
  function contours(m, minLen) {
    const at = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && m[y * MW + x];
    const next = new Map(), W1 = MW + 1;
    const add = (ax, ay, bx, by) => {
      const k = ay * W1 + ax, v = by * W1 + bx;
      if (next.has(k)) next.get(k).push(v); else next.set(k, [v]);
    };
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const start of next.keys()) {
      while (next.get(start).length) {
        let lp = [], k = start;
        do {
          lp.push([k % W1, (k / W1) | 0]);
          k = next.get(k).pop();
        } while (k !== start && k !== undefined);
        if (lp.length < (minLen || 12)) continue;
        for (let pass = 0; pass < 3; pass++) {
          lp = lp.map((p, i) => {
            const a = lp[(i + lp.length - 1) % lp.length], b = lp[(i + 1) % lp.length];
            return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
          });
        }
        lp = lp.filter((_, i) => i % 2 === 0);
        loops.push(lp.map(p => [(p[0] - PAD) * PX, (p[1] - PAD) * PX]));
      }
    }
    return loops;
  }

  // ───────────── 마스크 → 몸 ─────────────
  function cellsAt(solid, box, h) {
    const cols = Math.max(1, Math.ceil((box.x1 - box.x0) / h - 0.15));
    const rows = Math.max(1, Math.ceil((box.y1 - box.y0) / h - 0.15));
    const ox = (box.x0 + box.x1) / 2 - cols * h / 2, oy = box.y1 - rows * h;
    const cov = new Float64Array(cols * rows);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (!solid[y * MW + x]) continue;
      const c = Math.floor((x + 0.5 - ox) / h), r = Math.floor((y + 0.5 - oy) / h);
      if (c >= 0 && r >= 0 && c < cols && r < rows) cov[r * cols + c] += 1 / (h * h);
    }
    const on = new Uint8Array(cols * rows);
    let n = 0;
    for (let i = 0; i < on.length; i++) if (cov[i] > 0.27) { on[i] = 1; n++; }
    return { cols, rows, ox, oy, cov, on, n, h };
  }

  function components(g) {
    const id = new Int32Array(g.on.length).fill(-1);
    let k = 0;
    for (let i = 0; i < id.length; i++) {
      if (!g.on[i] || id[i] >= 0) continue;
      const st = [i];
      id[i] = k;
      while (st.length) {
        const c = st.pop();
        for (const j of neighbors(g, c)) if (g.on[j] && id[j] < 0) { id[j] = k; st.push(j); }
      }
      k++;
    }
    return { id, k };
  }
  function neighbors(g, c) {
    const x = c % g.cols, y = (c / g.cols) | 0, o = [];
    if (x > 0) o.push(c - 1);
    if (x < g.cols - 1) o.push(c + 1);
    if (y > 0) o.push(c - g.cols);
    if (y < g.rows - 1) o.push(c + g.cols);
    return o;
  }

  // 떨어진 조각은 가장 가까운 길로 이어 붙여서 한 몸으로 만든다.
  function connect(g) {
    for (;;) {
      const { id, k } = components(g);
      if (k <= 1) return;
      const dist = new Float64Array(id.length).fill(1e9), from = new Int32Array(id.length).fill(-1), done = new Uint8Array(id.length);
      for (let i = 0; i < id.length; i++) if (id[i] === 0) dist[i] = 0;
      let hit = -1;
      for (;;) {
        let b = -1;
        for (let i = 0; i < id.length; i++) if (!done[i] && dist[i] < 1e9 && (b < 0 || dist[i] < dist[b])) b = i;
        if (b < 0) break;
        done[b] = 1;
        if (id[b] > 0) { hit = b; break; }
        for (const j of neighbors(g, b)) {
          const d = dist[b] + (g.on[j] ? 0 : 1.2 - g.cov[j]);
          if (d < dist[j]) { dist[j] = d; from[j] = b; }
        }
      }
      if (hit < 0) return;
      for (let c = hit; c >= 0; c = from[c]) g.on[c] = 1;
    }
  }

  function buildBody(items) {
    const ink = inkMask(items), solid = solidMask(ink);
    let area = 0;
    const box = { x0: MW, y0: MH, x1: 0, y1: 0 };
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (solid[y * MW + x]) {
      area++;
      if (x < box.x0) box.x0 = x;
      if (y < box.y0) box.y0 = y;
      if (x + 1 > box.x1) box.x1 = x + 1;
      if (y + 1 > box.y1) box.y1 = y + 1;
    }
    const size = Math.max(box.x1 - box.x0, box.y1 - box.y0);
    if (area < 60 || size < 15) return null;

    let g = null;
    for (let h = Math.max(4, size / 24); h < size; h *= 1.04) {
      const t = cellsAt(solid, box, h);
      if (!t.n) continue;
      connect(t);
      let n = 0;
      for (const v of t.on) n += v;
      if (n <= MAX_CELLS) { g = t; break; }
    }
    if (!g) return null;
    const { cols, rows, on, h } = g;
    const s = BODY / size;           // 마스크 칸 → m
    const L = h * s;

    // 점
    const nodeId = new Map(), X = [], Y = [];
    const node = (c, r) => {
      const k = r * (cols + 1) + c;
      if (!nodeId.has(k)) {
        nodeId.set(k, X.length);
        X.push((c - cols / 2) * L);
        Y.push((rows - r) * L);
      }
      return nodeId.get(k);
    };
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (on[r * cols + c]) {
      cells.push({ c, r, n: [node(c, r), node(c + 1, r), node(c + 1, r + 1), node(c, r + 1)] });
    }
    const cellAt = new Map(cells.map((q, i) => [q.r * cols + q.c, i]));
    let low = Infinity;
    for (const v of Y) low = Math.min(low, v);
    for (let i = 0; i < Y.length; i++) Y[i] -= low;

    // 근육 묶음: 서로 멀리 떨어진 칸을 중심으로 골라 가까운 칸끼리 묶는다.
    const P = Math.max(3, Math.min(10, Math.round(cells.length / 4.5)));
    const bfs = src => {
      const d = new Int32Array(cells.length).fill(9999), q = [src];
      d[src] = 0;
      for (let qi = 0; qi < q.length; qi++) {
        for (const j of neighbors(g, cells[q[qi]].r * cols + cells[q[qi]].c)) {
          const k = cellAt.get(j);
          if (k !== undefined && d[k] === 9999) { d[k] = d[q[qi]] + 1; q.push(k); }
        }
      }
      return d;
    };
    const patch = new Int32Array(cells.length), best = new Int32Array(cells.length).fill(9999);
    let seed = 0;
    for (let i = 0; i < cells.length; i++) if (cells[i].r > cells[seed].r) seed = i;
    let P2 = 0;
    for (let p = 0; p < P; p++) {
      const d = bfs(seed);
      for (let i = 0; i < cells.length; i++) if (d[i] < best[i]) { best[i] = d[i]; patch[i] = p; }
      P2 = p + 1;
      let far = 0;
      for (let i = 0; i < cells.length; i++) if (best[i] > best[far]) far = i;
      if (best[far] === 0) break;
      seed = far;
    }

    // 용수철: 가로 / 세로 / 대각선
    const edges = new Map();
    const edge = (a, b, vertical, ci, side) => {
      const k = Math.min(a, b) * 10000 + Math.max(a, b);
      if (!edges.has(k)) edges.set(k, { a, b, vertical, cells: [], side: 0 });
      const e = edges.get(k);
      e.cells.push(ci);
      e.side += side;       // 안쪽 근육은 +1-1=0, 겉쪽 근육만 부호가 남는다
      return e;
    };
    cells.forEach((q, i) => {
      const [tl, tr, br, bl] = q.n;
      q.e = [edge(tl, tr, 0, i, 1), edge(bl, br, 0, i, -1), edge(tl, bl, 1, i, -1), edge(tr, br, 1, i, 1)];
    });
    const springs = [...edges.values()];
    springs.forEach((e, i) => { e.i = i; });
    cells.forEach((q, i) => {
      const [tl, tr, br, bl] = q.n;
      springs.push({ a: tl, b: br, diag: i }, { a: tr, b: bl, diag: i });
    });

    return {
      cols, rows, L, h, s, ox: g.ox, oy: g.oy, low, cells, patch, P: P2, springs,
      cellAt, x0: Float64Array.from(X), y0: Float64Array.from(Y), n: X.length, solid,
      dim: P2 * 8 + 1,
    };
  }

  // 그림 위의 점이 몸의 어느 칸에 붙어 있는지. 물리 결과로 다시 펴면 그림이 같이 휜다.
  function bind(body, x, y) {
    const gx = (x / PX + PAD - body.ox) / body.h, gy = (y / PX + PAD - body.oy) / body.h;
    let c = Math.floor(gx), r = Math.floor(gy), ci = body.cellAt.get(r * body.cols + c);
    if (c < 0 || c >= body.cols) ci = undefined;
    if (ci === undefined) {
      let bd = Infinity;
      body.cells.forEach((q, i) => {
        const dx = Math.max(q.c - gx, 0, gx - q.c - 1), dy = Math.max(q.r - gy, 0, gy - q.r - 1), d = dx * dx + dy * dy;
        if (d < bd) { bd = d; ci = i; }
      });
    }
    const q = body.cells[ci];
    return [ci, gx - q.c, gy - q.r];
  }

  // ───────────── 물리 ─────────────
  // 근육이 늘고 주는 최대 비율 / 유전자 1의 힘 / 기본 박자(Hz) / 공기 저항.
  // 더 세면 걷는 게 아니라 튀어 다니고, 더 약하면 애벌레가 거의 못 움직인다.
  const AMP = 0.19, GS = 0.057, F0 = 1.05, DR = 0.9965;
  class Runner {
    constructor(body, genome, world, opt) {
      this.body = body;
      this.world = WORLDS[world] || WORLDS.field;
      const n = body.n;
      this.x = Float64Array.from(body.x0); this.y = Float64Array.from(body.y0);
      this.px = new Float64Array(n); this.py = new Float64Array(n);
      this.vx = new Float64Array(n); this.vy = new Float64Array(n);
      this.t = 0;
      this.bump = (opt && opt.bump) || null;    // 경기용 울퉁불퉁함
      this.impact = 0;
      this.power = 1;                           // 결승선을 지나면 0으로 줄인다
      const S = body.springs, m = S.length;
      this.a = new Int32Array(m); this.b = new Int32Array(m);
      this.l0 = new Float64Array(m); this.as = new Float64Array(m); this.ac = new Float64Array(m); this.k = new Float64Array(m);
      this.setGenome(genome);
      let cx = 0;
      for (let i = 0; i < n; i++) cx += this.x[i];
      this.cx0 = cx / n;
      this.mass = n;
    }
    // 유전자: 묶음마다 (가로, 세로, 세로휨, 가로휨) × (sin, cos), 맨 끝은 박자
    setGenome(g) {
      const { body } = this, S = body.springs, P = body.P;
      const f = F0 + 0.4 * Math.tanh(g ? g[P * 8] * 0.5 : 0);
      this.w = TAU * f;
      const gene = (ci, ch, k) => (g ? g[body.patch[ci] * 8 + ch * 2 + k] : 0) * GS;
      S.forEach((e, i) => {
        this.a[i] = e.a; this.b[i] = e.b;
        this.l0[i] = Math.hypot(body.x0[e.a] - body.x0[e.b], body.y0[e.a] - body.y0[e.b]);
        let as = 0, ac = 0;
        if (e.diag !== undefined) {
          for (const q of body.cells[e.diag].e) { as += this.as[q.i] / 4; ac += this.ac[q.i] / 4; }
          this.k[i] = 0.55;
        } else {
          for (const ci of e.cells) {
            const u = e.vertical ? 1 : 0, w = e.vertical ? 2 : 3;
            as += (gene(ci, u, 0) + e.side * 1.5 * gene(ci, w, 0)) / e.cells.length;
            ac += (gene(ci, u, 1) + e.side * 1.5 * gene(ci, w, 1)) / e.cells.length;
          }
          const mag = Math.hypot(as, ac);
          if (mag > AMP) { as *= AMP / mag; ac *= AMP / mag; }
          this.k[i] = 0.75;
        }
        this.as[i] = as; this.ac[i] = ac;
      });
    }
    ground(x) { return this.world.h(x) + (this.bump ? this.bump(x) : 0); }
    step() {
      const { x, y, px, py, vx, vy, a, b, l0, as, ac, k, world } = this, n = x.length;
      const g = world.g * DT, mu = world.mu, drag = DR;
      for (let i = 0; i < n; i++) {
        vy[i] -= g;
        px[i] = x[i]; py[i] = y[i];
        x[i] += vx[i] * DT; y[i] += vy[i] * DT;
      }
      const ramp = (this.t < 0.5 ? this.t * 2 : 1) * this.power, ph = this.w * this.t;
      const s = sin(ph) * ramp, c = cos(ph) * ramp;
      for (let i = 0; i < a.length; i++) {
        const p = a[i], q = b[i], dx = x[q] - x[p], dy = y[q] - y[p];
        const d = Math.sqrt(dx * dx + dy * dy) || 1e-9;
        const f = k[i] * 0.5 * (d - l0[i] * (1 + as[i] * s + ac[i] * c)) / d;
        x[p] += dx * f; y[p] += dy * f; x[q] -= dx * f; y[q] -= dy * f;
      }
      // 뒤집히려는 칸은 밀어서 편다
      const cells = this.body.cells, A0 = this.body.L * this.body.L;
      for (let i = 0; i < cells.length; i++) {
        const q = cells[i].n, p0 = q[0], p1 = q[1], p2 = q[2], p3 = q[3];
        const ax = x[p2] - x[p0], ay = y[p2] - y[p0], bx = x[p3] - x[p1], by = y[p3] - y[p1];
        const area = -0.5 * (ax * by - ay * bx);
        if (area < 0.35 * A0) {
          const L2 = ax * ax + ay * ay + bx * bx + by * by + 1e-9;
          const lam = 0.5 * (0.35 * A0 - area) / L2 * 2;
          x[p0] += lam * by * 0.5; y[p0] -= lam * bx * 0.5; x[p2] -= lam * by * 0.5; y[p2] += lam * bx * 0.5;
          x[p1] -= lam * ay * 0.5; y[p1] += lam * ax * 0.5; x[p3] += lam * ay * 0.5; y[p3] -= lam * ax * 0.5;
        }
      }
      let hit = 0;
      for (let i = 0; i < n; i++) {
        const gy = this.ground(x[i]);
        if (y[i] < gy) {
          const sl = world.s(x[i]), il = 1 / Math.sqrt(1 + sl * sl), nx = -sl * il, ny = il;
          const pen = (gy - y[i]) * ny;
          if (pen > hit) hit = pen;
          x[i] += nx * pen; y[i] += ny * pen;
          const tx = ny, ty = -nx;
          let sd = (x[i] - px[i]) * tx + (y[i] - py[i]) * ty;
          const lim = mu * pen;
          if (sd > lim) sd = lim; else if (sd < -lim) sd = -lim;
          x[i] -= tx * sd; y[i] -= ty * sd;
        }
        vx[i] = (x[i] - px[i]) / DT * drag; vy[i] = (y[i] - py[i]) / DT * drag;
      }
      this.impact = Math.max(this.impact * 0.97, hit / DT);
      this.t += DT;
    }
    com() {
      let sx = 0, sy = 0;
      const n = this.x.length;
      for (let i = 0; i < n; i++) { sx += this.x[i]; sy += this.y[i]; }
      return [sx / n, sy / n];
    }
    dist() { return this.com()[0] - this.cx0; }
  }

  function evaluate(body, genome, world) {
    const r = new Runner(body, genome, world), n = Math.round(TRIAL / DT);
    for (let i = 0; i < n; i++) r.step();
    const d = r.dist();
    return d === d && Math.abs(d) < 200 ? d : -100;
  }

  // ───────────── 경기 ─────────────
  // 경기 땅은 매번 1~3cm쯤 다르게 울퉁불퉁하다. r: 0~1 난수 함수
  function bumpOf(r) {
    const a = r() * TAU, b = r() * TAU, c = r() * TAU;
    return x => (x < 1.5 ? 0 : 0.006 * (3 + sin(3.1 * x + a) + sin(5.3 * x + b) + sin(8.7 * x + c)) * Math.min(1, x - 1.5));
  }
  // 20m를 몇 초에 가나. 못 가면 남은 거리만큼 벌점
  function time20(body, genome, world, bump, max) {
    const r = new Runner(body, genome, world, { bump });
    while (r.t < max) {
      for (let i = 0; i < 24; i++) r.step();
      if (r.dist() >= 20) return r.t;
    }
    return max + Math.max(0, 20 - r.dist()) * 2;
  }
  // 예선: 서로 다른 땅 세 곳에서 20m씩. 작을수록 믿을 만하다.
  function heat(body, genome, world) {
    let s = 0;
    for (let k = 0; k < 3; k++) s += time20(body, genome, world, bumpOf(rng(900 + k)), 30);
    return -s;
  }

  // ───────────── 진화 ─────────────
  // 한 세대: 여럿을 뛰게 하고, 잘 뛴 쪽만 골라 섞고, 조금씩 바꿔서 다음 세대를 만든다.
  // 바꾸는 폭은 유전자마다 따로 조절한다(sep-CMA-ES, Ros & Hansen 2008).
  class Evolution {
    constructor(dim, seed, lambda) {
      this.dim = dim; this.r = rng(seed); this.lam = lambda || 48; this.gen = 0;
      this.sigma = 0.6;
      this.m = new Float64Array(dim); this.C = new Float64Array(dim).fill(1);
      this.pc = new Float64Array(dim); this.ps = new Float64Array(dim);
      const mu = this.lam >> 2;
      this.wt = Array.from({ length: mu }, (_, i) => Math.log(mu + 0.5) - Math.log(i + 1));
      const sum = this.wt.reduce((p, q) => p + q, 0);
      this.wt = this.wt.map(w => w / sum);
      const me = 1 / this.wt.reduce((p, w) => p + w * w, 0), N = dim;
      this.me = me;
      this.cs = (me + 2) / (N + me + 5);
      this.ds = 1 + 2 * Math.max(0, Math.sqrt((me - 1) / (N + 1)) - 1) + this.cs;
      this.cc = (4 + me / N) / (N + 4 + 2 * me / N);
      const k = (N + 2) / 3;
      this.c1 = Math.min(0.5, k * 2 / ((N + 1.3) * (N + 1.3) + me));
      this.cm = Math.min(1 - this.c1, k * 2 * (me - 2 + 1 / me) / ((N + 2) * (N + 2) + me));
      this.chi = Math.sqrt(N) * (1 - 1 / (4 * N) + 1 / (21 * N * N));
      this.best = null; this.bestF = -Infinity;
    }
    ask() {
      this.pop = Array.from({ length: this.lam }, () => {
        const g = new Float64Array(this.dim);
        for (let i = 0; i < this.dim; i++) g[i] = this.m[i] + this.sigma * Math.sqrt(this.C[i]) * this.r.gauss();
        return g;
      });
      // 지금까지의 1등은 그대로 한 번 더 뛴다
      if (this.best && this.gen % 5 === 0) this.pop[0] = Float64Array.from(this.best);
      return this.pop;
    }
    tell(fit) {
      const N = this.dim, ord = fit.map((_, i) => i).sort((p, q) => fit[q] - fit[p]);
      this.order = ord;
      if (fit[ord[0]] > this.bestF) { this.bestF = fit[ord[0]]; this.best = Float64Array.from(this.pop[ord[0]]); }
      const old = Float64Array.from(this.m);
      this.m.fill(0);
      this.wt.forEach((w, j) => { const g = this.pop[ord[j]]; for (let i = 0; i < N; i++) this.m[i] += w * g[i]; });
      let ps2 = 0;
      for (let i = 0; i < N; i++) {
        const y = (this.m[i] - old[i]) / this.sigma;
        this.ps[i] = (1 - this.cs) * this.ps[i] + Math.sqrt(this.cs * (2 - this.cs) * this.me) * y / Math.sqrt(this.C[i]);
        this.pc[i] = (1 - this.cc) * this.pc[i] + Math.sqrt(this.cc * (2 - this.cc) * this.me) * y;
        ps2 += this.ps[i] * this.ps[i];
      }
      for (let i = 0; i < N; i++) {
        let s = 0;
        this.wt.forEach((w, j) => { const y = (this.pop[ord[j]][i] - old[i]) / this.sigma; s += w * y * y; });
        this.C[i] = (1 - this.c1 - this.cm) * this.C[i] + this.c1 * this.pc[i] * this.pc[i] + this.cm * s;
      }
      this.sigma *= Math.exp(Math.min(1, this.cs / this.ds * (Math.sqrt(ps2) / this.chi - 1)));
      this.sigma = Math.max(0.03, Math.min(1.5, this.sigma));
      this.gen++;
    }
  }

  return {
    PAPER, PX, PAD, MW, MH, DT, TRIAL, BODY, WORLDS, rng, sin,
    inkMask, solidMask, flood, dilate, contours, fillLoops, buildBody, bind, Runner, evaluate, heat, bumpOf, time20, Evolution,
  };
}

if (typeof module !== 'undefined') module.exports = KkumteulEngine;
