/* 종이: 펜, 채우기, 눈알, 지우개 */
const Paper = (() => {
  const cv = document.getElementById('paper'), ctx = cv.getContext('2d');
  const { w: PW, h: PH } = E.PAPER;
  let items = [], undo = [], cur = null, word = '';
  const P = { tool: 'pen', color: '#1f2747', size: 22, onChange: null, onSay: null };
  const r1 = v => Math.round(v * 10) / 10;

  function draw() {
    const d = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth;
    if (!W) return;
    const w = Math.round(W * d), h = Math.round(W * PH / PW * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.setTransform(w / PW, 0, 0, w / PW, 0, 0);
    Skin.drawFlat(ctx, cur ? [...items, cur] : items);
  }
  function commit(next) { undo.push(items); if (undo.length > 60) undo.shift(); items = next; draw(); if (P.onChange) P.onChange(items); }
  const pos = e => { const b = cv.getBoundingClientRect(); return [r1((e.clientX - b.left) / b.width * PW), r1((e.clientY - b.top) / b.height * PH)]; };

  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function inside(p, loops) {
    let c = false;
    for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const a = l[i], b = l[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function hit(p) {
    const order = { fill: 0, stroke: 1, eye: 2 };
    let best = -1;
    items.forEach((it, i) => {
      let on = false;
      if (it.t === 'eye') on = Math.hypot(p[0] - it.x, p[1] - it.y) < it.r + 6;
      else if (it.t === 'fill') on = inside(p, it.loops);
      else on = it.pts.some((q, k) => segDist(p, it.pts[Math.max(0, k - 1)], q) < it.w / 2 + 8);
      if (on && (best < 0 || order[it.t] >= order[items[best].t])) best = i;
    });
    return best;
  }

  function bucket(p) {
    const k = hit(p);
    if (k >= 0 && items[k].t !== 'eye') { commit(items.map((it, i) => (i === k ? { ...it, color: P.color } : it))); return; }
    const mask = E.inkMask(items.filter(i => i.t === 'stroke'));
    const x = Math.floor(p[0] / E.PX) + E.PAD, y = Math.floor(p[1] / E.PX) + E.PAD;
    const area = E.flood(mask, x, y);
    if (area[0] || !area[y * E.MW + x]) { P.onSay('선으로 빈틈없이 둘러싼 곳을 눌러 주세요.'); return; }
    const loops = E.contours(E.dilate(area, 1.5), 8).map(l => l.map(q => q.map(r1)));
    commit([...items, { t: 'fill', color: P.color, loops }]);
  }

  let erased = false;
  cv.addEventListener('pointerdown', e => {
    if (e.button) return;
    const p = pos(e);
    cv.setPointerCapture(e.pointerId);
    if (P.tool === 'pen') { cur = { t: 'stroke', w: P.size, color: P.color, pts: [p] }; draw(); if (P.onDown) P.onDown(); }
    else if (P.tool === 'eye') commit([...items, { t: 'eye', x: p[0], y: p[1], r: 10 + P.size * 0.5 }]);
    else if (P.tool === 'fill') bucket(p);
    else { erased = true; rub(p); }
  });
  const rub = p => { const k = hit(p); if (k >= 0) commit(items.filter((_, i) => i !== k)); };
  cv.addEventListener('pointermove', e => {
    if (cur) {
      for (const q of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) {
        const p = pos(q), l = cur.pts[cur.pts.length - 1];
        if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 4) cur.pts.push(p);
      }
      draw();
    } else if (erased && e.buttons) rub(pos(e));
  });
  const up = () => { erased = false; if (cur) { const c = cur; cur = null; commit([...items, c]); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  new ResizeObserver(draw).observe(cv);

  // 글자를 큰 붓으로 쓰고 테두리를 따서 그림으로 바꾼다
  function write(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = E.MW; c.height = E.MH;
    const font = s => `900 ${s}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
    let s = 150;
    g.font = font(s);
    s = Math.min(150, s * 215 / g.measureText(text).width);
    g.font = font(s); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = s * 0.05;
    g.fillText(text, E.MW / 2, E.MH / 2); g.strokeText(text, E.MW / 2, E.MH / 2);
    const px = g.getImageData(0, 0, E.MW, E.MH).data, m = new Uint8Array(E.MW * E.MH);
    let x1 = 0, y0 = E.MH;
    for (let i = 0; i < m.length; i++) if (px[i * 4 + 3] > 120) { m[i] = 1; x1 = Math.max(x1, i % E.MW); y0 = Math.min(y0, (i / E.MW) | 0); }
    const loops = E.contours(m, 8).map(l => l.map(q => q.map(r1)));
    if (!loops.length) return false;
    const last = g.measureText([...text].pop()).width, r = Math.max(10, s * E.PX * 0.065);
    const ex = (x1 - last * 0.42 - E.PAD) * E.PX, ey = (y0 - E.PAD) * E.PX + r * 0.9;
    commit([{ t: 'fill', color: P.color, loops }, { t: 'eye', x: r1(ex - r * 1.1), y: r1(ey), r: r1(r) }, { t: 'eye', x: r1(ex + r * 1.1), y: r1(ey), r: r1(r) }]);
    return true;
  }

  Object.defineProperty(P, 'items', { get: () => items });
  return Object.assign(P, {
    draw, write,
    set(next) { commit(next); },
    undo() { if (undo.length) { items = undo.pop(); draw(); P.onChange(items); } },
    flip() {
      const f = q => [r1(PW - q[0]), q[1]];
      commit(items.map(i => (i.t === 'eye' ? { ...i, x: r1(PW - i.x) } : i.t === 'fill' ? { ...i, loops: i.loops.map(l => l.map(f)) } : { ...i, pts: i.pts.map(f) })));
    },
  });
})();
