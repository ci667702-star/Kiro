/* 운동장: 배경, 레인, 카메라, 달리는 낙서들 */
const Stage = (() => {
  const LOOK = {
    field: { sky: '#8fd0ee', far: '#6fb47a', near: '#4c9d59', track: '#cf5138', track2: '#c2472f', line: '#fff', text: '#fff' },
    hill: { sky: '#a9dcef', far: '#7cbf74', near: '#5aa85a', track: '#5f9f45', track2: '#55923c', line: '#e9f5dc', text: '#fff' },
    ice: { sky: '#dbe9f4', far: '#b9d0e2', near: '#f4f9fc', track: '#a8d4ea', track2: '#9acbe4', line: '#fff', text: '#1f4c6b' },
    moon: { sky: '#161a36', far: '#3a3f5e', near: '#5b607d', track: '#8d91a8', track2: '#83879f', line: '#d7d9e4', text: '#1f2747' },
  };
  const FLAG = ['#e2483d', '#f6c12d', '#2f6fd0', '#ffffff', '#3c9b52'];
  const hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  class Stage {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.clear();
      this.world = 'field'; this.muscle = false;
      new ResizeObserver(() => this.resize()).observe(canvas);
      this.resize();
    }
    resize() {
      this.d = Math.min(2, window.devicePixelRatio || 1);
      this.W = this.cv.clientWidth; this.H = this.cv.clientHeight;
      if (!this.W) return;
      this.cv.width = this.W * this.d; this.cv.height = this.H * this.d;
      this.draw();
    }
    clear() {
      this.entries = []; this.t = 0; this.camX = -3; this.limit = 0; this.finish = 0; this.flags = [];
      this.running = false; this.onEnd = null; this.onStep = null; this.lanes = 1; this.zoom = 0.18; this.top = 0;
    }
    // list: [{ doodle, genome, label, lane, ghost, color }]
    load(world, list, opt) {
      this.clear();
      this.world = world;
      Object.assign(this, opt);
      this.entries = list.map((e, i) => ({
        lane: i, ...e,
        run: new E.Runner(e.doodle.body, e.genome, world, { bump: this.bump }),
        eyes: e.doodle.newEyes(), done: 0, dist: 0,
      }));
      this.lanes = 1 + Math.max(0, ...this.entries.map(e => Math.floor(e.lane)));
      this.draw();
    }
    tick(dt) {
      if (!this.running) return;
      let left = Math.min(dt, 0.1) + (this.rest || 0);
      while (left >= E.DT) {
        left -= E.DT;
        if (this.limit && this.t >= this.limit) { this.stop(); break; }
        for (const e of this.entries) e.run.step();
        this.t += E.DT;
        if (this.finish) {
          for (const e of this.entries) if (!e.done && e.run.dist() >= this.finish) { e.done = this.t; if (this.onFinish) this.onFinish(e); }
          if (this.entries.every(e => e.done)) { this.stop(); break; }
        }
      }
      this.rest = left;
      for (const e of this.entries) if (e.done) e.run.power = Math.max(0, e.run.power - dt * 1.5);
      for (const e of this.entries) { e.doodle.stepEyes(e.eyes, e.run, dt); e.dist = e.run.dist(); }
      if (this.onStep) this.onStep(dt);
    }
    stop() {
      if (!this.running) return;
      this.running = false;
      for (const e of this.entries) e.dist = e.run.dist();
      const f = this.onEnd;
      if (f) f();
    }

    draw(dt) {
      const { ctx, W, H, entries } = this, L = LOOK[this.world];
      if (!W) return;
      ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
      // 레인이 많으면 조금 멀리서 본다
      const s = H * this.zoom, multi = this.lanes > 1;
      const gap = multi ? Math.min(H * 0.14, H * 0.56 / this.lanes) : H * 0.075;
      const base = multi ? H * 0.93 - gap * (this.lanes - 0.45) : H * 0.8;
      this.laneY = i => base + gap * i;
      // 결승선을 지나면 잠깐 비춘 뒤, 아직 달리는 선수에게 돌아간다
      const onCam = entries.filter(e => !e.ghost && !(e.done && this.t - e.done > 1.6));
      const lead = onCam.length ? Math.max(0, ...onCam.map(e => e.run.com()[0])) : this.finish;
      const target = Math.max(-0.17 * W / s, lead - 0.58 * W / s);
      this.camX = dt === undefined ? target : this.camX + (target - this.camX) * Math.min(1, dt * (this.finish ? 2.5 : 4));
      const X = x => (x - this.camX) * s;
      this.scenery(ctx, W, H, L, s, base);

      const wd = E.WORLDS[this.world];
      for (let i = 0; i < this.lanes; i++) {
        const y0 = this.laneY(i);
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let px = 0; px <= W + 8; px += 8) ctx.lineTo(px, y0 - gap * 0.32 - wd.h(px / s + this.camX) * s);
        ctx.lineTo(W, H); ctx.closePath();
        ctx.fillStyle = i % 2 ? L.track2 : L.track; ctx.fill();
        ctx.beginPath();
        for (let px = 0; px <= W + 8; px += 8) ctx.lineTo(px, y0 - gap * 0.32 - wd.h(px / s + this.camX) * s);
        ctx.strokeStyle = L.line; ctx.lineWidth = 3; ctx.stroke();
        this.marks(ctx, i, y0, gap, X, wd, s, L);
        for (const e of entries.filter(q => Math.floor(q.lane) === i).sort((p, q) => (p.lane - q.lane) || (q.ghost ? 1 : 0) - (p.ghost ? 1 : 0))) {
          const y = y0 + (e.lane - i) * gap;
          const cam = { s, X, Y: v => y - v * s };
          this.shadow(ctx, e, cam, wd);
          e.doodle.draw(ctx, e.run, cam, e.eyes, { ghost: e.ghost, muscle: this.muscle && !e.ghost });
          if (e.label) this.bib(ctx, e, cam);
        }
      }
    }

    shadow(ctx, e, cam, wd) {
      let x0 = 1e9, x1 = -1e9;
      for (const v of e.run.x) { if (v < x0) x0 = v; if (v > x1) x1 = v; }
      const m = (x0 + x1) / 2;
      ctx.beginPath();
      ctx.ellipse(cam.X(m), cam.Y(wd.h(m)) + 2, (x1 - x0) / 2 * cam.s, cam.s * 0.07, 0, 0, 7);
      ctx.fillStyle = e.ghost ? 'rgba(20,20,50,.07)' : 'rgba(20,20,50,.22)'; ctx.fill();
    }

    bib(ctx, e, cam) {
      // 얼굴을 가리지 않게 뒤쪽에 단다
      let back = 1e9;
      for (const v of e.run.x) if (v < back) back = v;
      const fs = Math.max(13, Math.min(22, this.H * 0.026));
      ctx.font = `700 ${fs}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
      const w = ctx.measureText(e.label).width + fs * 1.1, h = fs * 1.6;
      const x = Math.max(8 + (e.rank ? fs * 2 : 0), cam.X(back) - w - 12), y = cam.Y(e.run.com()[1]) - h / 2;
      ctx.fillStyle = e.color || '#fff'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = Skin.INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = Skin.INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.fillText(e.label, x + w / 2, y + h / 2 + 1);
      if (e.rank) this.stamp(ctx, x - fs * 1.2, y + h / 2, fs * 1.05, e.rank);
    }

    // 운동회 손등 도장
    stamp(ctx, x, y, r, n) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(-0.2);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7);
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.lineWidth = r * 0.16; ctx.strokeStyle = '#d62839'; ctx.stroke();
      ctx.fillStyle = '#d62839'; ctx.font = `900 ${r * 1.3}px "Arial Black",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, 0, r * 0.06);
      ctx.restore();
    }

    marks(ctx, i, y0, gap, X, wd, s, L) {
      const from = Math.floor(this.camX / 5) * 5, last = i === this.lanes - 1;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const x00 = this.entries.length ? this.entries[0].run.cx0 : 0;
      for (let m = Math.max(0, from); X(m) < this.W + 50; m += 5) {
        const px = X(m + x00), py = y0 - wd.h(m + x00) * s, fin = this.finish && Math.abs(m - this.finish) < 0.01;
        if (m === 0 || !fin) {
          ctx.strokeStyle = L.line; ctx.globalAlpha = m ? 0.45 : 1; ctx.lineWidth = m ? 2 : 5;
          ctx.beginPath(); ctx.moveTo(px, py - gap * 0.3); ctx.lineTo(px, py + gap * 0.68); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (last) {
          ctx.fillStyle = L.text; ctx.font = `800 ${Math.max(14, this.H * 0.03)}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
          ctx.fillText(m ? m + 'm' : '출발', px + (fin ? gap * 0.6 + this.H * 0.045 : this.lanes > 1 ? this.H * 0.05 : 0), Math.min(this.H - 16, py + gap * (this.lanes > 1 ? 0.62 : 1.3)));
        }
      }
      if (this.finish) {
        const px = X(this.finish + x00), q = gap / 5, py = y0 - wd.h(this.finish + x00) * s;
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#fff' : Skin.INK;
          ctx.fillRect(px + c * q, py - gap * 0.32 + r * q, q + 0.5, q + 0.5);
        }
      }
      for (const f of this.flags) {
        const px = X(f.x + x00), py = y0 - wd.h(f.x + x00) * s - gap * 0.28, h = this.H * 0.13;
        ctx.strokeStyle = Skin.INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - h); ctx.stroke();
        ctx.font = `700 ${Math.max(12, this.H * 0.022)}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
        const w = ctx.measureText(f.label).width + 14, fh = this.H * 0.038;
        ctx.fillStyle = '#f6c12d'; ctx.fillRect(px, py - h, w, fh);
        ctx.fillStyle = Skin.INK; ctx.fillText(f.label, px + w / 2, py - h + fh / 2 + 1);
      }
    }

    scenery(ctx, W, H, L, s, base) {
      ctx.fillStyle = L.sky; ctx.fillRect(0, 0, W, H);
      const cam = this.camX, w = this.world, hz = base - H * 0.05;
      if (w === 'moon') {
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 90; i++) { const r = hash(i + 7) * 1.7 + 0.4; ctx.fillRect(((hash(i) * W * 1.2 - cam * 1.5) % W + W) % W, hash(i + 300) * hz, r, r); }
        const r = H * 0.09, ex = W * 0.8 - cam * 2;
        ctx.fillStyle = '#3f87d6'; ctx.beginPath(); ctx.arc(ex, H * 0.3, r, 0, 7); ctx.fill();
        ctx.fillStyle = '#58ab62'; ctx.beginPath(); ctx.ellipse(ex - r * 0.3, H * 0.28, r * 0.42, r * 0.3, 0.5, 0, 7); ctx.ellipse(ex + r * 0.35, H * 0.34, r * 0.3, r * 0.4, 0.2, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        for (let i = 0; i < 6; i++) {
          const span = W + 400, x = ((i * 377 - cam * s * 0.06) % span + span) % span - 200, y = H * (0.24 + 0.17 * hash(i + 3)), r = H * (0.03 + 0.02 * hash(i));
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r * 1.2, y - r * 0.5, r * 1.2, 0, 7); ctx.arc(x + r * 2.5, y, r, 0, 7); ctx.rect(x, y, r * 2.5, r); ctx.fill();
        }
      }
      // 먼 언덕
      ctx.fillStyle = L.far; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + 12; x += 12) { const u = x + cam * s * 0.15; ctx.lineTo(x, hz - H * 0.075 - Math.sin(u * 0.004) * H * 0.045 - Math.sin(u * 0.011) * H * 0.014); }
      ctx.lineTo(W, H); ctx.fill();
      // 학교 건물
      if (w === 'field') {
        const off = cam * s * 0.3, period = Math.max(W * 1.3, 900);
        for (let k = Math.floor(off / period) - 1; k <= Math.ceil((off + W) / period); k++) this.school(ctx, k * period + W * 0.36 - off, hz, H);
      }
      ctx.fillStyle = L.near; ctx.fillRect(0, hz - H * 0.015, W, H);
      // 나무 / 눈사람 나무 / 돌
      const off = cam * s * 0.6, gap = H * 0.42;
      for (let k = Math.floor(off / gap) - 1; k * gap - off < W + 100; k++) {
        const x = k * gap - off + hash(k + 50) * gap * 0.5, r = H * (0.04 + 0.022 * hash(k + 9));
        if (w === 'moon') { ctx.fillStyle = '#474c6a'; ctx.beginPath(); ctx.ellipse(x, hz + H * 0.012, r * 1.3, r * 0.3, 0, 0, 7); ctx.fill(); continue; }
        ctx.fillStyle = '#7a5233'; ctx.fillRect(x - r * 0.12, hz - r * 1.1, r * 0.24, r * 1.2);
        ctx.fillStyle = w === 'ice' ? '#7fa6bd' : '#2f7d45';
        if (w === 'ice') { for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.moveTo(x, hz - r * (3.1 - j * 0.7)); ctx.lineTo(x - r * (0.6 + j * 0.2), hz - r * (1.9 - j * 0.65)); ctx.lineTo(x + r * (0.6 + j * 0.2), hz - r * (1.9 - j * 0.65)); ctx.fill(); } }
        else { for (const [dx, dy, k] of [[0, 1.9, 1], [-0.7, 1.4, 0.7], [0.7, 1.4, 0.7]]) { ctx.beginPath(); ctx.arc(x + r * dx, hz - r * dy, r * k, 0, 7); ctx.fill(); } }
      }
      if (w !== 'moon') this.bunting(ctx, W, H, cam * s * 0.4);
    }
    school(ctx, x, y, H) {
      const w = H * 0.62, h = H * 0.19;
      ctx.fillStyle = '#f3e6cf'; ctx.fillRect(x, y - h, w, h);
      ctx.fillRect(x + w * 0.42, y - h * 1.35, w * 0.16, h * 1.35);
      ctx.fillStyle = '#b5563f'; ctx.fillRect(x - 4, y - h - 6, w * 0.42 + 4, 8); ctx.fillRect(x + w * 0.58, y - h - 6, w * 0.42 + 4, 8); ctx.fillRect(x + w * 0.41, y - h * 1.35 - 6, w * 0.18, 8);
      ctx.fillStyle = '#7fb2cf';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) if (c < 5 || c > 6) ctx.fillRect(x + w * (0.02 + c * 0.0815), y - h * (0.9 - r * 0.3), w * 0.055, h * 0.17);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + w * 0.5, y - h * 1.08, h * 0.13, 0, 7); ctx.fill();
      ctx.strokeStyle = Skin.INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w * 0.5, y - h * 1.17); ctx.lineTo(x + w * 0.5, y - h * 1.08); ctx.lineTo(x + w * 0.5 + h * 0.07, y - h * 1.05); ctx.stroke();
      ctx.fillStyle = '#8a6a4e'; ctx.fillRect(x + w * 0.46, y - h * 0.3, w * 0.08, h * 0.3);
    }
    bunting(ctx, W, H, off) {
      const span = 520, top = this.top + H * 0.015, step = 40;
      for (let k = Math.floor(off / span); k * span - off < W; k++) {
        const x0 = k * span - off;
        ctx.strokeStyle = 'rgba(31,39,71,.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x0, top); ctx.quadraticCurveTo(x0 + span / 2, top + H * 0.1, x0 + span, top); ctx.stroke();
        for (let i = 0; i < span / step; i++) {
          const t = (i + 0.5) * step / span, x = x0 + t * span, y = top + 2 * t * (1 - t) * H * 0.1;
          const c = ((k * 13 + i) % 5 + 5) % 5, c2 = (c + 1 + (i % 3)) % 5;
          ctx.fillStyle = FLAG[c]; ctx.fillRect(x - 12, y, 24, 17);
          ctx.fillStyle = FLAG[c2];
          if (i % 3 === 0) ctx.fillRect(x - 12, y + 6, 24, 5); else if (i % 3 === 1) { ctx.beginPath(); ctx.arc(x, y + 8.5, 5, 0, 7); ctx.fill(); } else ctx.fillRect(x - 12, y, 9, 17);
        }
      }
    }
  }
  return Stage;
})();
