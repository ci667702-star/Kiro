(function (WX) {
  'use strict';
  const U = WX.U, A = WX.Audio, FX = WX.FX;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let g = null;
  const UI = WX.UI = { busy: false, selected: null, lastPlayed: null };
  const scr = () => $('#screen');

  /* ═════════════ 공통 도우미 ═════════════ */
  function kw(s) {
    return s.replace(/\{([^}]+)\}/g, (m, k) => `<span class="kw" data-tip="<b>${k}</b><br>${U.esc(WX.KEYWORDS[k] || '')}">${k}</span>`);
  }
  UI.kw = kw;
  const TYPE_NAME = { attack: '공격 초식', skill: '기공', power: '심법', curse: '저주' };
  function cardHTML(c, opt = {}) {
    const d = WX.CARDS[c.id], up = opt.forceUp || c.up;
    const P = g.descHelper(!opt.live);
    const cost = d.unplayable ? '' : (up && d.costU !== undefined ? d.costU : d.cost);
    const cheap = up && d.costU !== undefined && d.costU < d.cost;
    const ex = (up && d.exhaustU !== undefined ? d.exhaustU : d.exhaust) ? ' {소멸}.' : '';
    const hl = [...d.hanja].length;
    const name = d.name + (up ? '<sup>+</sup>' : '');
    return `<div class="card t-${d.type} s-${d.school} r-${d.rarity}${up ? ' up' : ''}" data-uid="${c.uid}">
      ${cost !== '' ? `<div class="c-cost${cheap ? ' cheap' : ''}">${cost}</div>` : ''}
      <div class="c-name${d.name.length > 5 ? ' long' : ''}">${name}</div>
      <div class="c-art"><span class="l${Math.min(5, hl)}">${d.hanja}</span></div>
      <div class="c-type">${TYPE_NAME[d.type]}${d.rarity === 'legend' ? ' · 절세' : d.rarity === 'rare' ? ' · 상승' : ''}</div>
      <div class="c-desc"><div>${kw(d.desc(up, P) + ex)}</div></div>
    </div>`;
  }
  UI.cardHTML = cardHTML;
  function relicTip(id) { const r = WX.RELICS[id]; return `<b>${r.name}</b>${r.rarity === 'boss' ? ' (우두머리 보물)' : ''}<br>${kw(r.desc)}`; }
  function potionTip(id) { const p = WX.POTIONS[id]; return `<b>${p.name}</b><br>${kw(p.desc)}${p.outside ? '<br><i>전투 밖에서도 사용 가능</i>' : ''}`; }
  function toast(msg) { const d = document.createElement('div'); d.textContent = msg; $('#toast').appendChild(d); setTimeout(() => d.remove(), 2000); }
  UI.toast = toast;
  function float(x, y, text, cls = '') {
    const d = document.createElement('div'); d.className = 'float ' + cls; d.innerHTML = text;
    d.style.left = x + 'px'; d.style.top = y + 'px'; $('#floats').appendChild(d);
    setTimeout(() => d.remove(), 1400);
  }
  function unitEl(u) { if (!u) return null; return $(`.unit[data-uid="${u.uid}"]`); }
  function center(el, dy = 0) { if (!el) return null; const s = el.querySelector('.seal-wrap') || el; const r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 + dy }; }
  function shakeScreen() { const a = $('#app'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
  function pulse(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  const floatOffset = new Map();
  function fpos(u) { const el = unitEl(u); const c = center(el, -20); if (!c) return null; const k = floatOffset.get(u.uid) || 0; floatOffset.set(u.uid, (k + 1) % 4); setTimeout(() => floatOffset.set(u.uid, 0), 600); return { x: c.x + (k % 2 ? 26 : -26) * Math.ceil(k / 2), y: c.y - k * 18 }; }

  /* ═════════════ 툴팁 ═════════════ */
  function setupTooltip() {
    const tt = $('#tooltip');
    document.addEventListener('mouseover', e => {
      const t = e.target.closest('[data-tip]');
      if (!t) { tt.classList.add('hidden'); return; }
      tt.innerHTML = t.dataset.tip; tt.classList.remove('hidden');
    });
    document.addEventListener('mousemove', e => {
      if (tt.classList.contains('hidden')) return;
      const w = tt.offsetWidth, h = tt.offsetHeight;
      let x = e.clientX + 16, y = e.clientY + 16;
      if (x + w > innerWidth - 8) x = e.clientX - w - 12;
      if (y + h > innerHeight - 8) y = e.clientY - h - 12;
      tt.style.left = x + 'px'; tt.style.top = y + 'px';
    });
  }

  /* ═════════════ 게임 이벤트 → 연출 ═════════════ */
  function onGame(type, d) {
    if (!g.cb && !['heal', 'gold', 'relic', 'hurt'].includes(type)) return;
    switch (type) {
      case 'damage': {
        const p = fpos(d.u); if (!p) break;
        const el = unitEl(d.u);
        if (d.amt > 0) {
          const big = d.amt >= 20;
          const cls = d.kind === 'poison' ? 'poison' : d.kind === 'bleed' ? 'bleed' : 'dmg';
          float(p.x, p.y, d.amt, cls + (big ? ' big' : ''));
          const c = center(el);
          if (d.kind === 'poison') FX.splash(c.x, c.y, { c: '94,139,58', n: 10, power: .6 });
          else if (d.kind === 'bleed') FX.splash(c.x, c.y, { c: '142,28,21', n: 12, power: .7 });
          else {
            const red = d.u.isPlayer ? '142,28,21' : (d.fx === 'plum' ? '212,88,122' : '20,16,14');
            FX.splash(c.x, c.y, { c: red, n: 10 + Math.min(30, d.amt), power: .7 + Math.min(1.2, d.amt / 25) });
            if (d.src && d.src.isPlayer) {
              if (d.fx === 'plum') { FX.petalBurst(c.x, c.y, 10); FX.slash(c.x, c.y, { c: '178,68,94' }); }
              else if (d.fx === 'dragon') { FX.slash(c.x, c.y, { c: '154,116,64', w: 28, len: 240, angle: 0 }); if (Math.random() < .3) FX.glyph(c.x, c.y - 30, '龍', '154,116,64', 110); }
              else if (d.fx === 'dart') FX.slash(c.x, c.y, { c: '63,110,74', w: 5, len: 160, angle: (Math.random() - .5) * .3 });
              else FX.slash(c.x, c.y);
            }
          }
          A.sfx(big ? 'heavy' : 'hit', d.amt);
          if (big || (d.u.isPlayer && d.amt >= 12)) shakeScreen();
        } else if (d.blocked > 0) { float(p.x, p.y, '막음', 'block'); A.sfx('blocked'); const c = center(el); FX.ring(c.x, c.y); }
        pulse(el, 'hit');
        updateUnit(d.u);
        break;
      }
      case 'block': { const p = fpos(d.u); if (p) { float(p.x, p.y, `+${d.amt} 강기`, 'block'); const c = center(unitEl(d.u)); FX.ring(c.x, c.y); } A.sfx('block'); updateUnit(d.u); break; }
      case 'heal': { if (d.u) { const p = fpos(d.u); if (p) { float(p.x, p.y, `+${d.amt}`, 'heal'); FX.sparks(p.x, p.y + 30, '80,160,90'); } updateUnit(d.u); } A.sfx('heal'); renderHUD(); break; }
      case 'status': {
        if (d.quiet) { updateUnit(d.u); break; }
        const S = WX.STATUS[d.key]; const p = fpos(d.u);
        if (p && S) float(p.x, p.y + 30, `${S.name} ${d.n > 0 ? '+' : ''}${S.flag ? '' : d.n}`, S.debuff ? 'debuffT' : 'buff');
        if (S) A.sfx(S.debuff ? (d.key === 'poison' ? 'poison' : 'debuff') : 'buff');
        updateUnit(d.u); break;
      }
      case 'death': {
        const el = unitEl(d.u); if (!el) break;
        const c = center(el);
        if (!d.u.isPlayer) {
          FX.splash(c.x, c.y, { n: 50, power: 2 }); FX.glyph(c.x, c.y, d.flee ? '逃' : '死', '20,16,14', 120);
          if (d.flee) float(c.x, c.y, '도주', 'txt');
          setTimeout(() => { el.classList.add('dead'); setTimeout(() => el.classList.add('gone'), 650); }, 120);
        } else { FX.splash(c.x, c.y, { c: '142,28,21', n: 70, power: 2.4 }); }
        A.sfx('death'); break;
      }
      case 'revive': { const p = fpos(d.u); if (p) float(p.x, p.y, '되살아났다!', 'call'); updateUnit(d.u); break; }
      case 'immune': { const p = fpos(d.u); if (p) float(p.x, p.y, d.text || '면역', 'txt'); break; }
      case 'stunned': { const p = fpos(d.u); if (p) float(p.x, p.y, '점혈되어 움직이지 못한다', 'txt'); break; }
      case 'enemyAct': { const c = center(unitEl(d.u), -110); if (c) float(c.x, c.y, d.intent.name, 'call'); break; }
      case 'say': speech(d.u, d.text); break;
      case 'summon': { syncEnemies(); break; }
      case 'phase': { const c = center(unitEl(d.u)); if (c) { FX.glyph(c.x, c.y, '解體', '168,35,28', 160); FX.splash(c.x, c.y, { c: '168,35,28', n: 60, power: 2.5 }); } A.sfx('gong'); A.setMood('boss'); shakeScreen(); break; }
      case 'play': {
        const t = d.def.type; A.sfx(t === 'attack' ? 'attack' : t === 'power' ? 'power' : 'skill');
        if (t === 'power') { const c = center(unitEl(g.p)); FX.glyph(c.x, c.y - 40, d.def.hanja, '180,138,60', 80); FX.sparks(c.x, c.y, '224,187,98', 24); }
        break;
      }
      case 'shuffle': toast('버린 초식을 다시 섞는다'); break;
      case 'energy': syncEnergy(); break;
      case 'relic': { const el = $(`#hud .relic[data-id="${d.id}"]`); pulse(el, 'flash'); if (d.gained) A.sfx('select'); break; }
      case 'gold': if (d.n > 0) A.sfx('coin'); renderHUD(); break;
      case 'addCard': { if (g.cb && d.card) { const p = fpos(g.p); if (p) float(p.x, p.y + 40, `${WX.CARDS[d.card.id].name} 추가`, 'debuffT'); } syncPiles(); break; }
      case 'potion': { const P = WX.POTIONS[d.id]; if (g.cb) { const c = center(unitEl(g.p)); FX.glyph(c.x, c.y - 40, P.hanja, '180,138,60', 70); } A.sfx('heal'); break; }
    }
  }
  function speech(u, text) {
    const el = unitEl(u); if (!el) return;
    const old = el.querySelector('.speech'); if (old) old.remove();
    const s = document.createElement('div'); s.className = 'speech'; s.textContent = text; el.appendChild(s);
    setTimeout(() => s.remove(), 3200);
  }

  /* ═════════════ HUD ═════════════ */
  function renderHUD() {
    const hud = $('#hud'); if (!g.run) { hud.classList.add('hidden'); return; }
    hud.classList.remove('hidden');
    const r = g.run, h = g.hero;
    const hp = g.cb ? g.cb.p.hp : r.hp, mhp = g.cb ? g.cb.p.maxHp : r.maxHp;
    const R = WX.REALMS[r.realm], N = WX.REALMS[r.realm + 1];
    const pct = N ? ((r.insight - R.need) / (N.need - R.need) * 100) : 100;
    const act = WX.ACTS[r.act];
    hud.innerHTML = `
      <div class="h-hero" data-tip="<b>${h.passive.name}</b><br>${U.esc(kw(h.passive.desc))}" style="color:${h.color}">${h.name}<small>${h.title}</small></div>
      <div class="h-stat h-hp" data-tip="체력"><span class="ic">血</span>${hp} / ${mhp}</div>
      <div class="h-stat h-gold" data-tip="은자"><span class="ic">銀</span>${r.gold}</div>
      <div class="h-realm" data-tip="<b>경지: ${R.name}(${R.hanja})</b><br>깨달음 ${r.insight}${N ? ` / ${N.need}<br>다음 경지 <b>${N.name}</b>: ${N.bonus}` : '<br>무의 극에 이르렀다.'}">
        <div class="rn"><b>${R.hanja}</b>${R.name} 고수</div><div class="bar"><div style="width:${pct}%"></div></div></div>
      <div class="h-potions">${r.potions.map((p, i) => p ? `<div class="pot full" data-pot="${i}" data-tip="${U.esc(potionTip(p))}<br><i>클릭하여 사용</i>">${WX.POTIONS[p].hanja[0]}</div>` : `<div class="pot" data-tip="빈 영약 자리"></div>`).join('')}</div>
      <div class="h-relics">${r.relics.map(id => `<span class="relic${WX.RELICS[id].rarity === 'boss' ? ' boss' : ''}" data-id="${id}" data-tip="${U.esc(relicTip(id))}">${WX.RELICS[id].hanja}</span>`).join('')}</div>
      <div class="h-right"><span>第${'一二三'[r.act - 1]}章 ${act.name} · ${r.floor}층${g.asc ? ` · <b class="h-asc" data-tip="${U.esc(ascTip(g.asc))}">${WX.ASC[g.asc].hanja}</b>` : ''}</span>
        <button class="h-btn" data-act="deck">초식록 ${r.deck.length}</button>
        <button class="h-btn snd" data-act="sfx">${A.sfxOn ? '효과음 ●' : '효과음 ○'}</button>
        <button class="h-btn snd" data-act="music">${A.musicOn ? '음악 ●' : '음악 ○'}</button>
        <button class="h-btn" data-act="menu">쉬어가기</button>
      </div>`;
    hud.onclick = e => {
      const pot = e.target.closest('[data-pot]');
      if (pot) return potionMenu(+pot.dataset.pot);
      const b = e.target.closest('[data-act]'); if (!b) return;
      A.sfx('click');
      if (b.dataset.act === 'deck') showDeck(r.deck, '초식록', `지닌 초식 ${r.deck.length}개`);
      if (b.dataset.act === 'sfx') { A.sfxOn = !A.sfxOn; A.savePref(); renderHUD(); }
      if (b.dataset.act === 'music') { A.musicOn = !A.musicOn; A.savePref(); renderHUD(); }
      if (b.dataset.act === 'menu') pauseMenu();
    };
  }
  UI.renderHUD = renderHUD;
  function ascTip(n) { return `<b>${WX.ASC[n].name}</b><br>` + (n ? WX.ASC.slice(1, n + 1).map(a => '· ' + a.desc).join('<br>') : WX.ASC[0].desc); }
  function pauseMenu() {
    // 적의 차례나 승패 연출 중에는 진행 중인 타이머가 있어 나갈 수 없다
    if (UI.busy || (g.cb && g.cb.result)) return toast('지금은 멈출 수 없다');
    const onMap = !!$('.map-screen');
    modal(`<h2 class="mid">잠시 쉬어간다<small>休息</small></h2>
      <div class="panel pause-note">${onMap ? '여정은 이미 저장되어 있다.' : '여정은 마지막으로 지도를 본 때에 저장되어 있다.<br>지금 나가면 이번 장소는 처음부터 다시 고르게 된다.'}</div>
      <div class="modal-foot mid" style="margin-top:20px">
        <button class="btn ink" data-m="close">계속한다</button>
        <button class="btn ink" data-m="title">처음 화면으로</button>
        <button class="btn red" data-m="giveup">여정을 포기한다</button></div>`, b => {
      if (b === 'close') closeModal();
      if (b === 'title') { closeModal(); showTitle(); }
      if (b === 'giveup') modal(`<h2 class="mid">정말 검을 내려놓겠는가?<small>이 여정은 무림록에 패배로 남고, 이어갈 수 없다</small></h2>
        <div class="modal-foot mid" style="margin-top:30px"><button class="btn red" data-m="ok">포기한다</button><button class="btn ink" data-m="back">돌아간다</button></div>`, c => {
        closeModal(); if (c === 'ok') showEnd(false);
      });
    });
  }
  function potionMenu(i) {
    const id = g.run.potions[i]; if (!id) return;
    const P = WX.POTIONS[id];
    const usable = g.cb ? !UI.busy && !g.cb.result : P.outside;
    modal(`<h2>${P.name}<small>${P.hanja}</small></h2>
      <div class="panel" style="padding:24px 30px;margin-top:20px;font-size:16px;max-width:420px;text-align:center">${kw(P.desc)}</div>
      <div class="modal-foot" style="margin-top:20px">
        <button class="btn ink" data-m="use" ${usable ? '' : 'disabled'}>복용한다</button>
        <button class="btn ink" data-m="drop">버린다</button>
        <button class="btn ink" data-m="close">닫기</button></div>`, b => {
      if (b === 'use') { g.usePotion(i); closeModal(); renderHUD(); if (g.cb) { sync(); afterAction(); } }
      else if (b === 'drop') { g.discardPotion(i); closeModal(); renderHUD(); }
      else closeModal();
    });
  }

  /* ═════════════ 모달 ═════════════ */
  function modal(html, onBtn) {
    const m = $('#modal'); m.innerHTML = html; m.classList.remove('hidden');
    m.onclick = e => { const b = e.target.closest('[data-m]'); if (b) { A.sfx('click'); onBtn && onBtn(b.dataset.m, b, e); } else if (e.target === m) { /* 바깥 클릭 무시 */ } };
  }
  function closeModal() { const m = $('#modal'); m.classList.add('hidden'); m.innerHTML = ''; }
  UI.closeModal = closeModal;
  function sortDeck(cards) {
    const o = { attack: 0, skill: 1, power: 2, curse: 3 };
    return cards.slice().sort((a, b) => { const A1 = WX.CARDS[a.id], B1 = WX.CARDS[b.id]; return o[A1.type] - o[B1.type] || A1.name.localeCompare(B1.name); });
  }
  function showDeck(cards, title, sub, keepOrder) {
    const list = keepOrder ? cards : sortDeck(cards);
    modal(`<h2>${title}<small>${sub || ''}</small></h2>
      <div class="deck-grid">${list.map(c => cardHTML(c)).join('') || '<p style="color:#cdbb9b">비어 있다.</p>'}</div>
      <div class="modal-foot"><button class="btn ink" data-m="close">닫기</button></div>`, () => closeModal());
  }
  UI.showDeck = showDeck;
  // 카드 고르기 (강화/제거)
  function pickCard(mode, onDone, cancellable = true) {
    const cards = sortDeck(g.run.deck.filter(c => mode === 'upgrade' ? g.canUpgrade(c) : true));
    const title = mode === 'upgrade' ? '참오(參悟) — 강화할 초식' : '산공(散功) — 잊을 초식';
    if (!cards.length) { toast(mode === 'upgrade' ? '강화할 초식이 없다' : '버릴 초식이 없다'); onDone(false); return; }
    modal(`<h2>${title}<small>${mode === 'upgrade' ? '초식을 골라 한 단계 높인다' : '덱에서 영원히 제거된다'}</small></h2>
      <div class="deck-grid pick">${cards.map(c => cardHTML(c)).join('')}</div>
      <div class="modal-foot">${cancellable ? '<button class="btn ink" data-m="cancel">그만둔다</button>' : ''}</div>`, (b) => {
      if (b === 'cancel') { closeModal(); onDone(false); }
    });
    $('#modal .deck-grid').onclick = e => {
      const el = e.target.closest('.card'); if (!el) return;
      const c = g.run.deck.find(x => x.uid === el.dataset.uid); if (!c) return;
      A.sfx('select');
      if (mode === 'upgrade') {
        modal(`<h2>이 초식을 연마하겠는가?</h2><div class="confirm-box">${cardHTML(c)}<div class="arrow">➜</div>${cardHTML(c, { forceUp: true })}</div>
          <div class="modal-foot" style="margin-top:30px"><button class="btn red" data-m="ok">연마한다</button><button class="btn ink" data-m="back">다시 고른다</button></div>`, b => {
          if (b === 'ok') { g.upgradeCard(c.uid); closeModal(); A.sfx('power'); toast(`「${WX.CARDS[c.id].name}」 강화!`); onDone(true); }
          else pickCard(mode, onDone, cancellable);
        });
      } else {
        modal(`<h2>이 초식을 잊겠는가?</h2><div class="confirm-box">${cardHTML(c)}</div>
          <div class="modal-foot" style="margin-top:30px"><button class="btn red" data-m="ok">잊는다</button><button class="btn ink" data-m="back">다시 고른다</button></div>`, b => {
          if (b === 'ok') { onDone(c.uid); closeModal(); A.sfx('debuff'); }
          else pickCard(mode, onDone, cancellable);
        });
      }
    };
  }
  UI.pickCard = pickCard;

  /* ═════════════ 오버레이 (장 시작, 경지 돌파) ═════════════ */
  function overlay(html, theme) {
    return new Promise(res => {
      const o = $('#overlay'); o.innerHTML = html + '<div class="ov-hint">클릭하여 계속</div>'; o.classList.remove('hidden');
      const t0 = Date.now();
      o.onclick = () => { if (Date.now() - t0 < 700) return; o.classList.add('hidden'); o.innerHTML = ''; res(); };
    });
  }
  async function processNotices() {
    while (g.notices.length) {
      const n = g.notices.shift();
      if (n.type === 'act') {
        const a = WX.ACTS[n.act]; FX.setTheme(a.theme); A.sfx('gong');
        await overlay(`<div class="ov-chapter">第${'一二三'[n.act - 1]}章</div><div class="ov-hanja${n.act > 1 ? ' red' : ''}" style="font-size:min(18vh,160px)">${a.hanja}</div><div class="ov-title">${a.name}</div><div class="ov-sub">${g.actDesc()}</div>`);
      } else if (n.type === 'realm') {
        const R = WX.REALMS[n.realm]; A.sfx('realm');
        await overlay(`<div class="ov-chapter">境地突破</div><div class="ov-hanja">${R.hanja}</div><div class="ov-title">${R.name}의 경지에 올랐다</div><div class="ov-sub">${R.bonus}</div>`);
        renderHUD();
      }
    }
  }

  /* ═════════════ 타이틀 ═════════════ */
  function showTitle() {
    g.run = null; g.cb = null; renderHUD(); FX.setTheme('title'); A.setMood('calm');
    const has = g.hasSave();
    scr().innerHTML = `<div class="title-screen">
      <div class="title-calli"><div class="title-big">劍路</div><div class="seal title-seal">江湖</div></div>
      <div class="title-side">
        <div class="title-sub">검로 · 강호유랑기</div>
        <div class="title-poem"><b>十年磨一劍 霜刃未曾試</b><br>십 년을 갈아온 한 자루 검, 서릿발 칼날을 아직 시험해 보지 못했네. — 가도(賈島), 「검객」</div>
        <div class="menu">
          <button class="btn" data-a="new">새로운 여정</button>
          <button class="btn" data-a="cont" ${has ? '' : 'disabled'}>여정 이어가기</button>
          <button class="btn" data-a="record">무림록</button>
          <button class="btn" data-a="help">강호 안내</button>
        </div>
      </div>
      <div class="sound-ctl"><button class="icon-btn ${A.sfxOn ? '' : 'off'}" data-a="sfx" data-tip="효과음">音</button><button class="icon-btn ${A.musicOn ? '' : 'off'}" data-a="music" data-tip="배경 음악">樂</button></div>
      <div class="title-foot">무협 덱빌딩 로그라이크 · 모든 그림과 소리는 코드로 그려졌다</div>
    </div>`;
    scr().onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) return; A.sfx('click');
      const a = b.dataset.a;
      if (a === 'new') { if (has && !confirm('저장된 여정이 사라집니다. 새로 시작할까요?')) return; showSelect(); }
      if (a === 'cont') { if (g.load()) { goMap(); } }
      if (a === 'record') showRecord();
      if (a === 'help') showHelp();
      if (a === 'sfx') { A.sfxOn = !A.sfxOn; A.savePref(); b.classList.toggle('off', !A.sfxOn); }
      if (a === 'music') { A.musicOn = !A.musicOn; A.savePref(); b.classList.toggle('off', !A.musicOn); }
    };
  }
  UI.showTitle = showTitle;
  function showSelect() {
    const m = g.meta() || { wins: {} };
    const maxAsc = g.maxAsc();
    let asc = U.clamp(UI.asc == null ? maxAsc : UI.asc, 0, maxAsc);
    scr().innerHTML = `<div class="select-screen">
      <div class="screen-title">누구의 길을 걷겠는가<small>CHOOSE YOUR PATH</small></div>
      <div class="heroes">${Object.values(WX.HEROES).map(h => `
        <div class="hero-card" data-h="${h.id}" style="--hc:${h.color}">
          ${m.wins[h.id] ? `<div class="wins">천마 격파 ${m.wins[h.id]}회</div>` : ''}
          <div class="hg">${h.hanja}</div><div class="hn">${h.name}</div><div class="ht">${h.schoolName} · ${h.title}</div>
          <div class="hl">${h.lore}</div>
          <div class="hs">체력 <b>${h.hp}</b> · ${h.style}<br><b>${h.passive.name}</b> ${kw(h.passive.desc)}</div>
        </div>`).join('')}</div>
      ${maxAsc ? '<div class="asc-row"><button class="icon-btn" data-asc="-1">－</button><div class="asc-info"></div><button class="icon-btn" data-asc="1">＋</button></div>' : ''}
      <button class="btn" data-back>돌아간다</button></div>`;
    const drawAsc = () => {
      if (!maxAsc) return;
      $('.asc-info').innerHTML = `<b>${WX.ASC[asc].name}</b><small>${asc ? WX.ASC.slice(1, asc + 1).map(a => a.desc).join(' · ') : WX.ASC[0].desc}</small>`;
      $('[data-asc="-1"]').classList.toggle('off', asc <= 0); $('[data-asc="1"]').classList.toggle('off', asc >= maxAsc);
    };
    drawAsc();
    scr().onclick = async e => {
      const st = e.target.closest('[data-asc]');
      if (st) { A.sfx('click'); asc = UI.asc = U.clamp(asc + +st.dataset.asc, 0, maxAsc); return drawAsc(); }
      if (e.target.closest('[data-back]')) { A.sfx('click'); return showTitle(); }
      const c = e.target.closest('[data-h]'); if (!c) return;
      A.sfx('select');
      g.newRun(c.dataset.h, asc);
      const h = g.hero;
      await overlay(`<div class="ov-hanja" style="color:${h.color}">${h.hanja}</div><div class="ov-title">${h.name}</div><div class="ov-sub">${h.intro}</div>`);
      goMap();
    };
  }

  /* ═════════════ 지도 ═════════════ */
  async function goMap() {
    UI.busy = false; closeModal();
    renderHUD();
    await processNotices();
    g.save();
    FX.setTheme(WX.ACTS[g.run.act].theme); A.setMood('calm');
    renderMap();
  }
  UI.goMap = goMap;
  function renderMap() {
    const m = g.run.map, COLS = m.cols, ROWS = m.rows;
    const W = COLS * 112 + 80, RH = 92, H = (ROWS + 1) * RH + 120;
    const pos = n => n.id === 'boss' ? { x: W / 2, y: 80 } : { x: 60 + n.c * 112 + n.jx, y: H - 70 - n.r * RH + n.jy };
    const avail = new Set(g.nextNodes().map(n => n.id));
    const path = new Set(); // 지나온 간선
    const nodes = Object.values(m.nodes);
    let edges = '', ns = '';
    for (const n of nodes) for (const nid of n.next) {
      const a = pos(n), b = pos(m.nodes[nid]);
      const done = n.visited && m.nodes[nid].visited;
      const nx = n.id === g.run.pos && avail.has(nid);
      const mx = (a.x + b.x) / 2 + (Math.sin(a.x * 7 + b.y) * 10), my = (a.y + b.y) / 2;
      edges += `<path class="map-edge${done ? ' done' : ''}${nx ? ' next' : ''}" d="M${a.x},${a.y - 22} Q${mx},${my} ${b.x},${b.y + (nid === 'boss' ? 50 : 22)}"/>`;
    }
    for (const n of nodes) {
      const p = pos(n), N = WX.NODE[n.type];
      const cls = ['map-node', 't-' + n.type, n.visited ? 'visited' : '', avail.has(n.id) ? 'avail' : '', n.id === g.run.pos ? 'cur' : ''].join(' ');
      const r = n.type === 'boss' ? 50 : 22;
      ns += `<g class="${cls}" data-node="${n.id}" data-tip="<b>${N.name}${n.type === 'boss' ? ' · ' + WX.ENEMIES[g.actBoss().id].name : ''}</b><br>${N.desc}">
        <circle class="bgc" cx="${p.x}" cy="${p.y}" r="${r}"/>
        <text x="${p.x}" y="${p.y}">${N.h}</text>
        <path class="stamp" d="M${p.x - 15},${p.y + 2} l10,10 l20,-24"/></g>`;
    }
    const act = WX.ACTS[g.run.act];
    scr().innerHTML = `<div class="map-screen">
      <div class="map-act"><div class="ah">${act.hanja}</div><div class="an">第${'一二三'[g.run.act - 1]}章 ${act.name}</div><p>${g.actDesc()}</p></div>
      <div class="map-scroll" id="mapscroll"><div class="map-paper" style="width:${W}px;height:${H}px">
        <svg width="${W}" height="${H}">${edges}${ns}</svg></div></div>
      <div class="map-legend"><h4>범례</h4>${Object.entries(WX.NODE).map(([k, v]) => `<div><span style="${k === 'elite' || k === 'boss' ? 'color:var(--red)' : ''}">${v.h}</span> ${v.name}</div>`).join('')}</div>
    </div>`;
    const sc = $('#mapscroll');
    const cur = g.run.pos ? m.nodes[g.run.pos] : null;
    const y = cur ? pos(cur).y : H;
    sc.scrollTop = Math.max(0, y - sc.clientHeight * 0.65);
    scr().onclick = e => {
      const nd = e.target.closest('.map-node.avail'); if (!nd || UI.busy) return;
      A.sfx('select');
      enter(nd.dataset.node);
    };
  }
  async function enter(id) {
    const res = g.enterNode(id); if (!res) return;
    renderHUD();
    if (res === 'combat') showCombat();
    else if (res === 'event') showEvent();
    else if (res === 'shop') showShop();
    else if (res === 'rest') showRest();
    else if (res === 'treasure') showTreasure();
  }

  /* ═════════════ 전투 ═════════════ */
  function showCombat() {
    UI.busy = false; UI.selected = null;
    const cb = g.cb, h = g.hero;
    A.setMood(cb.type === 'boss' ? 'boss' : 'battle');
    if (cb.type === 'boss') A.sfx('gong');
    scr().innerHTML = `<div class="combat ${cb.type}">
      <div class="help-tip" id="ctip">초식(카드)을 클릭해 펼친다 · 대상이 필요하면 적을 클릭 · <b>E</b> 턴 종료 · 숫자키 선택 · 우클릭 취소</div>
      <div class="field">
        <div class="side player-side">
          <div class="unit player" data-uid="player" style="--hc:${h.color};--er:-30deg">
            <div class="seal-wrap"><div class="enso"></div><span class="glyph">${h.hanja}</span></div>
            <div class="uname">${h.name}</div>
            <div class="hp-row"><div class="hpbar"><div class="ghost"></div><div class="fill"></div><span class="hptxt"></span></div></div>
            <div class="stats"></div>
          </div>
        </div>
        <div class="side enemy-side" id="enemies"></div>
      </div>
      <div class="bottom">
        <div class="energy-wrap">
          <div class="energy" id="energy" data-tip="<b>내력(內力)</b><br>초식을 펼치는 데 쓰는 힘. 매 턴 다시 차오른다."><span></span></div>
          <div class="pile" id="pile-draw" data-tip="뽑을 초식 (클릭하여 보기 · 순서는 섞여 있음)"><span>0</span><small>뽑을 패</small></div>
        </div>
        <div class="hand" id="hand"></div>
        <div class="right-wrap">
          <button class="end-turn" id="end-turn">턴 종료</button>
          <div class="piles">
            <div class="pile" id="pile-discard" data-tip="버린 초식"><span>0</span><small>버린 패</small></div>
            <div class="pile ex" id="pile-exhaust" data-tip="소멸한 초식"><span>0</span><small>소멸</small></div>
          </div>
        </div>
      </div>
      <div class="turn-banner" id="banner"></div>
    </div>`;
    const m = g.meta(); if (m && m.runs > 1) $('#ctip').remove(); else setTimeout(() => { const t = $('#ctip'); if (t) t.remove(); }, 15000);
    syncEnemies();
    sync();
    banner('나의 차례');
    $('#end-turn').onclick = () => endTurn();
    $('#hand').onclick = e => { const hc = e.target.closest('.hc'); if (hc && !hc.classList.contains('played') && !hc.classList.contains('discarded')) onCardClick(hc.dataset.uid); };
    $('#enemies').onclick = e => { const u = e.target.closest('.unit.enemy'); if (u) onEnemyClick(u.dataset.uid); };
    $('#pile-draw').onclick = () => showDeck(g.cb.draw, '뽑을 패', '순서는 알 수 없다');
    $('#pile-discard').onclick = () => showDeck(g.cb.discard, '버린 패', '');
    $('#pile-exhaust').onclick = () => showDeck(g.cb.exhaust, '소멸한 초식', '');
    $('.combat').oncontextmenu = e => { e.preventDefault(); UI.selected = null; sync(); };
    // 우두머리/정예 대사
    for (const e of g.cb.enemies) if (e.def.onSpawn && (e.def.boss || e.def.elite)) { /* onSpawn에서 say 이미 발생 → 요소 생성 후 다시 보여줌 */ }
    const bossLine = g.cb.enemies.find(e => e.def.boss || e.def.elite);
    if (bossLine && bossLine._line) speech(bossLine, bossLine._line);
  }
  function banner(text, enemy) {
    const b = $('#banner'); if (!b) return;
    b.innerHTML = `<div class="${enemy ? 'enemy' : ''}">${text}</div>`;
    A.sfx('turn');
  }
  function unitHTML(e) {
    const d = e.def;
    const cls = d.boss ? 'boss' : d.elite ? 'elite' : e.minion ? 'minion' : '';
    return `<div class="intent"></div>
      <div class="seal-wrap"><div class="enso"></div><span class="glyph">${d.hanja}</span></div>
      <div class="uname">${e.name}</div>
      <div class="hp-row"><div class="hpbar"><div class="ghost"></div><div class="fill"></div><span class="hptxt"></span></div></div>
      <div class="stats"></div>`;
  }
  function syncEnemies() {
    const box = $('#enemies'); if (!box || !g.cb) return;
    for (const e of g.cb.enemies) {
      let el = unitEl(e);
      if (!el) {
        el = document.createElement('div');
        const d = e.def;
        el.className = `unit enemy ${d.boss ? 'boss' : d.elite ? 'elite' : e.minion ? 'minion' : ''} spawn`;
        el.dataset.uid = e.uid; el.style.setProperty('--er', U.rand(-40, 60) + 'deg');
        el.innerHTML = unitHTML(e);
        if (e.minion) box.insertBefore(el, box.firstChild); else box.appendChild(el);
        if (e.dead) el.classList.add('dead', 'gone');
      }
      updateUnit(e);
    }
  }
  function statusHTML(u) {
    return Object.entries(u.status).filter(([k, v]) => v && WX.STATUS[k]).map(([k, v]) => {
      const S = WX.STATUS[k];
      return `<span class="st k-${k} ${S.debuff ? 'debuff' : ''}" data-tip="<b>${S.name}</b><br>${U.esc(S.desc(v))}"><i style="font-style:normal">${S.icon}</i>${S.flag ? '' : `<b>${v}</b>`}</span>`;
    }).join('');
  }
  function intentHTML(e) {
    const it = e.intent; if (!it || e.dead) return '';
    if (e.status.stun) return `<span class="ic" style="background:#3a3a8a" data-tip="점혈되어 다음 행동을 하지 못한다.">穴</span><span class="nm">점혈</span>`;
    const icon = { atk: '劍', atkdef: '劍', atkdebuf: '劍', def: '守', buf: '氣', debuf: '咒', summon: '召', heal: '癒', sleep: '眠' }[it.k] || '?';
    let dmg = '', total = 0;
    if (it.dmg != null) { const d = g.intentDmg(e, it.dmg); total = d * (it.hits || 1); dmg = `<span class="dmg">${d}${it.hits > 1 ? `×${it.hits}` : ''}</span>`; }
    const extra = it.k === 'atkdef' ? '<span class="ic" style="background:var(--block);width:26px;height:26px;font-size:15px">守</span>' : it.k === 'atkdebuf' ? '<span class="ic" style="background:#6b2a5e;width:26px;height:26px;font-size:15px">咒</span>' : '';
    const desc = { atk: '공격하려 한다', atkdef: '공격하고 방어하려 한다', atkdebuf: '공격하고 해로운 효과를 걸려 한다', def: '방어하려 한다', buf: '힘을 끌어올리려 한다', debuf: '해로운 효과를 걸려 한다', summon: '수하를 부르려 한다', heal: '치유하려 한다', sleep: '아무것도 하지 않는다' }[it.k];
    return { html: `<span class="ic">${icon}</span>${extra}${dmg}<span class="nm">${it.name}</span>`, tip: `<b>${it.name}</b><br>${desc}${total ? `<br>총 ${total} 피해` : ''}${it.note ? `<br>${it.note}` : ''}`, danger: total >= 20 };
  }
  function updateUnit(u) {
    const el = unitEl(u); if (!el) return;
    const pct = Math.max(0, u.hp / u.maxHp * 100);
    el.querySelector('.fill').style.width = pct + '%';
    el.querySelector('.ghost').style.width = pct + '%';
    el.querySelector('.hptxt').textContent = `${u.hp} / ${u.maxHp}`;
    const bar = el.querySelector('.hpbar'); bar.classList.toggle('blocking', u.block > 0);
    let blk = el.querySelector('.blk');
    if (u.block > 0) { if (!blk) { blk = document.createElement('div'); blk.className = 'blk'; el.querySelector('.hp-row').appendChild(blk); } blk.textContent = u.block; blk.dataset.tip = `<b>호신강기</b> ${u.block}<br>받는 피해를 먼저 막는다.`; }
    else if (blk) blk.remove();
    el.querySelector('.stats').innerHTML = statusHTML(u);
    if (!u.isPlayer) {
      const ie = el.querySelector('.intent'); const r = intentHTML(u);
      if (!r) { ie.innerHTML = ''; ie.className = 'intent'; }
      else if (typeof r === 'string') { ie.innerHTML = r; ie.className = 'intent'; }
      else { ie.innerHTML = r.html; ie.dataset.tip = r.tip; ie.className = `intent k-${u.intent.k}${r.danger ? ' danger' : ''}`; }
      el.classList.toggle('targetable', !!UI.selected && !u.dead);
    }
  }
  function syncEnergy() {
    const en = $('#energy'); if (!en || !g.cb) return;
    en.querySelector('span').innerHTML = `${g.cb.p.energy}<small>/${g.maxEnergy()}</small>`;
    en.classList.toggle('empty', g.cb.p.energy <= 0);
  }
  function syncPiles() {
    if (!g.cb || !$('#pile-draw')) return;
    $('#pile-draw span').textContent = g.cb.draw.length;
    $('#pile-discard span').textContent = g.cb.discard.length;
    $('#pile-exhaust span').textContent = g.cb.exhaust.length;
  }
  function syncHand() {
    const hand = $('#hand'); if (!hand || !g.cb) return;
    const cards = g.cb.hand;
    const W = hand.clientWidth, cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw')) || 150;
    const existing = new Map($$('.hc', hand).filter(el => !el.classList.contains('played') && !el.classList.contains('discarded')).map(el => [el.dataset.uid, el]));
    for (const [uid, el] of existing) {
      if (!cards.some(c => c.uid === uid)) {
        el.style.setProperty('--px', (W / 2 - cw / 2) + 'px'); el.style.setProperty('--dx', (W + 60) + 'px');
        el.classList.add(uid === UI.lastPlayed ? 'played' : 'discarded');
        setTimeout(() => el.remove(), 450); existing.delete(uid);
      }
    }
    const n = cards.length, mid = (n - 1) / 2;
    const spacing = n > 1 ? Math.min(cw * 0.92, (W - cw - 20) / (n - 1)) : 0;
    cards.forEach((c, i) => {
      let el = existing.get(c.uid);
      const x = W / 2 - cw / 2 + (i - mid) * spacing, off = i - mid;
      const rot = U.clamp(off * 3.2, -18, 18), y = Math.abs(off) * Math.abs(off) * 2.6 + 6;
      if (!el) {
        el = document.createElement('div'); el.className = 'hc'; el.dataset.uid = c.uid;
        el.style.setProperty('--x', '-260px'); el.style.setProperty('--y', '60px'); el.style.setProperty('--r', '-30deg');
        el.style.opacity = '0';
        hand.appendChild(el);
        void el.offsetWidth;
        el.style.transitionDelay = (i * 0.04) + 's';
        setTimeout(() => { el.style.transitionDelay = ''; }, 500);
      }
      el.innerHTML = cardHTML(c, { live: true });
      el.style.opacity = '1';
      el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px'); el.style.setProperty('--r', rot + 'deg'); el.style.setProperty('--z', i + 1);
      el.classList.toggle('unplayable', !g.canPlay(c));
      el.classList.toggle('sel', UI.selected === c.uid);
    });
  }
  function sync() {
    if (!g.cb || !$('.combat')) return;
    updateUnit(g.cb.p);
    syncEnemies();
    syncEnergy(); syncPiles(); syncHand();
    const et = $('#end-turn');
    et.disabled = UI.busy || !!g.cb.result;
    et.classList.toggle('glow', !UI.busy && !g.cb.hand.some(c => g.canPlay(c)));
    renderHUD();
  }
  UI.sync = sync;
  function onCardClick(uid) {
    if (UI.busy || g.cb.result) return;
    const c = g.cb.hand.find(x => x.uid === uid); if (!c) return;
    const d = WX.CARDS[c.id];
    if (!g.canPlay(c)) { A.sfx('error'); toast(d.unplayable ? '사용할 수 없는 초식이다' : '내력이 부족하다'); return; }
    if (d.target === 'enemy') {
      const al = g.aliveEnemies();
      if (al.length === 1) return play(uid, al[0].uid);
      UI.selected = UI.selected === uid ? null : uid; A.sfx('card'); sync();
    } else play(uid, null);
  }
  function onEnemyClick(euid) {
    if (UI.busy || !UI.selected) return;
    play(UI.selected, euid);
  }
  function play(uid, t) {
    UI.lastPlayed = uid;
    const ok = g.playCard(uid, t);
    UI.selected = null;
    sync();
    if (ok) afterAction();
  }
  function afterAction() {
    if (!g.cb || !g.cb.result || UI.ending) return;
    UI.busy = true; UI.ending = true; sync();
    if (g.cb.result === 'win') {
      setTimeout(() => { UI.ending = false; A.sfx('win'); const r = g.finishCombat(); if (r === 'victory') showEnd(true); else showReward(); }, 1100);
    } else {
      setTimeout(() => { UI.ending = false; showEnd(false); }, 1500);
    }
  }
  UI.afterAction = afterAction;
  async function endTurn() {
    if (UI.busy || !g.cb || g.cb.result) return;
    UI.busy = true; UI.selected = null;
    const steps = g.endPlayerTurn();
    sync();
    if (g.cb.result) { UI.busy = false; return afterAction(); }
    await U.sleep(380);
    banner('적의 차례', true);
    await U.sleep(650);
    for (const s of steps) {
      if (!g.cb || g.cb.result) break;
      if (s.e) {
        if (s.e.dead) continue;
        const el = unitEl(s.e); if (el) pulse(el, 'acting');
        await U.sleep(230);
        s.run(); sync();
        await U.sleep(520);
      } else { s.run(); }
    }
    if (!g.cb) return;
    UI.busy = false;
    sync();
    if (g.cb.result) return afterAction();
    banner('나의 차례');
  }

  /* ═════════════ 보상 ═════════════ */
  function showReward() {
    A.setMood('calm');
    const R = g.reward; R.taken = R.taken || {};
    renderHUD();
    const items = [];
    items.push(`<div class="r-item"><span class="ri" style="background:var(--gold);color:var(--ink)">銀</span><div>은자 ${R.gold}냥<small>자동으로 챙겼다</small></div></div>`);
    items.push(`<div class="r-item"><span class="ri" style="background:var(--gold2);color:var(--ink)">悟</span><div>깨달음 +${R.insight}<small>경지에 한 걸음 다가섰다</small></div></div>`);
    if (R.potion) items.push(`<div class="r-item click ${R.taken.potion ? 'taken' : ''}" data-r="potion" data-tip="${U.esc(potionTip(R.potion))}"><span class="ri">${WX.POTIONS[R.potion].hanja[0]}</span><div>영약 · ${WX.POTIONS[R.potion].name}<small>${kw(WX.POTIONS[R.potion].desc)}</small></div></div>`);
    if (R.relic) items.push(`<div class="r-item click ${R.taken.relic ? 'taken' : ''}" data-r="relic" data-tip="${U.esc(relicTip(R.relic))}"><span class="ri relic" style="width:40px;height:40px">${WX.RELICS[R.relic].hanja}</span><div>보물 · ${WX.RELICS[R.relic].name}<small>${kw(WX.RELICS[R.relic].desc)}</small></div></div>`);
    if (R.cards && R.cards.length) items.push(`<div class="r-item click ${R.taken.card ? 'taken' : ''}" data-r="card"><span class="ri" style="background:var(--red)">招</span><div>새로운 초식을 익힌다<small>세 가지 중 하나를 고른다</small></div></div>`);
    if (R.bossRelics && R.bossRelics.length) items.push(`<div class="r-item click ${R.taken.boss ? 'taken' : ''}" data-r="boss"><span class="ri" style="background:var(--red)">寶</span><div>우두머리의 보물<small>세 가지 중 하나를 고른다</small></div></div>`);
    scr().innerHTML = `<div class="center"><div class="panel reward-panel">
      <h2>${R.type === 'boss' ? '대승(大勝)' : R.type === 'elite' ? '고수를 꺾다' : '승리'}<small>戰利品</small></h2>
      ${items.join('')}
      <div style="text-align:center;margin-top:22px"><button class="btn ink" data-r="go">${R.type === 'boss' ? '다음 장으로' : '길을 나선다'}</button></div>
    </div></div>`;
    scr().onclick = e => {
      const b = e.target.closest('[data-r]'); if (!b) return; A.sfx('click');
      const k = b.dataset.r;
      if (k === 'potion') { if (g.addPotion(R.potion)) { R.taken.potion = true; A.sfx('select'); showReward(); } else toast('영약 자리가 가득 찼다 (상단에서 버릴 수 있다)'); }
      if (k === 'relic') { g.addRelic(R.relic); R.taken.relic = true; showReward(); }
      if (k === 'card') cardChoice(R.cards, () => { R.taken.card = true; showReward(); });
      if (k === 'boss') bossRelicChoice(R.bossRelics, () => { R.taken.boss = true; showReward(); });
      if (k === 'go') {
        if (R.type === 'boss' && R.bossRelics && R.bossRelics.length && !R.taken.boss) { toast('우두머리의 보물을 먼저 골라라'); return; }
        const wasBoss = R.type === 'boss'; g.reward = null;
        if (wasBoss) g.nextAct();
        goMap();
      }
    };
  }
  function cardChoice(cards, done) {
    modal(`<h2>어떤 초식을 익히겠는가<small>건너뛰면 깨달음 +6</small></h2>
      <div class="choice-row" style="margin-top:40px">${cards.map(c => cardHTML(c)).join('')}</div>
      <div class="modal-foot" style="margin-top:40px"><button class="btn ink" data-m="skip">익히지 않는다</button><button class="btn ink" data-m="back">나중에</button></div>`, b => {
      if (b === 'skip') { g.gainInsight(6); closeModal(); done(); processNotices(); }
      if (b === 'back') closeModal();
    });
    $('#modal .choice-row').onclick = e => {
      const el = e.target.closest('.card'); if (!el) return;
      const c = cards.find(x => x.uid === el.dataset.uid); g.run.deck.push(c);
      A.sfx('power'); toast(`「${WX.CARDS[c.id].name}」을(를) 익혔다`); closeModal(); done();
    };
  }
  function bossRelicChoice(ids, done) {
    modal(`<h2>우두머리의 보물<small>하나만 가질 수 있다</small></h2>
      <div class="choice-row" style="margin-top:40px">${ids.map(id => `<div class="panel ware" data-id="${id}" style="width:240px;padding:24px;text-align:center;cursor:pointer">
        <span class="relic boss big-relic" style="margin:0 auto">${WX.RELICS[id].hanja}</span><div style="font-family:var(--brush);font-size:30px;margin-top:8px">${WX.RELICS[id].name}</div><div style="font-size:13px;line-height:1.7">${kw(WX.RELICS[id].desc)}</div></div>`).join('')}</div>`);
    $('#modal .choice-row').onclick = e => { const el = e.target.closest('[data-id]'); if (!el) return; g.addRelic(el.dataset.id); closeModal(); done(); };
  }

  /* ═════════════ 기연 ═════════════ */
  function showEvent(result) {
    const ev = g.curEvent;
    const body = result
      ? `<div class="event-text"><div class="typed">${U.esc(result.text)}</div></div><div class="choices"><button class="choice" data-c="next">계속한다</button></div>`
      : `<div class="event-text"><div class="typed">${U.esc(ev.text)}</div></div><div class="choices">${ev.choices.map((c, i) => {
        const ok = !c.cond || c.cond(g);
        return `<button class="choice" data-c="${i}" ${ok ? '' : 'disabled'}>${c.label}${c.sub ? `<small>${c.sub}${ok ? '' : ' (조건 부족)'}</small>` : ''}</button>`;
      }).join('')}</div>`;
    scr().innerHTML = `<div class="center"><div class="panel event-panel">
      <div class="event-art"><div class="circle"></div><div class="big">${ev.hanja}</div></div>
      <div class="event-body"><h2>${ev.title}</h2>${body}</div></div></div>`;
    scr().onclick = e => {
      const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; A.sfx('click');
      if (b.dataset.c === 'next') {
        if (result.combat) { g.startCombat(g.pickEncounter(result.combat.type), result.combat.type, result.combat); return showCombat(); }
        return goMap();
      }
      const r = g.chooseEvent(+b.dataset.c); if (!r) return;
      renderHUD();
      const finish = () => showEvent(r);
      if (r.select === 'remove') pickCard('remove', uid => { if (uid) g.removeCard(uid); finish(); }, false);
      else if (r.select === 'upgrade') pickCard('upgrade', () => finish(), false);
      else finish();
    };
  }

  /* ═════════════ 객잔 ═════════════ */
  const SHOP_LINES = ['어서 오시오, 손님. 강호에서 귀한 물건은 다 여기 모였소.', '은자만 있으면 무공도 사는 세상이라오.', '천마가 깨어난다는 소문에 장사가 아주 잘되는구려, 허허.', '그 초식, 손님께 잘 어울릴 것 같구려.'];
  function showShop() {
    const S = g.shop, gold = g.run.gold;
    scr().innerHTML = `<div class="shop-wrap">
      <div class="shop-head"><div class="sh">店</div><div class="say">${U.pick(SHOP_LINES)}</div><div style="flex:1"></div><button class="btn ink" data-s="leave">객잔을 나선다</button></div>
      <div class="shop-sec"><h3>비급(秘笈)</h3><div class="shop-row">${S.cards.map((it, i) => `
        <div class="ware ${it.sold ? 'sold' : ''} ${gold < it.price ? 'poor' : ''}" data-s="cards" data-i="${i}">
          ${it.sale ? '<span class="seal sale-tag">半</span>' : ''}${cardHTML(it.card)}<span class="price">銀 ${it.price}</span></div>`).join('')}
        <div class="ware ${S.removed ? 'sold' : ''} ${gold < g.run.removeCost ? 'poor' : ''}" data-s="remove">
          <div class="remove-svc"><span class="rh">散</span>산공 수련<br><small>초식 하나를 잊는다</small></div><span class="price">銀 ${g.run.removeCost}</span></div>
      </div></div>
      <div class="shop-sec"><h3>보물(寶物)</h3><div class="shop-row">${S.relics.map((it, i) => `
        <div class="ware ${it.sold ? 'sold' : ''} ${gold < it.price ? 'poor' : ''}" data-s="relics" data-i="${i}" data-tip="${U.esc(relicTip(it.id))}">
          <span class="relic big-relic">${WX.RELICS[it.id].hanja}</span><span class="wn">${WX.RELICS[it.id].name}</span><span class="price">銀 ${it.price}</span></div>`).join('') || '<p>팔 보물이 없다.</p>'}</div></div>
      <div class="shop-sec"><h3>영약(靈藥)</h3><div class="shop-row">${S.potions.map((it, i) => `
        <div class="ware ${it.sold ? 'sold' : ''} ${gold < it.price ? 'poor' : ''}" data-s="potions" data-i="${i}" data-tip="${U.esc(potionTip(it.id))}">
          <span class="big-pot">${WX.POTIONS[it.id].hanja}</span><span class="wn">${WX.POTIONS[it.id].name}</span><span class="price">銀 ${it.price}</span></div>`).join('')}</div></div>
    </div>`;
    scr().onclick = e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      const k = b.dataset.s;
      if (k === 'leave') { A.sfx('click'); return goMap(); }
      if (k === 'remove') {
        if (gold < g.run.removeCost) { A.sfx('error'); return toast('은자가 부족하다'); }
        return pickCard('remove', uid => { if (uid) { g.shopRemove(uid); A.sfx('coin'); } showShop(); renderHUD(); });
      }
      const i = +b.dataset.i, it = S[k][i];
      if (g.run.gold < it.price) { A.sfx('error'); return toast('은자가 부족하다'); }
      if (k === 'potions' && !g.run.potions.includes(null)) { A.sfx('error'); return toast('영약 자리가 가득 찼다'); }
      if (g.buy(k, i)) { A.sfx('coin'); toast('구입했다'); renderHUD(); showShop(); }
    };
  }

  /* ═════════════ 수련 / 보물 ═════════════ */
  function showRest() {
    const heal = Math.floor(g.run.maxHp * 0.3), noHeal = g.hasRelic('yeouiju');
    scr().innerHTML = `<div class="center">
      <div class="screen-title">고요한 수련터<small>修鍊 — 하나만 할 수 있다</small></div>
      <div class="rest-opts">
        <div class="panel rest-opt ${noHeal ? 'disabled' : ''}" data-o="heal"><div class="rh">息</div><div class="rn">운기조식</div><p>${noHeal ? '여의주의 기운이 회복을 막는다.' : `체력 ${heal} 회복`}</p></div>
        <div class="panel rest-opt" data-o="up"><div class="rh">悟</div><div class="rn">참오</div><p>초식 하나를 강화한다</p></div>
        <div class="panel rest-opt" data-o="med"><div class="rh">禪</div><div class="rn">폐관 명상</div><p>깨달음 +20<br>경지에 다가선다</p></div>
      </div></div>`;
    scr().onclick = e => {
      const b = e.target.closest('[data-o]'); if (!b) return; A.sfx('click');
      const o = b.dataset.o;
      if (o === 'heal') { const n = g.restHeal(); toast(`체력 ${n} 회복`); FX.sparks(innerWidth / 2, innerHeight / 2, '80,160,90', 40); goMap(); }
      if (o === 'up') pickCard('upgrade', ok => { if (ok) goMap(); });
      if (o === 'med') { g.gainInsight(20); A.sfx('power'); toast('깨달음 +20'); goMap(); }
    };
  }
  function showTreasure() {
    const id = g.treasure;
    scr().innerHTML = `<div class="center">
      <div class="screen-title">낡은 궤짝<small>寶 — 먼지 쌓인 궤짝이 놓여 있다</small></div>
      <div class="panel" style="padding:30px 50px;text-align:center" id="chest">
        <div style="font-family:var(--hanja);font-size:120px;line-height:1;cursor:pointer" id="open">匣</div><p style="margin-top:10px">클릭하여 연다</p></div></div>`;
    $('#open').onclick = () => {
      A.sfx('gong'); FX.sparks(innerWidth / 2, innerHeight / 2, '224,187,98', 50);
      if (!id) { g.gainGold(60); $('#chest').innerHTML = `<p style="font-size:18px">보물 대신 은자 60냥이 들어 있었다.</p><button class="btn ink" id="leave">떠난다</button>`; }
      else {
        g.addRelic(id); renderHUD();
        const r = WX.RELICS[id];
        $('#chest').innerHTML = `<span class="relic big-relic" style="margin:0 auto;display:flex">${r.hanja}</span><div style="font-family:var(--brush);font-size:36px;margin-top:8px">${r.name}</div><p style="font-size:14px;max-width:300px;margin:6px auto 16px">${kw(r.desc)}</p><button class="btn ink" id="leave">떠난다</button>`;
      }
      $('#leave').onclick = () => goMap();
    };
  }

  /* ═════════════ 결말 ═════════════ */
  function showEnd(won) {
    UI.busy = false;
    const r = g.run, h = g.hero, s = r.stats;
    const score = g.score(won), asc = g.asc, wasMax = g.maxAsc();
    if (g.cb) { r.hp = Math.max(0, g.cb.p.hp); g.cb = null; }
    g.recordRun(won);
    const opened = g.maxAsc() > wasMax ? g.maxAsc() : 0;
    FX.setTheme(won ? 'victory' : 'death'); A.setMood('calm'); A.sfx(won ? 'realm' : 'lose');
    const R = WX.REALMS[r.realm];
    const mins = Math.round((Date.now() - r.start) / 60000);
    $('#hud').classList.add('hidden');
    scr().innerHTML = `<div class="end-screen ${won ? '' : 'dark'}"><div class="panel end-panel">
      <div class="eh" style="color:${won ? 'var(--gold)' : '#b03a30'}">${won ? '天下第一' : '落'}</div>
      <h2>${won ? '천하제일인' : '강호의 이슬로 사라지다'}</h2>
      <div class="story">${won ? h.ending : `${h.name}의 여정은 第${'一二三'[r.act - 1]}章 ${r.floor}층에서 끝났다.\n그러나 강호에는 언제나 새로운 협객이 나타나는 법.`}</div>
      <div class="end-stats">
        <div><b>${R.name}</b>최종 경지</div><div><b>${s.floors}</b>지나온 길</div><div><b>${s.kills}</b>쓰러뜨린 적</div><div><b>${s.maxHit}</b>최대 일격</div>
        <div><b>${s.elites}</b>꺾은 고수</div><div><b>${s.cards}</b>펼친 초식</div><div><b>${mins}분</b>여정 시간</div><div><b>${score}</b>점수</div>
      </div>
      ${asc ? `<p class="end-asc">${WX.ASC[asc].name}에 도전한 여정</p>` : ''}${opened ? `<p class="end-asc"><b>${WX.ASC[opened].name}</b>의 문이 열렸다 — ${WX.ASC[opened].desc}</p>` : ''}
      <button class="btn ${won ? 'ink' : ''}" data-e="title">처음으로</button></div></div>`;
    g.run = null;
    scr().onclick = e => { if (e.target.closest('[data-e]')) { A.sfx('click'); showTitle(); } };
  }

  /* ═════════════ 무림록 / 안내 ═════════════ */
  function showRecord() {
    const m = g.meta() || { runs: 0, wins: {}, best: 0, history: [] };
    const hn = id => WX.HEROES[id].name;
    scr().innerHTML = `<div class="center"><div class="panel record-panel">
      <h2>무림록(武林錄)</h2>
      <p style="text-align:center">총 여정 <b>${m.runs}</b>회 · 최고 점수 <b>${m.best}</b> · 천마 격파 ${Object.values(m.wins).reduce((a, b) => a + b, 0)}회</p>
      <h3>최근 여정</h3>
      ${m.history.length ? `<table class="rec-table"><tr><th>협객</th><th>결과</th><th>도달</th><th>경지</th><th>점수</th><th>날짜</th></tr>
        ${m.history.map(x => `<tr><td>${hn(x.hero)}${x.asc ? ` <small>${WX.ASC[x.asc].hanja}</small>` : ''}</td><td>${x.won ? '<b style="color:var(--gold)">천하제일</b>' : '패배'}</td><td>${x.act}장 · ${x.floor}층</td><td>${WX.REALMS[x.realm].name}</td><td>${x.score}</td><td>${new Date(x.date).toLocaleDateString()}</td></tr>`).join('')}</table>` : '<p>아직 기록이 없다. 강호로 나아가라.</p>'}
      <div style="text-align:center;margin-top:20px"><button class="btn" data-back>돌아간다</button></div></div></div>`;
    scr().onclick = e => { if (e.target.closest('[data-back]')) { A.sfx('click'); showTitle(); } };
  }
  function showHelp() {
    scr().innerHTML = `<div class="center"><div class="panel record-panel">
      <h2>강호 안내</h2>
      <h3>여정</h3>
      <ul><li>세 개의 장(章)을 지나 마지막 우두머리 <b>천마</b>를 쓰러뜨리면 승리한다.</li>
        <li>지도에서 길을 골라 위로 나아간다. <b>戰</b> 전투 · <b>强</b> 고수 · <b>緣</b> 기연 · <b>店</b> 객잔 · <b>修</b> 수련 · <b>寶</b> 보물.</li>
        <li>지도 화면에 도착할 때마다 자동 저장된다.</li></ul>
      <h3>전투</h3>
      <ul><li>매 턴 <b>내력</b>(기본 3)과 초식 5장을 받는다. 초식을 클릭해 펼치고, 대상이 필요하면 적을 클릭한다.</li>
        <li>적의 머리 위 <b>의도</b>를 보고 공격을 막을지, 먼저 쓰러뜨릴지 판단하라. 붉은 숫자가 다음에 받을 피해다.</li>
        <li><b>호신강기</b>는 피해를 먼저 막아주며 내 턴이 시작되면 사라진다.</li>
        <li>단축키: <b>1~0</b> 초식 선택, <b>E</b> 턴 종료, <b>우클릭/ESC</b> 선택 취소.</li></ul>
      <h3>경지(境地)</h3>
      <p>싸움과 수련으로 <b>깨달음</b>을 쌓으면 경지가 오르고, 경지마다 영구적인 힘을 얻는다.</p>
      <div class="realm-list">${WX.REALMS.map(r => `<div><b>${r.hanja}</b>${r.name}<br><small>${r.need ? '깨달음 ' + r.need : '시작'}</small><br><small>${r.need ? r.bonus : ''}</small></div>`).join('')}</div>
      <h3>천외천(天外天)</h3>
      <p>천마를 쓰러뜨리면 더 험한 강호가 한 단계씩 열린다. 협객을 고르는 화면에서 단계를 정하며, 효과는 누적된다.</p>
      <ul>${WX.ASC.slice(1).map(a => `<li><b>${a.name}</b>: ${a.desc}</li>`).join('')}</ul>
      <h3>문파</h3>
      <ul><li><b>화산파</b>: 공격할 때마다 쌓이는 <b>매화</b>를 모아 한 번에 터뜨린다.</li>
        <li><b>개방</b>: 항룡 초식을 쓸수록 <b>용력</b>이 쌓여 점점 강해진다. 위기일수록 강하다.</li>
        <li><b>사천당가</b>: <b>중독</b>을 쌓아 적을 서서히 녹인다. 독에 면역이다.</li></ul>
      <div style="text-align:center;margin-top:20px"><button class="btn" data-back>돌아간다</button></div></div></div>`;
    scr().onclick = e => { if (e.target.closest('[data-back]')) { A.sfx('click'); showTitle(); } };
  }

  /* ═════════════ 키보드 ═════════════ */
  function setupKeys() {
    document.addEventListener('keydown', e => {
      if (!$('#modal').classList.contains('hidden')) { if (e.key === 'Escape') { const c = $('#modal [data-m="close"], #modal [data-m="back"], #modal [data-m="cancel"]'); if (c) c.click(); } return; }
      if (!g.cb || !$('.combat')) return;
      if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') { endTurn(); return; }
      if (e.key === 'Escape') { UI.selected = null; sync(); return; }
      const n = e.key === '0' ? 10 : parseInt(e.key, 10);
      if (n >= 1 && n <= 10) { const c = g.cb.hand[n - 1]; if (c) onCardClick(c.uid); }
    });
  }

  UI.init = function (game) {
    g = game;
    g.on(onGame);
    // 전투 시작 시 우두머리 대사를 화면 생성 후 보여주기 위해 저장
    g.on((t, d) => { if (t === 'say' && d.u && !unitEl(d.u)) d.u._line = d.text; });
    setupTooltip(); setupKeys();
    window.addEventListener('resize', () => { if (g.cb) syncHand(); });
    const unlock = () => { A.init(); };
    document.addEventListener('pointerdown', unlock);
    showTitle();
  };
})(globalThis.WX = globalThis.WX || {});
