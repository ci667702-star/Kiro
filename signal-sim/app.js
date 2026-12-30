(function () {
  'use strict';
  const { Sim, CONTROLLERS, SCENARIOS, ROAD, DT } = window.SignalSim;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const COLOR = { fixed: '#d9622b', tuned: '#1a8f6f', adaptive: '#1763c6' };
  const LIMIT = 900; // 15분
  const state = { picks: ['fixed', 'adaptive'], demand: { ...SCENARIOS.rush.demand }, speed: 4, playing: !matchMedia('(prefers-reduced-motion: reduce)').matches, seed: 1 };
  let sims = [], hist = [], hoverT = null, carry = 0;

  /* ── 구성 ── */
  const panes = $$('.road').map((el, i) => {
    el.innerHTML = `<canvas></canvas><div class="sign"><select aria-label="신호 방식">${Object.entries(CONTROLLERS).map(([k, c]) => `<option value="${k}">${c.name}</option>`).join('')}</select>
      <span class="delay"><span class="v">0.0</span><small>초</small></span><span class="cap">한 대당 평균 지연</span></div><div class="stopped">지금 서 있는 차 <b>0</b>대</div>`;
    const sel = $('select', el); sel.value = state.picks[i];
    sel.onchange = () => { state.picks[i] = sel.value; restart(); };
    return { el, sel, cv: $('canvas', el), v: $('.v', el), st: $('.stopped b', el) };
  });
  $('.presets').innerHTML = Object.entries(SCENARIOS).map(([k, s]) => `<button data-sc="${k}">${s.name}</button>`).join('');

  function restart() {
    sims = state.picks.map(controller => new Sim({ controller, demand: { ...state.demand }, seed: state.seed }));
    hist = []; carry = 0; hoverT = null; $('#tip').hidden = true;
    controls(); render();
  }
  function controls() {
    for (const k of ['ns', 'ew']) { $('#' + k).value = state.demand[k]; $(`#${k}Out`).textContent = `시간당 ${state.demand[k]}대`; }
    $$('[data-sc]').forEach(b => { const d = SCENARIOS[b.dataset.sc].demand; b.setAttribute('aria-pressed', d.ns === state.demand.ns && d.ew === state.demand.ew); });
    $$('[data-speed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === state.speed));
    $('#toggle').textContent = sims[0].time >= LIMIT - DT / 2 ? '다시 재생' : state.playing ? '멈춤' : '재생';
    panes.forEach((p, i) => { p.sel.title = CONTROLLERS[state.picks[i]].desc; });
  }
  const setScenario = k => { state.demand = { ...SCENARIOS[k].demand }; state.playing = true; restart(); };
  const toggle = () => { if (sims[0].time >= LIMIT - DT / 2) { state.playing = true; return restart(); } state.playing = !state.playing; controls(); };
  function show(view) {
    $('#live').hidden = view !== 'live'; $('#result').hidden = view !== 'result';
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
    if (view === 'live') render(); else if (!$('#bars').children.length && !$('#measure').disabled) measure();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.view) show(b.dataset.view);
    if (b.dataset.sc) setScenario(b.dataset.sc);
    if (b.dataset.speed) { state.speed = +b.dataset.speed; controls(); }
    if (b.id === 'toggle') toggle();
    if (b.id === 'restart') { state.playing = true; restart(); }
    if (b.id === 'measure') measure();
  });
  for (const k of ['ns', 'ew']) $('#' + k).oninput = e => { state.demand[k] = +e.target.value; restart(); };
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, select') || $('#live').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ') { e.preventDefault(); toggle(); }
    const k = Object.keys(SCENARIOS)[+e.key - 1]; if (k) setScenario(k);
  });

  /* ── 교차로 그림 ── */
  // 오래 기다린 차일수록 흰색에서 붉은색으로 (0초 → 60초)
  function waitColor(w) {
    const stops = [[250, 251, 251], [255, 184, 92], [222, 45, 38]], t = Math.min(1, w / 60) * 2, i = Math.min(1, Math.floor(t)), f = t - i;
    return `rgb(${stops[i].map((c, j) => Math.round(c + (stops[i + 1][j] - c) * f)).join()})`;
  }
  const LIGHT = { green: '#2fd07f', yellow: '#ffd02e', red: '#ff4b3e', allRed: '#ff4b3e' };
  const ROT = { S: 0, W: Math.PI / 2, N: Math.PI, E: -Math.PI / 2 }; // 남쪽에서 북쪽으로 가는 차가 기준
  function draw(cv, sim) {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1; if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'), m = Math.max(3.1, H / 118), half = ROAD.box / 2, lw = 3.5, rw = lw * 2 + .8, far = Math.max(W, H) / m;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#cbd8d2'; x.fillRect(0, 0, W, H);
    // 표지판에 가리지 않게 교차로를 약간 오른쪽 아래에 둔다
    x.translate(W * .58, H * .54); x.scale(m, m);
    x.fillStyle = '#b9c9c1'; x.fillRect(-far, -rw - 3, far * 2, rw * 2 + 6); x.fillRect(-rw - 3, -far, rw * 2 + 6, far * 2);
    x.fillStyle = '#444d53'; x.fillRect(-far, -rw, far * 2, rw * 2); x.fillRect(-rw, -far, rw * 2, far * 2);
    for (const dir of ['N', 'S', 'E', 'W']) {
      x.save(); x.rotate(ROT[dir]);
      x.fillStyle = '#f3c330'; x.fillRect(-.35, half, .22, far); x.fillRect(.13, half, .22, far);
      x.fillStyle = '#e9eeee'; for (let y = half + 3; y < far; y += 8) x.fillRect(.6 + lw - .08, y, .16, 4);
      const lit = sim.light(dir === 'N' || dir === 'S' ? 0 : 1);
      x.fillStyle = '#fff'; x.fillRect(.6, half, rw - .8, .6);
      x.fillStyle = '#14191c'; x.beginPath(); x.roundRect(rw + 1, half - .6, 4.4, 4.4, 1); x.fill();
      x.fillStyle = LIGHT[lit]; x.beginPath(); x.arc(rw + 3.2, half + 1.6, 1.6, 0, 7); x.fill();
      x.restore();
    }
    for (const l of sim.lanes) {
      x.save(); x.rotate(ROT[l.dir]);
      for (const c of l.cars) {
        const y = half + ROAD.approach - c.s, cx = .6 + lw * (l.k + .5) - .1;
        if (Math.abs(y) > far) continue;
        x.fillStyle = waitColor(c.wait); x.beginPath(); x.roundRect(cx - 1, y, 2, ROAD.carLen, .55); x.fill();
        x.fillStyle = 'rgba(23,37,46,.7)'; x.fillRect(cx - .75, y + 1.1, 1.5, .8);
      }
      x.restore();
    }
  }

  /* ── 지연 그래프 ── */
  const svg = $('#chart');
  const clock = t => `${Math.floor(t / 60)}분 ${String(Math.floor(t % 60)).padStart(2, '0')}초`;
  function chart() {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
    const L = 40, R = 108, T = 12, B = 24, xm = Math.max(120, Math.ceil(sims[0].time / 60) * 60);
    let top = 10; for (const h of hist) top = Math.max(top, h[1], h[2]); const step = top > 60 ? 20 : top > 20 ? 10 : 5; top = Math.ceil(top / step) * step;
    const X = t => L + t / xm * (W - L - R), Y = v => H - B - v / top * (H - T - B);
    let s = '';
    for (let v = 0; v <= top; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e1e7e8"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${v}초</text>`;
    const ts = xm > 480 ? 180 : 60; for (let t = 0; t <= xm; t += ts) s += `<text x="${X(t)}" y="${H - 5}" text-anchor="middle">${t / 60}분</text>`;
    if (hist.length > 1) {
      const last = hist[hist.length - 1], ly = [Y(last[1]), Y(last[2])], hi = ly[0] <= ly[1] ? 0 : 1, close = Math.abs(ly[0] - ly[1]) < 18;
      if (close) { const mid = Math.min(H - B - 9, Math.max(T + 9, (ly[0] + ly[1]) / 2)); ly[hi] = mid - 9; ly[1 - hi] = mid + 9; }
      for (const i of [0, 1]) {
        const k = state.picks[i], dash = i && state.picks[0] === k ? ' stroke-dasharray="5 4"' : '';
        s += `<polyline fill="none" stroke="${COLOR[k]}" stroke-width="2.5" stroke-linejoin="round"${dash} points="${hist.map(h => `${X(h[0]).toFixed(1)},${Y(h[i + 1]).toFixed(1)}`).join(' ')}"/>
          <circle cx="${X(last[0])}" cy="${Y(last[i + 1])}" r="4.5" fill="${COLOR[k]}" stroke="#fff" stroke-width="2"/><text class="name" x="${X(last[0]) + 10}" y="${ly[i] + 5}">${CONTROLLERS[k].name}</text>`;
      }
      const h = hoverT != null && hist.reduce((a, b) => Math.abs(b[0] - hoverT * xm) < Math.abs(a[0] - hoverT * xm) ? b : a);
      if (h) {
        s += `<line x1="${X(h[0])}" x2="${X(h[0])}" y1="${T}" y2="${H - B}" stroke="#51626c"/>`;
        const tip = $('#tip'); tip.hidden = false;
        tip.innerHTML = clock(h[0]) + [0, 1].map(i => `<br><i class="key" style="background:${COLOR[state.picks[i]]}"></i>${CONTROLLERS[state.picks[i]].name} <b>${h[i + 1].toFixed(1)}초</b>`).join('');
        tip.style.left = Math.min(W - tip.offsetWidth - 4, X(h[0]) + 10) + 'px';
      }
    }
    svg.innerHTML = s;
  }
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(); hoverT = Math.min(1, Math.max(0, (e.clientX - r.left - 40) / (r.width - 148))); chart(); };
  svg.onpointerleave = () => { hoverT = null; $('#tip').hidden = true; chart(); };

  /* ── 진행 ── */
  function advance(seconds) {
    carry += seconds;
    while (carry >= DT && sims[0].time < LIMIT - DT / 2) {
      carry -= DT; sims.forEach(s => s.step());
      if (Math.round(sims[0].time * 10) % 20 === 0) hist.push([sims[0].time, sims[0].avgDelay, sims[1].avgDelay]);
    }
    if (sims[0].time >= LIMIT - DT / 2 && state.playing) { state.playing = false; controls(); }
  }
  function render() {
    panes.forEach((p, i) => { draw(p.cv, sims[i]); p.v.textContent = sims[i].avgDelay.toFixed(1); p.st.textContent = sims[i].stopped; });
    $('#clock').textContent = clock(sims[0].time) + ' 지남'; chart();
  }
  let before = 0;
  function frame(now) {
    const d = Math.min(.5, (now - before) / 1000); before = now;
    if (state.playing && !$('#live').hidden) { advance(d * state.speed); render(); }
    requestAnimationFrame(frame);
  }
  addEventListener('resize', render);

  /* ── 전체 측정 ── */
  async function measure() {
    const btn = $('#measure'), keys = Object.keys(CONTROLLERS), RUNS = 20, scs = Object.values(SCENARIOS), res = [];
    btn.disabled = true;
    for (const s of scs) {
      const sum = keys.map(() => 0);
      for (let seed = 1; seed <= RUNS; seed++) {
        keys.forEach((k, i) => { sum[i] += new Sim({ controller: k, demand: s.demand, seed }).run(LIMIT).avgDelay; });
        btn.textContent = `측정 중 ${Math.round((res.length * RUNS + seed) / (scs.length * RUNS) * 100)}%`;
        await new Promise(r => setTimeout(r));
      }
      res.push({ s, v: sum.map(x => x / RUNS) }); bars(res, keys);
    }
    const ad = keys.indexOf('adaptive'), won = res.filter(r => r.v[ad] === Math.min(...r.v)), lost = res.filter(r => !won.includes(r));
    $('#finding').textContent = !won.length ? '감응 신호가 가장 빠른 상황은 없었다' : `감응 신호는 ${res.length}가지 상황 중 ${won.length}가지에서 지연이 가장 짧았다.` + lost.map(r => ` ‘${r.s.name}’에는 ${CONTROLLERS[keys[r.v.indexOf(Math.min(...r.v))]].name}가 더 빨랐다.`).join('');
    btn.disabled = false; btn.textContent = '다시 측정';
  }
  function bars(res, keys) {
    const max = Math.max(...res.flatMap(r => r.v));
    $('#bars').innerHTML = res.map(({ s, v }) => `<section class="group"><h3>${s.name}<small>남북 ${s.demand.ns}대, 동서 ${s.demand.ew}대</small></h3><div>${keys.map((k, i) => `
      <div class="bar ${v[i] === Math.min(...v) ? 'best' : ''}" title="${CONTROLLERS[k].desc}"><span>${CONTROLLERS[k].name}</span><div class="track"><div class="fill" style="width:${v[i] / max * 100}%;background:${COLOR[k]}"></div>${v[i].toFixed(1)}초</div></div>`).join('')}</div></section>`).join('');
  }

  restart();
  requestAnimationFrame(t => { before = t; frame(t); });
})();
