(function (WX) {
  'use strict';
  // 모든 소리는 WebAudio로 실시간 합성 (외부 음원 없음)
  const A = WX.Audio = {
    ctx: null, master: null, sfxOn: true, musicOn: true, mood: 'calm', timer: null, noiseBuf: null,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.5; this.musicBus.connect(this.master);
      // 간이 리버브 (피드백 딜레이)
      const dl = this.ctx.createDelay(); dl.delayTime.value = 0.23; const fb = this.ctx.createGain(); fb.gain.value = 0.38;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.master);
      this.verb = dl;
      const len = this.ctx.sampleRate * 0.5; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      try { const s = JSON.parse(localStorage.getItem('geomro_audio') || '{}'); if (s.sfx === false) this.sfxOn = false; if (s.music === false) this.musicOn = false; } catch (e) {}
      this.startMusic();
    },
    savePref() { try { localStorage.setItem('geomro_audio', JSON.stringify({ sfx: this.sfxOn, music: this.musicOn })); } catch (e) {} },
    get t() { return this.ctx.currentTime; },
    // 고금(古琴) 비슷한 발현음
    pluck(freq, vol = 0.25, dur = 1.6, dest, when = 0) {
      if (!this.ctx) return;
      const t = this.t + when, out = dest || this.master;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 8, t); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur * 0.6);
      [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]].forEach(([m, type, a]) => {
        const o = this.ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(freq * m * 1.015, t); o.frequency.exponentialRampToValueAtTime(freq * m, t + 0.09);
        const og = this.ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 0.05);
      });
      f.connect(g); g.connect(out); if (this.verb && !dest) g.connect(this.verb);
      if (dest) g.connect(this.verb);
    },
    noise(dur, freq, vol, type = 'lowpass', q = 1, when = 0) {
      if (!this.ctx) return;
      const t = this.t + when; const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.02);
    },
    thump(freq = 90, vol = 0.5, dur = 0.25, when = 0, dest) {
      if (!this.ctx) return;
      const t = this.t + when; const o = this.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(freq * 2, t); o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
    },
    gong(base = 98, vol = 0.35) {
      if (!this.ctx) return;
      const t = this.t;
      [1, 1.48, 2.07, 2.63, 3.19, 4.1].forEach((m, i) => {
        const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(base * m * 1.02, t); o.frequency.exponentialRampToValueAtTime(base * m, t + 0.4);
        const g = this.ctx.createGain(); const v = vol / (i + 1.3);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 4 - i * 0.4);
        o.connect(g); g.connect(this.master); g.connect(this.verb); o.start(t); o.stop(t + 4.2);
      });
      this.noise(0.4, 600, 0.15);
    },
    // ── 효과음 ──
    sfx(name, x) {
      if (!this.ctx || !this.sfxOn) return;
      const P = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99];
      switch (name) {
        case 'card': this.noise(0.12, 3000, 0.08, 'bandpass', 2); break;
        case 'attack': this.noise(0.18, 2600, 0.22, 'highpass', 1); this.pluck(WX.U.pick(P) * 2, 0.08, 0.5); break;
        case 'skill': this.pluck(WX.U.pick(P), 0.18, 1.2); break;
        case 'power': this.pluck(P[0], 0.15, 2); this.pluck(P[2], 0.12, 2, null, 0.08); this.pluck(P[4], 0.12, 2, null, 0.16); break;
        case 'hit': this.thump(70, 0.45 + Math.min(0.4, (x || 0) / 60), 0.22); this.noise(0.14, 900, 0.35); break;
        case 'heavy': this.thump(50, 0.9, 0.4); this.noise(0.35, 500, 0.5); break;
        case 'block': this.noise(0.08, 4000, 0.12, 'bandpass', 6); this.pluck(1318, 0.06, 0.4); break;
        case 'blocked': this.noise(0.1, 5000, 0.2, 'bandpass', 8); this.pluck(1760, 0.08, 0.3); break;
        case 'poison': this.noise(0.3, 400, 0.15, 'bandpass', 4); break;
        case 'buff': this.pluck(P[3], 0.12, 0.8); this.pluck(P[5], 0.1, 0.8, null, 0.07); break;
        case 'debuff': this.pluck(207, 0.15, 1); this.pluck(196, 0.12, 1, null, 0.1); break;
        case 'heal': [0, 2, 4, 7].forEach((k, i) => this.pluck(P[k % P.length] * (k > 5 ? 2 : 1), 0.1, 1, null, i * 0.07)); break;
        case 'coin': this.pluck(1567, 0.08, 0.3); this.pluck(2093, 0.07, 0.3, null, 0.06); break;
        case 'death': this.thump(40, 0.8, 0.8); this.noise(0.8, 300, 0.3); break;
        case 'turn': this.thump(110, 0.35, 0.3); this.thump(110, 0.25, 0.3, 0.18); break;
        case 'gong': this.gong(); break;
        case 'realm': this.gong(73, 0.45); [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => this.pluck(P[i] * 2, 0.07, 2.5, null, 0.8 + i * 0.09)); break;
        case 'click': this.noise(0.05, 2000, 0.06, 'bandpass', 3); break;
        case 'select': this.pluck(587, 0.08, 0.5); break;
        case 'error': this.thump(140, 0.2, 0.15); break;
        case 'win': [0, 2, 4, 5, 7].forEach((k, i) => this.pluck(P[k] , 0.16, 2.2, null, i * 0.12)); this.thump(80, 0.5, 0.6); break;
        case 'lose': this.gong(55, 0.5); break;
      }
    },
    // ── 배경 음악: 오음음계 생성 음악 ──
    setMood(m) { this.mood = m; },
    startMusic() {
      if (this.timer) return;
      const calm = [146.83, 164.81, 185, 220, 246.94, 293.66, 329.63, 369.99, 440, 493.88];
      const battle = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440];
      let step = 0, phrase = [];
      const tick = () => {
        const mood = this.mood;
        const bpm = mood === 'calm' ? 70 : mood === 'boss' ? 112 : 96;
        const beat = 60 / bpm / 2;
        if (this.ctx && this.musicOn && this.ctx.state === 'running') {
          const sc = mood === 'calm' ? calm : battle;
          if (!phrase.length) { let i = WX.U.rand(2, sc.length - 3); for (let k = 0; k < 8; k++) { i = WX.U.clamp(i + WX.U.pick([-2, -1, -1, 0, 1, 1, 2]), 0, sc.length - 1); phrase.push(Math.random() < (mood === 'calm' ? 0.45 : 0.3) ? null : sc[i]); } }
          const n = phrase.shift();
          if (n) this.pluck(n, mood === 'calm' ? 0.12 : 0.1, mood === 'calm' ? 2.6 : 1.4, this.musicBus);
          if (step % 16 === 0) this.pluck(sc[0] / 2, 0.14, 4, this.musicBus);
          if (mood !== 'calm') {
            if (step % 4 === 0) this.thump(mood === 'boss' ? 55 : 65, 0.32, 0.35, 0, this.musicBus);
            if (mood === 'boss' && step % 4 === 2) this.thump(80, 0.18, 0.2, 0, this.musicBus);
            if (step % 8 === 6) this.thump(90, 0.15, 0.15, 0, this.musicBus);
          }
          step++;
        }
        this.timer = setTimeout(tick, beat * 1000);
      };
      tick();
    }
  };
})(globalThis.WX = globalThis.WX || {});
