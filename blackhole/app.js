(function () {
  const $ = id => document.getElementById(id), RAD = Math.PI / 180;
  // 태양 1억 배 질량(영화 속 가르강튀아와 같은 급)일 때의 실제 크기
  const RS_KM = 2.953e8, RS_SEC = RS_KM / 299792.458;

  // 장면: r 거리, el 원반 위로 올라간 각도, look 중심에서 고개를 든 각도
  const SCENES = [
    { name: '블랙홀', r: 21, el: 7, bend: 1, dop: 0, spin: .5,
      h: '빛도 빠져나오지 못하는 곳', p: '녹화한 영상이 아닙니다. 점 하나하나의 빛을 지금 이 컴퓨터가 계산하고 있습니다.' },
    { name: '빛이 곧다면', r: 17, el: 13, bend: 0, dop: 0,
      h: '빛이 휘지 않는다면', p: '블랙홀 둘레에는 납작한 가스 원반 하나가 돌고 있을 뿐입니다. 토성의 고리와 똑같습니다.' },
    { name: '빛이 휘면', r: 17, el: 13, bend: 1, dop: 0,
      h: '빛이 휘면, 뒤쪽이 보입니다', p: '위아래로 솟은 고리는 따로 있는 물체가 아닙니다. 블랙홀 뒤에 숨은 원반의 빛이 휘어서 넘어온 모습입니다.' },
    { name: '실제 밝기', r: 14, el: 11, bend: 1, dop: 1,
      h: '실제로는 한쪽이 더 밝습니다', p: '원반은 빛의 절반에 가까운 속도로 돕니다. 다가오는 쪽은 밝고 희게, 멀어지는 쪽은 어둡고 붉게 보입니다. 영화 인터스텔라는 이 차이를 일부러 뺐습니다.' },
    { name: '빛의 길', r: 24, el: 7, bend: 1, dop: 1, rays: 1,
      h: '가까이 겨눈 빛은 돌아오지 못합니다', p: '마우스를 위아래로 움직여 빛을 직접 쏴 보세요. 점선은 빛이 원을 그리며 도는 거리입니다.' },
    { name: '지평선 바로 위', r: 1.02, el: 32, bend: 1, dop: 1, look: 167, fov: .78,
      h: '온 우주가 동그라미 하나로 모입니다', p: '지평선 바로 위에서 버티며 바깥을 올려다본 모습입니다. 여기서 한 시간을 보내면 먼 곳에서는 일곱 시간이 흐릅니다.' },
    { name: '떨어지기', r: 9, el: 24, bend: 1, dop: 1, fall: 1,
      h: '이제 떨어집니다', p: '' }
  ];
  const FALL = [
    [1e9, '이제 떨어집니다', '엔진을 껐습니다. 중력에 몸을 맡깁니다.'],
    [3, '안정된 궤도는 끝났습니다', '원반도 이 안쪽에서는 버티지 못하고 쏟아져 들어갑니다.'],
    [1, '방금 지평선을 넘었습니다', '아무 느낌도 없습니다. 하지만 이제 어느 쪽으로 가도 중심에 가까워집니다.'],
    [.45, '바깥은 아직 보입니다', '빛은 들어올 수 있습니다. 나갈 수 없을 뿐입니다.']
  ];

  let R, rays;
  try { R = createRenderer($('view')); rays = createRays($('rays')); }
  catch (e) { $('error').hidden = false; $('error').textContent = '화면을 그릴 수 없습니다.\n' + e.message + '\n최신 크롬이나 엣지에서 열어 주세요.'; return; }

  // cur은 지금 값, goal은 가려는 값. 거리는 지평선에서의 높이를 로그로 움직인다.
  const cur = { r: 46, az: 40, el: 3, look: 0, side: 0, bend: 1, dop: 0, hover: 1, rays: 0, dim: 0, fov: .5 };
  const goal = { ...cur, dim: 1 };
  let scene = 0, falling = false, ended = false, spin = 0, time = 0, rayT = 0, mouseY = null, fallStep = -1, wait = 0, fallV = 0;

  function caption(h, p) {
    const c = $('caption'); c.classList.add('swap');
    clearTimeout(caption.t);
    caption.t = setTimeout(() => { c.children[0].textContent = h; c.children[1].textContent = p; c.classList.remove('swap'); }, 300);
  }
  const buttons = SCENES.map((s, i) => {
    const b = document.createElement('button'); b.textContent = s.name; b.onclick = () => go(i); $('scenes').append(b); return b;
  });
  function go(i) {
    scene = Math.max(0, Math.min(SCENES.length - 1, i));
    const s = SCENES[scene];
    if (falling || ended) { cur.r = Math.max(cur.r, 1.05); if (ended) Object.assign(cur, { r: 40, dim: 0, look: 0, side: 0 }); }
    falling = !!s.fall; ended = false; fallV = 0; wait = 1.5; $('end').hidden = true;
    Object.assign(goal, { r: s.r, el: s.el, look: s.look || 0, side: 0, bend: s.bend, dop: s.dop, hover: 1, fov: s.fov || .5, rays: s.rays || 0, dim: s.rays ? .16 : 1 });
    spin = s.spin || 0; rayT = 0; mouseY = null;
    buttons.forEach((b, j) => b.setAttribute('aria-current', j === scene));
    toggles(); caption(s.h, falling ? FALL[0][2] : s.p); if (falling) fallStep = 0;
  }
  function toggles() { $('bend').setAttribute('aria-pressed', goal.bend > .5); $('doppler').setAttribute('aria-pressed', goal.dop > .5); }
  const flip = k => { goal[k] = goal[k] > .5 ? 0 : 1; toggles(); };
  const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
  const bare = () => document.body.classList.toggle('bare');
  $('bend').onclick = () => flip('bend'); $('doppler').onclick = () => flip('dop');
  $('hide').onclick = bare; $('full').onclick = full; $('again').onclick = () => go(0);

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if ((e.key === ' ' || e.key === 'Enter') && e.target.tagName === 'BUTTON') return;
    const k = e.key;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown') { ended ? go(0) : scene < SCENES.length - 1 && go(scene + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') go(scene - 1);
    else if (k >= '1' && k <= String(SCENES.length)) go(+k - 1);
    else if (e.code === 'KeyH') bare();
    else if (e.code === 'KeyF') full();
    else return;
    e.preventDefault();
  });
  let drag = null; const v = $('view');
  v.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; v.setPointerCapture(e.pointerId); if (document.body.classList.contains('bare') && e.pointerType === 'touch') bare(); });
  v.addEventListener('pointerup', () => drag = null); v.addEventListener('pointercancel', () => drag = null);
  v.addEventListener('pointerleave', () => mouseY = null);
  v.addEventListener('pointermove', e => {
    mouseY = e.clientY; if (!drag) return;
    const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY];
    if (falling || SCENES[scene].look) { goal.side -= dx * .12; goal.look += dy * .12; }
    else { goal.az -= dx * .25; goal.el = Math.max(-88, Math.min(88, goal.el + dy * .2)); spin = 0; }
  });
  v.addEventListener('wheel', e => {
    e.preventDefault(); if (falling) return;
    goal.r = Math.max(1.01, Math.min(45, 1 + (goal.r - 1) * Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * .0016)));
  }, { passive: false });

  function camera() {
    const a = cur.az * RAD, e = cur.el * RAD, ce = Math.cos(e), se = Math.sin(e), ca = Math.cos(a), sa = Math.sin(a);
    const out = [ce * ca, se, ce * sa], up = [-se * ca, ce, -se * sa], right = [sa, 0, -ca];
    const l = cur.look * RAD, y = cur.side * RAD;
    const mix = (p, q, s, t) => p.map((v, i) => v * s + q[i] * t);
    let f = mix(out, up, -Math.cos(l), Math.sin(l)), u = mix(out, up, Math.sin(l), Math.cos(l)), r = right;
    [f, r] = [mix(f, r, Math.cos(y), Math.sin(y)), mix(f, r, -Math.sin(y), Math.cos(y))];
    return { pos: out.map(v => v * cur.r), m: [...r, ...u, ...f.map(v => -v)] };
  }
  const lerp = (a, b, k) => a + (b - a) * k;
  function step(dt) {
    time += dt;
    const k = 1 - Math.exp(-dt * 1.5), q = 1 - Math.exp(-dt * 5);
    goal.az += spin * dt;
    if (falling && (fallV || Math.abs(cur.r / goal.r - 1) < .06 && Math.abs(cur.look - goal.look) < 6) && (fallV || (wait -= dt) < 0)) {
      goal.hover = 0;
      if (cur.hover < .5 || fallV) fallV = Math.min(1, fallV + dt * .5);
      cur.r -= dt * fallV * (cur.r > 1 ? .24 * cur.r : .14 * cur.r + .03); goal.r = cur.r;
      let n = 0; FALL.forEach((f, i) => { if (cur.r <= f[0]) n = i; });
      if (n !== fallStep) { fallStep = n; caption(FALL[n][1], FALL[n][2]); if (n === 2) goal.look += 75; if (n === 3) goal.look += 14; }
      if (cur.r < .12) goal.dim = 0;
      if (cur.r < .03) { cur.r = .03; ended = true; falling = false; $('end').hidden = false; caption('', ''); }
    } else if (!ended) { cur.r = 1 + Math.exp(lerp(Math.log(cur.r - 1), Math.log(goal.r - 1), k)); fallV = 0; }
    for (const n of ['az', 'el', 'look', 'side']) cur[n] = lerp(cur[n], goal[n], drag ? q : k);
    for (const n of ['bend', 'dop', 'hover', 'rays', 'dim', 'fov']) cur[n] = lerp(cur[n], goal[n], k);
    if (goal.rays) rayT += dt;
  }
  const km = r => { const m = r * RS_KM; return m >= 1e8 ? (m / 1e8).toFixed(1) + '억 km' : Math.round(m / 1e4).toLocaleString('ko') + '만 km'; };
  function readout(info) {
    $('dist').textContent = km(cur.r);
    let a, b;
    if (info) { a = '내가 쏜 빛'; b = info.caught ? '블랙홀에 잡힘' : info.deg.toFixed(1) + '° 휨'; }
    else if (goal.hover < .5 && cur.r <= 1) { a = '중심까지 남은 시간'; const s = 2 / 3 * cur.r ** 1.5 * RS_SEC; b = Math.floor(s / 60) + '분 ' + Math.floor(s % 60) + '초'; }
    else if (goal.hover < .5) { a = '떨어지는 속도'; b = '빛의 ' + Math.round(100 / Math.sqrt(cur.r)) + '%'; }
    else { a = '여기서 1시간이면 먼 곳은'; const m = Math.round(60 / Physics.clock(cur.r)); b = Math.floor(m / 60) + '시간 ' + m % 60 + '분'; }
    $('k2').textContent = a; $('v2').textContent = b;
  }
  function paint() {
    const c = camera(), hov = cur.r > 1 ? cur.hover : 0;
    const w = Math.min(.9999, Math.sqrt(cur.bend / cur.r)) * hov;
    const f = 1 - hov * hov * cur.bend / Math.max(cur.r, 1);
    R.render({ uTime: time * 2.2, uFov: cur.fov, uW: w, uBend: Math.max(cur.bend, 1e-4), uDoppler: cur.dop, uExpo: f ** 1.7 * (.55 + .45 * cur.hover), uPos: c.pos, uCam: c.m }, cur.dim);
    readout(rays(cur.rays, rayT, goal.rays ? mouseY : null));
  }
  let last = 0, slow = 0, count = 0;
  function frame(t) {
    const raw = (t - last) / 1000; last = t;
    step(Math.min(raw, .05)); paint();
    if (raw < .25) { slow += raw; if (++count === 40) {      // 끊기면 해상도를 낮추고, 여유 있으면 올린다
      const ms = slow / count * 1000; slow = count = 0;
      if (ms > 24) R.scale = R.scale * Math.max(.7, 20 / ms); else if (ms < 17.5 && !frame.capped) R.scale = R.scale + .05;
      if (ms > 24) frame.capped = true;
    } }
    requestAnimationFrame(frame);
  }
  window.__bh = { step, paint, go, cur, goal, R };
  go(0); requestAnimationFrame(t => { last = t; frame(t); });
})();
