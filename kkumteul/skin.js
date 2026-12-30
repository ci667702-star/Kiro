/* 그림을 그리는 법: 종이 위에 납작하게, 또는 움직이는 몸에 붙여서 */
const E = KkumteulEngine();

const Skin = (() => {
  const INK = '#1f2747';

  // 긴 직선도 휠 수 있게 잘게 나눈다
  function subdivide(pts, step, close) {
    const out = [];
    const n = close ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    if (!close) out.push(pts[pts.length - 1]);
    return out;
  }

  function trace(ctx, p, n, close) {
    if (n < 2) { ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + 0.01, p[1]); return; }
    ctx.moveTo(p[0], p[1]);
    for (let i = 1; i < n; i++) ctx.lineTo(p[i * 2], p[i * 2 + 1]);
    if (close) ctx.closePath();
  }

  function eyeball(ctx, x, y, r, px, py) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.2); ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + px * r, y + py * r, r * 0.5, 0, 7);
    ctx.fillStyle = INK; ctx.fill();
  }

  // 종이 위의 평면 그림
  function drawFlat(ctx, items) {
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const it of items) if (it.t === 'fill') {
      ctx.beginPath();
      for (const lp of it.loops) trace(ctx, lp.flat(), lp.length, true);
      ctx.fillStyle = it.color; ctx.fill('evenodd');
    }
    for (const it of items) if (it.t === 'stroke') {
      ctx.beginPath(); trace(ctx, it.pts.flat(), it.pts.length);
      ctx.strokeStyle = it.color; ctx.lineWidth = it.w; ctx.stroke();
    }
    for (const it of items) if (it.t === 'eye') eyeball(ctx, it.x, it.y, it.r, 0.15, 0.28);
  }

  function bounds(items) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const add = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    for (const it of items) {
      if (it.t === 'stroke') it.pts.forEach(p => add(p[0], p[1], it.w / 2));
      else if (it.t === 'fill') it.loops.forEach(l => l.forEach(p => add(p[0], p[1], 0)));
      else add(it.x, it.y, it.r);
    }
    return { x0, y0, x1, y1 };
  }

  function thumb(canvas, items) {
    const d = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth || 96, h = canvas.clientHeight || 72;
    canvas.width = w * d; canvas.height = h * d;
    const b = bounds(items), s = Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0)) * 0.9, c = canvas.getContext('2d');
    c.setTransform(s * d, 0, 0, s * d, d * (w / 2 - s * (b.x0 + b.x1) / 2), d * (h / 2 - s * (b.y0 + b.y1) / 2));
    drawFlat(c, items);
  }

  // 몸에 붙인 그림
  class Doodle {
    constructor(items) {
      this.items = items;
      this.body = E.buildBody(items);
      if (!this.body) return;
      const b = this.body;
      this.unit = b.s / E.PX;                       // 그림 1단위 = 몇 m
      const bindAll = pts => {
        const n = pts.length, ci = new Int32Array(n), uv = new Float32Array(n * 2);
        pts.forEach((p, i) => { const q = E.bind(b, p[0], p[1]); ci[i] = q[0]; uv[i * 2] = q[1]; uv[i * 2 + 1] = q[2]; });
        return { n, ci, uv, out: new Float32Array(n * 2) };
      };
      this.outline = E.contours(E.dilate(b.solid, 2.6), 30).map(bindAll);
      this.fills = items.filter(i => i.t === 'fill').map(i => ({ color: i.color, loops: i.loops.map(l => bindAll(subdivide(l, 14, true))) }));
      this.strokes = items.filter(i => i.t === 'stroke').map(i => ({ color: i.color, w: i.w, p: bindAll(subdivide(i.pts, 14)) }));
      this.eyes = items.filter(i => i.t === 'eye').map(i => ({ r: i.r, p: bindAll([[i.x, i.y]]) }));
    }
    newEyes() { return this.eyes.map(() => ({ x: 0, y: 0.3, vx: 0, vy: 0, lx: null, ly: null, lvx: 0, lvy: 0 })); }

    place(p, run, cam) {
      const { cells } = this.body, { x, y } = run, o = p.out;
      for (let i = 0; i < p.n; i++) {
        const c = cells[p.ci[i]].n, u = p.uv[i * 2], v = p.uv[i * 2 + 1];
        const a = (1 - v) * (1 - u), b = (1 - v) * u, d = v * u, e = v * (1 - u);
        o[i * 2] = cam.X(a * x[c[0]] + b * x[c[1]] + d * x[c[2]] + e * x[c[3]]);
        o[i * 2 + 1] = cam.Y(a * y[c[0]] + b * y[c[1]] + d * y[c[2]] + e * y[c[3]]);
      }
      return o;
    }

    draw(ctx, run, cam, eyes, opt) {
      const o = opt || {}, lw = this.unit * cam.s;
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const l of this.outline) trace(ctx, this.place(l, run, cam), l.n, true);
      if (o.ghost) {
        // 같은 세대의 다른 도전자: 실루엣만
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fill();
        ctx.strokeStyle = 'rgba(31,39,71,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.strokeStyle = 'rgba(31,39,71,.28)'; ctx.lineWidth = 1; ctx.stroke();
        if (o.muscle) ctx.globalAlpha = 0.25;
        for (const f of this.fills) {
          ctx.beginPath();
          for (const l of f.loops) trace(ctx, this.place(l, run, cam), l.n, true);
          ctx.fillStyle = f.color; ctx.fill('evenodd');
        }
        for (const s of this.strokes) {
          ctx.beginPath(); trace(ctx, this.place(s.p, run, cam), s.p.n);
          ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(1, s.w * lw); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (o.muscle) this.drawMuscle(ctx, run, cam);
      }
      this.eyes.forEach((e, i) => {
        const p = this.place(e.p, run, cam), st = eyes && eyes[i];
        if (o.ghost) ctx.globalAlpha = 0.6;
        eyeball(ctx, p[0], p[1], e.r * lw, st ? st.x : 0, st ? st.y : 0.3);
      });
      ctx.restore();
    }

    // 빨강 = 줄어드는 근육, 파랑 = 늘어나는 근육
    drawMuscle(ctx, run, cam) {
      const S = this.body.springs, s = E.sin(run.w * run.t), c = E.sin(run.w * run.t + Math.PI / 2);
      for (let i = 0; i < S.length; i++) {
        if (S[i].diag !== undefined) continue;
        const v = run.as[i] * s + run.ac[i] * c, k = Math.min(1, Math.abs(v) / 0.16);
        ctx.beginPath();
        ctx.moveTo(cam.X(run.x[S[i].a]), cam.Y(run.y[S[i].a])); ctx.lineTo(cam.X(run.x[S[i].b]), cam.Y(run.y[S[i].b]));
        ctx.strokeStyle = v < 0 ? `rgba(214,40,57,${0.25 + 0.75 * k})` : `rgba(29,95,196,${0.25 + 0.75 * k})`;
        ctx.lineWidth = (1 + 4 * k) * cam.s / 90; ctx.stroke();
      }
    }

    // 눈알 스티커의 검은자는 몸이 흔들리는 대로 굴러다닌다
    stepEyes(eyes, run, dt) {
      if (dt <= 0) return;
      const id = { X: v => v, Y: v => v };
      this.eyes.forEach((e, i) => {
        const p = this.place(e.p, run, id), s = eyes[i];
        if (s.lx === null) { s.lx = p[0]; s.ly = p[1]; return; }
        const vx = (p[0] - s.lx) / dt, vy = (p[1] - s.ly) / dt;
        s.vx += -(vx - s.lvx) * 3.2; s.vy += (vy - s.lvy) * 3.2 + 26 * dt;
        s.lx = p[0]; s.ly = p[1]; s.lvx = vx; s.lvy = vy;
        const f = Math.exp(-3 * dt);
        s.vx *= f; s.vy *= f;
        s.x += s.vx * dt; s.y += s.vy * dt;
        const d = Math.hypot(s.x, s.y), m = 0.42;
        if (d > m) {
          const nx = s.x / d, ny = s.y / d, vn = s.vx * nx + s.vy * ny;
          s.x = nx * m; s.y = ny * m;
          if (vn > 0) { s.vx -= 1.5 * vn * nx; s.vy -= 1.5 * vn * ny; }
        }
      });
    }
  }

  return { INK, drawFlat, thumb, bounds, Doodle };
})();
