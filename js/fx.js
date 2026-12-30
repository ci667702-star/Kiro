(function (WX) {
  'use strict';
  // 수묵 산수 배경(절차적 생성) + 먹 튀김/검광 파티클
  const THEMES = {
    title: { sky: ['#f4ecd9', '#e6d8bb'], sun: { x: 0.74, y: 0.26, r: 0.075, c: 'rgba(170,35,28,0.88)' }, ink: [28, 24, 20], petal: [222, 120, 140], petals: 26, mist: 0.55, birds: true },
    act1: { sky: ['#f1e9d6', '#ddd0b2'], sun: { x: 0.18, y: 0.22, r: 0.05, c: 'rgba(196,92,60,0.6)' }, ink: [30, 28, 24], petal: [231, 150, 168], petals: 30, mist: 0.5, birds: true },
    act2: { sky: ['#ead2bf', '#b98575'], sun: { x: 0.68, y: 0.3, r: 0.11, c: 'rgba(150,22,18,0.75)' }, ink: [48, 18, 16], petal: [160, 30, 26], petals: 36, mist: 0.35, birds: true },
    act3: { sky: ['#aaa2a6', '#4d4650'], sun: { x: 0.5, y: 0.2, r: 0.06, c: 'rgba(235,230,225,0.55)' }, ink: [16, 12, 20], petal: [235, 232, 238], petals: 70, mist: 0.3, birds: false, snow: true },
    victory: { sky: ['#f7eed5', '#e8cf95'], sun: { x: 0.5, y: 0.28, r: 0.13, c: 'rgba(200,150,40,0.7)' }, ink: [40, 30, 20], petal: [230, 120, 130], petals: 60, mist: 0.6, birds: true },
    death: { sky: ['#5a5050', '#1e1a1a'], sun: { x: 0.3, y: 0.25, r: 0.05, c: 'rgba(160,30,25,0.5)' }, ink: [8, 6, 6], petal: [140, 20, 20], petals: 40, mist: 0.15, birds: false }
  };
  const FX = WX.FX = {
    theme: 'title', parts: [], petals: [], birds: [], mists: [], shake: 0,
    init() {
      this.bg = document.getElementById('bg'); this.bctx = this.bg.getContext('2d');
      this.fx = document.getElementById('fx'); this.fctx = this.fx.getContext('2d');
      this.off = document.createElement('canvas');
      window.addEventListener('resize', () => this.resize());
      this.resize();
      let last = performance.now();
      const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; this.frame(dt); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    },
    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.W = window.innerWidth; this.H = window.innerHeight; this.dpr = dpr;
      for (const c of [this.bg, this.fx, this.off]) { c.width = this.W * dpr; c.height = this.H * dpr; }
      this.bctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.paint();
    },
    setTheme(t) { if (!THEMES[t] || t === this.theme && this.painted) return; this.theme = t; this.paint(); },
    paint() {
      const T = THEMES[this.theme], W = this.W, H = this.H, c = this.off.getContext('2d');
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]);
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      // 종이 결
      for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${T.ink.join(',')},${Math.random() * 0.03})`; c.fillRect(Math.random() * W, Math.random() * H, Math.random() * 2 + 0.5, Math.random() * 6 + 1); }
      // 해/달
      const s = T.sun, R = s.r * Math.min(W, H) * 1.6;
      c.fillStyle = s.c; c.beginPath(); c.arc(s.x * W, s.y * H, R, 0, Math.PI * 2); c.fill();
      // 산 능선 (중점 변위)
      const layers = 6;
      for (let L = 0; L < layers; L++) {
        const k = L / (layers - 1);
        const baseY = H * (0.42 + k * 0.4), amp = H * (0.22 - k * 0.1);
        const pts = this.ridge(W, 9, 0.55 + k * 0.1);
        const a = 0.12 + k * 0.6;
        c.beginPath(); c.moveTo(0, H);
        pts.forEach((v, i) => c.lineTo(i / (pts.length - 1) * W, baseY - v * amp));
        c.lineTo(W, H); c.closePath();
        const gr = c.createLinearGradient(0, baseY - amp, 0, baseY + H * 0.18);
        gr.addColorStop(0, `rgba(${T.ink.join(',')},${a})`); gr.addColorStop(0.55, `rgba(${T.ink.join(',')},${a * 0.45})`); gr.addColorStop(1, `rgba(${T.ink.join(',')},0)`);
        c.fillStyle = gr; c.fill();
        // 준법(皴法) 느낌의 잔선
        c.strokeStyle = `rgba(${T.ink.join(',')},${a * 0.5})`; c.lineWidth = 0.8;
        for (let j = 0; j < 40; j++) { const i = Math.floor(Math.random() * pts.length); const x = i / (pts.length - 1) * W, y = baseY - pts[i] * amp; c.beginPath(); c.moveTo(x, y + 4); c.quadraticCurveTo(x + 6, y + 20, x - 4 + Math.random() * 8, y + 30 + Math.random() * 40); c.stroke(); }
        // 안개 띠
        const mg = c.createLinearGradient(0, baseY - 10, 0, baseY + 60);
        mg.addColorStop(0, 'rgba(255,255,255,0)'); mg.addColorStop(0.5, `rgba(250,246,236,${T.mist * 0.35})`); mg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = mg; c.fillRect(0, baseY - 10, W, 70);
        if (L === layers - 2) this.pines(c, pts, W, baseY, amp, T);
      }
      this.painted = true;
      this.petals = []; for (let i = 0; i < T.petals; i++) this.petals.push(this.newPetal(true));
      this.birds = T.birds ? Array.from({ length: 5 }, (_, i) => ({ x: -100 - i * 40, y: H * (0.18 + Math.random() * 0.1) + i * 8, s: 22 + Math.random() * 8, p: Math.random() * 6 })) : [];
      this.mists = Array.from({ length: 5 }, () => ({ x: Math.random() * W, y: H * (0.45 + Math.random() * 0.4), r: 200 + Math.random() * 300, v: 6 + Math.random() * 10 }));
    },
    ridge(W, depth, rough) {
      let pts = [Math.random() * 0.4, Math.random() * 0.6 + 0.3];
      let disp = 0.9;
      for (let d = 0; d < depth; d++) {
        const np = [];
        for (let i = 0; i < pts.length - 1; i++) { np.push(pts[i]); np.push((pts[i] + pts[i + 1]) / 2 + (Math.random() - 0.5) * disp); }
        np.push(pts[pts.length - 1]); pts = np; disp *= rough;
      }
      const mn = Math.min(...pts), mx = Math.max(...pts);
      return pts.map(v => (v - mn) / (mx - mn || 1));
    },
    pines(c, pts, W, baseY, amp, T) {
      for (let k = 0; k < 7; k++) {
        const i = Math.floor(Math.random() * pts.length); const x = i / (pts.length - 1) * W, y = baseY - pts[i] * amp;
        const h = 30 + Math.random() * 40;
        c.strokeStyle = `rgba(${T.ink.join(',')},0.75)`; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y + 6); c.quadraticCurveTo(x + 6, y - h / 2, x + 2, y - h); c.stroke();
        c.fillStyle = `rgba(${T.ink.join(',')},0.7)`;
        for (let j = 0; j < 4; j++) { const yy = y - h * (0.4 + j * 0.18), w = 22 - j * 4; c.beginPath(); c.ellipse(x + 2 + (j % 2 ? 5 : -5), yy, w, 4, (j % 2 ? -0.15 : 0.15), 0, Math.PI * 2); c.fill(); }
      }
    },
    newPetal(any) {
      const T = THEMES[this.theme];
      return { x: Math.random() * this.W * 1.2, y: any ? Math.random() * this.H : -20, vx: -10 - Math.random() * 25, vy: 18 + Math.random() * 30, r: T.snow ? 1.2 + Math.random() * 2 : 3 + Math.random() * 3, a: Math.random() * 6, va: (Math.random() - 0.5) * 3, ph: Math.random() * 6 };
    },
    frame(dt) {
      const b = this.bctx, W = this.W, H = this.H, T = THEMES[this.theme];
      if (!this.painted) return;
      b.drawImage(this.off, 0, 0, W, H);
      // 흐르는 안개
      for (const m of this.mists) {
        m.x += m.v * dt; if (m.x - m.r > W) m.x = -m.r;
        const g = b.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
        g.addColorStop(0, `rgba(250,246,236,${T.mist * 0.22})`); g.addColorStop(1, 'rgba(250,246,236,0)');
        b.fillStyle = g; b.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      }
      // 새
      b.strokeStyle = `rgba(${T.ink.join(',')},0.7)`; b.lineWidth = 1.4;
      for (const bd of this.birds) {
        bd.x += 30 * dt; bd.p += dt * 6; if (bd.x > W + 60) { bd.x = -60; bd.y = H * (0.12 + Math.random() * 0.15); }
        const f = Math.sin(bd.p) * 4, s = bd.s * 0.35;
        b.beginPath(); b.moveTo(bd.x - s, bd.y - f); b.quadraticCurveTo(bd.x - s / 2, bd.y - 3, bd.x, bd.y); b.quadraticCurveTo(bd.x + s / 2, bd.y - 3, bd.x + s, bd.y - f); b.stroke();
      }
      // 꽃잎/눈
      for (const p of this.petals) {
        p.ph += dt; p.x += (p.vx + Math.sin(p.ph * 1.3) * 18) * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y > H + 20 || p.x < -30) Object.assign(p, this.newPetal(false));
        b.save(); b.translate(p.x, p.y); b.rotate(p.a);
        b.fillStyle = `rgba(${T.petal.join(',')},${T.snow ? 0.8 : 0.75})`;
        b.beginPath(); if (T.snow) b.arc(0, 0, p.r, 0, Math.PI * 2); else b.ellipse(0, 0, p.r, p.r * 0.55 * (0.6 + Math.abs(Math.sin(p.ph * 2)) * 0.4), 0, 0, Math.PI * 2);
        b.fill(); b.restore();
      }
      // 효과 레이어
      const f = this.fctx; f.clearRect(0, 0, W, H);
      this.parts = this.parts.filter(p => (p.t += dt) < p.life);
      for (const p of this.parts) this.drawPart(f, p, dt);
    },
    drawPart(f, p, dt) {
      const k = p.t / p.life;
      if (p.type === 'drop') {
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        f.fillStyle = `rgba(${p.c},${(1 - k) * p.a})`; f.beginPath(); f.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, Math.PI * 2); f.fill();
      } else if (p.type === 'blot') {
        f.fillStyle = `rgba(${p.c},${(1 - k) * 0.5})`; f.beginPath(); f.arc(p.x, p.y, p.r * (0.6 + k * 0.6), 0, Math.PI * 2); f.fill();
      } else if (p.type === 'ring') {
        f.strokeStyle = `rgba(${p.c},${1 - k})`; f.lineWidth = 3 * (1 - k) + 0.5; f.beginPath(); f.arc(p.x, p.y, p.r * (0.3 + k), 0, Math.PI * 2); f.stroke();
      } else if (p.type === 'spark') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 20 * dt;
        f.fillStyle = `rgba(${p.c},${1 - k})`; f.beginPath(); f.arc(p.x, p.y, p.r, 0, Math.PI * 2); f.fill();
      } else if (p.type === 'slash') {
        const prog = Math.min(1, k / 0.3), fade = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
        const x2 = p.x1 + (p.x2 - p.x1) * prog, y2 = p.y1 + (p.y2 - p.y1) * prog;
        const nx = -(p.y2 - p.y1), ny = p.x2 - p.x1, L = Math.hypot(nx, ny) || 1, w = p.w;
        const mx = (p.x1 + x2) / 2, my = (p.y1 + y2) / 2;
        f.fillStyle = `rgba(${p.c},${fade * 0.9})`;
        f.beginPath(); f.moveTo(p.x1, p.y1); f.quadraticCurveTo(mx + nx / L * w, my + ny / L * w, x2, y2); f.quadraticCurveTo(mx - nx / L * w * 0.3, my - ny / L * w * 0.3, p.x1, p.y1); f.fill();
      } else if (p.type === 'petal') {
        p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += 4 * dt;
        f.save(); f.translate(p.x, p.y); f.rotate(p.a); f.fillStyle = `rgba(${p.c},${1 - k})`; f.beginPath(); f.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, Math.PI * 2); f.fill(); f.restore();
      } else if (p.type === 'glyph') {
        f.save(); f.globalAlpha = Math.sin(Math.PI * k) * 0.85; f.fillStyle = `rgb(${p.c})`; f.font = `${p.size * (0.9 + k * 0.3)}px 'Ma Shan Zheng','Noto Serif KR',serif`;
        f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillText(p.text, p.x, p.y - k * 30); f.restore();
      }
    },
    add(p) { if (this.parts.length < 600) this.parts.push(Object.assign({ t: 0 }, p)); },
    splash(x, y, opt = {}) {
      const c = opt.c || '20,16,14', n = opt.n || 18, pw = opt.power || 1;
      this.add({ type: 'blot', x, y, r: 26 * pw, life: 0.6, c });
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = (120 + Math.random() * 380) * pw;
        this.add({ type: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, r: 1.5 + Math.random() * 4 * pw, life: 0.5 + Math.random() * 0.5, c, a: 0.9 });
      }
    },
    slash(x, y, opt = {}) {
      const a = opt.angle != null ? opt.angle : (-0.6 + (Math.random() - 0.5) * 0.8), L = opt.len || 190;
      this.add({ type: 'slash', x1: x - Math.cos(a) * L / 2, y1: y - Math.sin(a) * L / 2, x2: x + Math.cos(a) * L / 2, y2: y + Math.sin(a) * L / 2, w: opt.w || 16, c: opt.c || '20,16,14', life: 0.45 });
    },
    ring(x, y, c = '74,111,165', r = 80) { this.add({ type: 'ring', x, y, r, c, life: 0.5 }); },
    sparks(x, y, c = '200,160,60', n = 14) {
      for (let i = 0; i < n; i++) this.add({ type: 'spark', x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 90, r: 1.5 + Math.random() * 2.5, c, life: 0.8 + Math.random() * 0.6 });
    },
    petalBurst(x, y, n = 14, c = '214,88,122') {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 100 + Math.random() * 260; this.add({ type: 'petal', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 4 + Math.random() * 3, a: Math.random() * 6, c, life: 0.9 + Math.random() * 0.5 }); }
    },
    glyph(x, y, text, c = '168,35,28', size = 90) { this.add({ type: 'glyph', x, y, text, c, size, life: 0.9 }); }
  };
})(globalThis.WX = globalThis.WX || {});
