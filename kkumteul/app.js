(() => {
  'use strict';
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const stage = new Stage($('stage'));
  let view = 'draw', name = '';

  // ───────────── 화면 이동 ─────────────
  function go(v) {
    if (v === 'train' && !coach) { say('먼저 그림을 그리고 "걷는 법 가르치기"를 눌러 주세요.'); return; }
    if (view !== v) { raceToken++; stage.running = false; }
    view = v;
    $('draw').hidden = v !== 'draw'; $('arena').hidden = v === 'draw';
    $('trainui').hidden = v !== 'train'; $('arena').dataset.view = v; $('raceui').hidden = v !== 'race'; $('namebox').hidden = true;
    document.querySelectorAll('[data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === v ? 'step' : 'false'));
    if (v === 'draw') Paper.draw(); else stage.resize();
    if (v === 'train') wave();
    if (v === 'race') lineup();
  }
  document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { if (view !== b.dataset.go) go(b.dataset.go); }; });
  const muteLabel = () => { $('mute').textContent = Sound.on ? '소리 켜짐' : '소리 꺼짐'; $('mute').setAttribute('aria-pressed', !Sound.on); };
  $('mute').onclick = () => { Sound.toggle(); muteLabel(); };
  muteLabel();

  // ───────────── 그리기 ─────────────
  let sayT = 0;
  function say(t) { $('drawmsg').textContent = t; clearTimeout(sayT); sayT = setTimeout(() => { $('drawmsg').textContent = ''; }, 5000); }
  Paper.onSay = say;
  Paper.onDown = () => { $('hint').hidden = true; };
  Paper.onChange = it => { $('hint').hidden = it.length > 0; if (!it.length) name = ''; };

  const COLORS = [['#1f2747', '남색'], ['#d62839', '빨강'], ['#f28c28', '주황'], ['#f7c531', '노랑'], ['#3c9b52', '초록'], ['#2f7de1', '파랑'], ['#8e5bd0', '보라'], ['#f29ac0', '분홍'], ['#8a5a36', '갈색'], ['#ffffff', '하양']];
  const mark = (box, on) => [...box.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', on(b)));
  COLORS.forEach(([c, n]) => {
    const b = make('button', 'color'); b.style.setProperty('--c', c); b.title = n; b.setAttribute('aria-label', n);
    b.onclick = () => { Paper.color = c; if (Paper.tool === 'eye' || Paper.tool === 'erase') pick('pen'); mark($('colors'), q => q === b); };
    b.setAttribute('aria-pressed', c === Paper.color);
    $('colors').append(b);
  });
  [[12, '가늘게'], [22, '보통'], [46, '굵게']].forEach(([s, n]) => {
    const b = make('button', 'size'); b.style.setProperty('--s', s / 2 + 'px'); b.title = n; b.setAttribute('aria-label', n);
    b.onclick = () => { Paper.size = s; mark($('sizes'), q => q === b); };
    b.setAttribute('aria-pressed', s === Paper.size);
    $('sizes').append(b);
  });
  function pick(t) { Paper.tool = t; mark($('tools'), b => b.dataset.tool === t); $('paper').dataset.tool = t; }
  $('tools').onclick = e => { if (e.target.dataset.tool) pick(e.target.dataset.tool); };
  pick('pen');
  $('undo').onclick = () => Paper.undo();
  $('flip').onclick = () => Paper.flip();
  $('clear').onclick = () => { if (Paper.items.length) Paper.set([]); };
  $('wordform').onsubmit = e => {
    e.preventDefault();
    const t = $('word').value.trim();
    if (!t) { $('word').focus(); return; }
    if (Paper.write(t)) { name = t; Sound.pop(); }
  };
  KSamples.forEach(s => {
    const b = make('button', 'sample'), c = make('canvas');
    b.append(c, make('span', '', s.name));
    b.onclick = () => { Paper.set(s.items); name = s.name; Sound.pop(); };
    $('samples').append(b);
    requestAnimationFrame(() => Skin.thumb(c, s.items));
  });
  document.addEventListener('keydown', e => {
    if (/INPUT/.test(e.target.tagName)) return;
    if (view === 'draw' && (e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); Paper.undo(); }
    if (view === 'train' && e.key === 'm') $('muscle').click();
  });

  $('go').onclick = () => {
    const d = Paper.items.length ? new Skin.Doodle(Paper.items) : null;
    if (!d || !d.body) { say(Paper.items.length ? '그림이 너무 작아요. 조금 더 크게 그려 주세요.' : '먼저 종이에 아무거나 그려 주세요.'); return; }
    begin(d, trainWorld);
  };

  // ───────────── 연습 ─────────────
  const GOAL = 60;
  let coach = null, trainWorld = 'field', goal = GOAL, held = false, fast = false, looping = false, warm = false, showing = '', waveGen = 0, recSaid = 0;

  function flip(el, text) {
    if (el.dataset.v === text) return;
    el.dataset.v = text;
    while (el.children.length > text.length) el.lastChild.remove();
    [...text].forEach((ch, i) => {
      let d = el.children[i];
      if (!d) { d = make('i'); el.append(d); }
      d.className = ch === '.' ? 'dot' : '';
      if (d.textContent === ch) return;
      d.textContent = ch;
      if (!calm && ch !== '.') d.animate([{ transform: 'rotateX(-80deg)' }, { transform: 'rotateX(0)' }], { duration: 160, easing: 'ease-out' });
    });
  }
  function board() {
    flip($('gen'), String(Math.max(1, coach.gen)).padStart(3, '0'));
    flip($('rec'), Math.max(0, coach.gen ? coach.record : 0).toFixed(1).padStart(4, '0'));
    $('growth').disabled = $('enter').disabled = coach.gen < 5;
    $('hold').textContent = coach.gen >= goal ? '40세대 더' : held ? '계속' : '잠깐 멈춤';
    chart();
  }

  async function begin(doodle, world) {
    coach = new Coach(doodle, world); trainWorld = world;
    goal = GOAL; held = false; warm = true;    // 첫 세대를 보여 주는 동안은 학습을 멈춰 둔다
    mark($('worlds'), b => b.dataset.w === world);
    const me = coach;
    await me.next();
    if (me !== coach) return;
    go('train');
    // 첫 세대는 천천히 보여 준다. 못 걷는 걸 봐야 나중이 놀랍다.
    await wait(fast ? 1500 : 5300);
    if (me !== coach) return;
    warm = false;
    learn();
  }
  async function learn() {
    if (looping) return;
    looping = true;
    while (coach && coach.gen < goal && !held) {
      const me = coach, t = performance.now(), before = me.record;
      if (warm || view !== 'train' || showing === 'growth') { await wait(150); continue; }
      await me.next();
      if (me !== coach) continue;
      board();
      if (me.record > before + 0.05 && me.record > recSaid + 1.5) { recSaid = me.record; Sound.record(); }
      if (me.gen === goal) finishLearning();
      const left = (fast ? 40 : 380) - (performance.now() - t);
      if (left > 0) await wait(left);
    }
    looping = false;
  }
  function finishLearning() { board(); if (view === 'train' && showing !== 'growth') wave(); }

  // 지금 세대를 한꺼번에 뛰게 한다. 앞에 선 진한 낙서가 지금까지의 1등.
  function wave() {
    showing = 'wave'; $('growth').textContent = '성장 비교'; waveGen = coach.gen;
    const first = coach.gen <= 1, over = coach.gen >= goal;
    if (first) recSaid = 0;
    const crowd = over ? [] : coach.crowd.slice(1).map((g, i) => ({ doodle: coach.doodle, genome: g, ghost: true, lane: 0.05 + 0.09 * i }));
    stage.load(coach.world, [...crowd, { doodle: coach.doodle, genome: coach.best, lane: 0.8 }], { limit: over ? E.TRIAL : first ? 5 : 4.5, top: 0 });
    stage.lanes = 1;
    stage.flags = [...new Set([1, 10, 30].filter(g => g < coach.gen))].map(g => ({ x: Math.max(0.2, Math.max(...coach.hist.slice(0, g).map(h => h.f))), label: g + '세대' }));
    stage.onStep = () => { const r = stage.entries[stage.entries.length - 1].run; Sound.step(r.impact); };
    stage.onEnd = async () => {
      const me = coach;
      await wait(over ? 1400 : 250);
      if (view === 'train' && showing === 'wave' && me === coach && !stage.running) wave();
    };
    stage.running = true;
    $('caption').textContent = first ? '1세대: 48마리가 아무렇게나 움직여 봅니다. 아직 아무도 걷는 법을 모릅니다.'
      : over ? `${coach.gen}세대를 거치며 8초에 ${coach.record.toFixed(1)}m를 가게 됐습니다.`
      : `${waveGen}세대: 잘 간 12마리의 움직임을 섞고 조금씩 바꿔서 다음 48마리를 만듭니다.`;
    board();
  }

  $('growth').onclick = () => {
    if (showing === 'growth') { wave(); learn(); return; }
    showing = 'growth';
    $('growth').textContent = '연습으로 돌아가기';
    const n = coach.gen, gs = [1, 5, n >= 40 ? 20 : Math.max(6, n >> 1)].filter(g => g < n);
    const list = gs.map(g => ({ doodle: coach.doodle, genome: coach.hist[g - 1].g, label: g + '세대' }));
    list.push({ doodle: coach.doodle, genome: coach.best, label: '지금', color: '#f6c12d' });
    stage.load(coach.world, list, { limit: E.TRIAL, zoom: 0.09, top: 0 });
    stage.onStep = () => Sound.step(stage.entries[list.length - 1].run.impact);
    stage.onEnd = () => {
      stage.entries.forEach((e, i) => { e.label = `${list[i].label} ${e.dist.toFixed(1)}m`; });
      $('caption').textContent = '같은 몸, 같은 8초. 달라진 건 근육을 움직이는 순서뿐입니다.';
      stage.draw();
    };
    $('caption').textContent = '각 세대의 1등이 나란히 8초 동안 달립니다.';
    stage.running = true;
  };
  $('hold').onclick = () => {
    if (coach.gen >= goal) { goal = coach.gen + 40; held = false; } else held = !held;
    if (showing === 'growth') $('growth').click();
    board(); learn();
  };
  $('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', fast); };
  $('muscle').onclick = () => { stage.muscle = !stage.muscle; $('muscle').setAttribute('aria-pressed', stage.muscle); };
  function worldButtons(box, on) {
    Object.entries(E.WORLDS).forEach(([k, w]) => { const b = make('button', '', w.name); b.dataset.w = k; b.onclick = () => on(k); box.append(b); });
  }
  worldButtons($('worlds'), k => { if (k !== coach.world) { begin(coach.doodle, k); } });

  // ───────────── 그래프 ─────────────
  const NS = 'http://www.w3.org/2000/svg';
  function chart() {
    const h = coach.hist, n = Math.max(goal, h.length), top = Math.max(5, Math.ceil(Math.max(...h.map(q => q.f), 0) / 5) * 5);
    const x = i => 30 + (i / Math.max(1, n - 1)) * 240, y = v => 98 - Math.max(0, v) / top * 84;
    const s = $('chart'); s.replaceChildren();
    const add = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; s.append(e); return e; };
    [0, top / 2, top].forEach(v => { add('line', { x1: 30, x2: 270, y1: y(v), y2: y(v), class: 'grid' }); add('text', { x: 25, y: y(v) + 4, 'text-anchor': 'end' }, v); });
    add('text', { x: 30, y: 114 }, '1세대'); add('text', { x: 270, y: 114, 'text-anchor': 'end' }, n + '세대');
    if (h.length > 1) add('polyline', { points: h.map((q, i) => `${x(i)},${y(q.f)}`).join(' '), class: 'ln' });
    if (h.length) add('circle', { cx: x(h.length - 1), cy: y(h[h.length - 1].f), r: 4, class: 'pt' });
    s.onpointermove = e => {
      const b = s.getBoundingClientRect(), i = Math.max(0, Math.min(h.length - 1, Math.round(((e.clientX - b.left) / b.width * 280 - 30) / 240 * (n - 1))));
      if (!h[i]) return;
      $('tip').hidden = false; $('tip').textContent = `${i + 1}세대 1등 ${h[i].f.toFixed(1)}m`;
    };
    s.onpointerleave = () => { $('tip').hidden = true; };
  }

  // ───────────── 선수 명단 ─────────────
  const KEY = 'kkumteul_roster_v1';
  let mine = [];
  try { mine = (JSON.parse(localStorage.getItem(KEY)) || []).filter(a => a && a.items && a.genome); } catch (_) {}
  const stock = ATHLETES.map(a => ({ ...a, id: 'stock-' + a.sample, items: KSamples.find(s => s.id === a.sample).items }));
  const chosen = new Set();
  const doodles = new Map();
  const doodleOf = a => { if (!doodles.has(a.id)) doodles.set(a.id, new Skin.Doodle(a.items)); return doodles.get(a.id); };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mine)); return true; } catch (_) { return false; } }

  $('enter').onclick = () => { $('namebox').hidden = false; $('pname').value = name || `선수 ${mine.length + 1}`; $('pname').select(); $('pname').focus(); };
  $('namecancel').onclick = () => { $('namebox').hidden = true; };
  $('namebox').onsubmit = async e => {
    e.preventDefault();
    const c = coach, ok1 = $('namebox').querySelector('.main');
    if (ok1.disabled) return;
    ok1.disabled = true; ok1.textContent = '예선 뛰는 중';
    const genome = await c.pick();
    ok1.disabled = false; ok1.textContent = '등록하기';
    if (c !== coach || view !== 'train') return;
    const a = { id: 'm' + Date.now(), name: $('pname').value.trim() || '이름 없음', items: coach.doodle.items, genome: [...genome].map(v => +v.toFixed(3)), world: coach.world, gen: coach.gen, dist: +coach.record.toFixed(1) };
    mine.unshift(a);
    if (chosen.size >= 6) chosen.delete([...chosen].find(k => k.startsWith('stock')) || [...chosen][0]);
    chosen.add(a.id);
    const ok = save();
    go('race');
    if (!ok) $('racenote').textContent = '저장 공간이 꽉 차서 이 선수는 창을 닫으면 사라집니다.';
  };

  // ───────────── 운동회 ─────────────
  let raceWorld = 'field', raceToken = 0;
  worldButtons($('raceworlds'), k => { raceWorld = k; lineup(); });
  function lineup() {
    raceToken++;
    $('lineup').hidden = false; $('result').hidden = true; $('call').textContent = ''; $('count').textContent = '';
    const all = [...mine, ...stock];
    if (!chosen.size) all.slice(0, 4).forEach(a => chosen.add(a.id));
    for (const k of [...chosen]) if (!all.some(a => a.id === k)) chosen.delete(k);
    $('roster').replaceChildren(...all.map(a => {
      const box = make('div', 'card'), b = make('button', 'who'), c = make('canvas');
      b.setAttribute('aria-pressed', chosen.has(a.id));
      b.append(c, make('b', '', a.name), make('span', '', `${E.WORLDS[a.world].name}에서 ${a.gen}세대`));
      b.onclick = () => {
        if (chosen.has(a.id)) chosen.delete(a.id);
        else if (chosen.size >= 6) { $('racenote').textContent = '한 번에 여섯까지 달릴 수 있습니다. 한 명을 빼고 골라 주세요.'; return; }
        else chosen.add(a.id);
        Sound.pop(); mark2();
      };
      box.append(b);
      if (!a.sample) {
        const x = make('button', 'del', '빼기'); x.setAttribute('aria-label', a.name + ' 명단에서 지우기');
        x.onclick = () => { if (confirm(`${a.name} 선수를 명단에서 지울까요?`)) { mine = mine.filter(q => q !== a); save(); lineup(); } };
        box.append(x);
      }
      box.dataset.id = a.id;
      requestAnimationFrame(() => Skin.thumb(c, a.items));
      return box;
    }));
    mark($('raceworlds'), b => b.dataset.w === raceWorld);
    mark2();
  }
  function mark2() {
    [...$('roster').children].forEach(c => c.firstChild.setAttribute('aria-pressed', chosen.has(c.dataset.id)));
    $('picked').textContent = `${chosen.size}명 골랐습니다 (최대 6명)`;
    $('start').disabled = chosen.size < 1;
    const list = picks(), away = list.filter(a => a.world !== raceWorld);
    $('racenote').textContent = away.length ? `${away.length}명은 ${E.WORLDS[raceWorld].name}에서 달려 본 적이 없습니다.` : '';
    stage.load(raceWorld, list.map(a => ({ doodle: doodleOf(a), genome: a.genome, label: a.name, a })), { finish: 20, zoom: 0.085, top: 0 });
  }
  const picks = () => [...mine, ...stock].filter(a => chosen.has(a.id));
  $('start').onclick = $('again').onclick = () => race();
  $('relineup').onclick = lineup;

  async function race() {
    const me = ++raceToken, list = picks(), LIMIT = 40;
    $('lineup').hidden = true; $('result').hidden = true; $('call').textContent = '';
    // 경기마다 땅이 1~2cm쯤 다르게 울퉁불퉁하다. 모두에게 똑같은 땅이다.
    const bump = E.bumpOf(Math.random);
    stage.load(raceWorld, list.map(a => ({ doodle: doodleOf(a), genome: a.genome, label: a.name, a })), { finish: 20, zoom: 0.085, limit: LIMIT, bump, top: 0 });
    for (const t of ['제자리에', '준비']) { $('count').textContent = t; Sound.beep(); await wait(850); if (me !== raceToken) return; }
    $('count').textContent = '땅!'; Sound.bang();
    let ranks = 0, leader = null, said = -9, tm = 0;
    const call = (t, force) => { if (force || stage.t - said > 1.6) { $('call').textContent = t; said = stage.t; } };
    const up0 = new Map();
    const top = e => { const c = e.run, b = e.doodle.body, q = b.cells[b.cells.length >> 1].n; return c.y[q[0]] + c.y[q[1]] - c.y[q[2]] - c.y[q[3]]; };
    stage.entries.forEach(e => up0.set(e, true));
    stage.onFinish = e => {
      e.rank = ++ranks;
      if (ranks === 1) Sound.win(); else Sound.pop();
      call(ranks === 1 ? `${e.a.name}, 1등으로 들어옵니다! ${e.done.toFixed(1)}초` : `${e.a.name}, ${ranks}등`, true);
      if (ranks >= Math.min(3, stage.entries.length)) stage.limit = Math.min(stage.limit, stage.t + 12);
    };
    stage.onStep = () => {
      const es = stage.entries;
      Sound.step(Math.max(...es.map(e => e.run.impact)) * 0.7);
      if (stage.t > 1 && $('count').textContent) $('count').textContent = '';
      if (stage.t < 1.5) return;
      const s = es.filter(e => !e.done).sort((a, b) => b.dist - a.dist);
      if (!s.length) return;
      if (leader && leader.done) leader = s[0];
      for (const e of s) {
        const u = top(e) > 0;
        if (u !== up0.get(e) && stage.t - (e.flipT || -9) > 5) { up0.set(e, u); e.flipT = stage.t; if (!u) call(`${e.a.name}, 뒤집혔습니다! 그래도 갑니다`); return; }
      }
      if (s[0] !== leader && (!leader || s[0].dist > leader.dist + 0.3)) { const f = leader; leader = s[0]; call(f ? `${leader.a.name}, ${f.a.name} 앞지릅니다!` : `${leader.a.name}, 앞서 나갑니다`); return; }
      if (stage.t - tm > 3.5 && s.length > 1) {
        tm = stage.t;
        const back = s.find(e => e.dist < -0.3), z = s[s.length - 1];
        if (back) call(`${back.a.name}, 반대로 가고 있습니다`);
        else if (s[0].dist - s[1].dist < 0.7) call(`${s[0].a.name}와 ${s[1].a.name}, 막상막하입니다`.replace(/(.)와 /, (m, c) => { const k = c.charCodeAt(0) - 0xac00; return c + (k >= 0 && k < 11172 && k % 28 ? '과 ' : '와 '); }));
        else if (z.dist < 2) call(`${z.a.name}, 아직 출발선 근처입니다`);
        else call(`${leader.a.name}, ${(20 - s[0].dist).toFixed(0)}m 남았습니다`);
      }
    };
    stage.onEnd = async () => {
      const s = [...stage.entries].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.dist - a.dist);
      s.forEach((e, i) => { e.rank = i + 1; });
      await wait(900);
      if (me !== raceToken) return;
      $('call').textContent = '';
      $('ranks').replaceChildren(...s.map((e, i) => {
        const li = make('li'), c = make('canvas');
        li.append(make('span', 'stamp', i + 1), c, make('b', '', e.a.name), make('span', 'rec', e.done ? `${e.done.toFixed(1)}초` : `${Math.max(0, e.dist).toFixed(1)}m까지`));
        requestAnimationFrame(() => Skin.thumb(c, e.a.items));
        return li;
      }));
      $('result').hidden = false;
    };
    stage.running = true;
  }

  // ───────────── 매 프레임 ─────────────
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    if (view !== 'draw') { stage.tick(dt); stage.draw(dt); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  go('draw');
  window.__k = { stage, get coach() { return coach; } };
})();
