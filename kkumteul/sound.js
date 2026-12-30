/* 효과음: 파일 없이 그 자리에서 만든다 */
const Sound = (() => {
  let ac = null, on = true, last = 0;
  try { on = localStorage.getItem('kkumteul_mute') !== '1'; } catch (_) {}
  const ctx = () => {
    if (!on) return null;
    try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch (_) { return null; }
    return ac;
  };
  function tone(f, t, len, vol, type, f2) {
    const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + t;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, s);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + len);
    g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(vol, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + len);
    o.connect(g).connect(c.destination); o.start(s); o.stop(s + len + 0.02);
  }
  function noise(t, len, vol, freq) {
    const c = ctx(); if (!c) return;
    const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + t);
  }
  return {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('kkumteul_mute', on ? '0' : '1'); } catch (_) {} return on; },
    step(v) { const n = performance.now(); if (n - last < 90 || v < 0.9) return; last = n; tone(150 + Math.random() * 60, 0, 0.09, Math.min(0.09, v * 0.02), 'sine', 60); },
    pop() { tone(420, 0, 0.09, 0.12, 'sine', 820); },
    beep() { tone(660, 0, 0.16, 0.12, 'square'); },
    bang() { noise(0, 0.45, 0.9, 900); tone(140, 0, 0.3, 0.4, 'sine', 40); },
    record() { [660, 880, 1175].forEach((f, i) => tone(f, i * 0.09, 0.18, 0.1, 'triangle')); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.3, 0.13, 'triangle')); noise(0.1, 1.6, 0.12, 1800); },
  };
})();
