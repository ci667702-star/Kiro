(function (WX) {
  'use strict';
  const U = WX.U;
  const SAVE_KEY = 'geomro_save_v1', META_KEY = 'geomro_meta_v1';
  const store = (typeof localStorage !== 'undefined') ? localStorage : { getItem: () => null, setItem() {}, removeItem() {} };

  class Game {
    constructor() { this.listeners = []; this.run = null; this.cb = null; this.notices = []; this.reward = null; this.shop = null; this.curEvent = null; }
    on(fn) { this.listeners.push(fn); }
    emit(type, d = {}) { for (const f of this.listeners) { try { f(type, d); } catch (e) { console.error(e); } } }
    get hero() { return WX.HEROES[this.run.hero]; }
    get p() { return this.cb && this.cb.p; }
    hasRelic(id) { return !!this.run && this.run.relics.includes(id); }
    relicHook(name, ...a) { for (const id of this.run.relics.slice()) { const r = WX.RELICS[id]; if (r && r[name]) r[name](this, ...a); } }
    mkCard(id, up = false) { return { uid: U.uid(), id, up: !!up }; }

    /* ═════════════ 여정 ═════════════ */
    newRun(heroId, asc = 0) {
      const h = WX.HEROES[heroId];
      this.run = {
        hero: heroId, asc: U.clamp(asc, 0, this.maxAsc()), hp: h.hp, maxHp: h.hp, gold: 99, deck: h.deck.map(id => this.mkCard(id)), relics: [], potions: [null, null, null],
        act: 1, floor: 0, map: null, pos: null, insight: 0, realm: 0, removeCost: 75, seenEvents: [], battles: 0, lastEnc: null, counters: {},
        stats: { kills: 0, dmg: 0, maxHit: 0, cards: 0, elites: 0, bosses: 0, floors: 0 }, start: Date.now()
      };
      if (this.asc >= 4) this.run.deck.push(this.mkCard('simma'));
      this.cb = null; this.reward = null; this.notices = [{ type: 'act', act: 1 }];
      this.genMap();
    }
    get asc() { return (this.run && this.run.asc) || 0; }
    // 고를 수 있는 가장 높은 천외천 단계 (예전 기록에는 asc가 없으므로 승리 횟수로 판단)
    maxAsc() {
      const m = this.meta(); if (!m) return 0;
      return m.asc != null ? m.asc : Object.values(m.wins).some(n => n > 0) ? 1 : 0;
    }
    save() { if (this.run && !this.cb) store.setItem(SAVE_KEY, JSON.stringify(this.run)); }
    hasSave() { return !!store.getItem(SAVE_KEY); }
    load() { try { this.run = JSON.parse(store.getItem(SAVE_KEY)); this.cb = null; this.notices = []; return !!this.run; } catch (e) { return false; } }
    clearSave() { store.removeItem(SAVE_KEY); }
    meta() { try { return JSON.parse(store.getItem(META_KEY)) || null; } catch (e) { return null; } }
    recordRun(won) {
      const m = this.meta() || { runs: 0, wins: {}, best: 0, history: [] };
      const r = this.run;
      const open = this.maxAsc();
      m.asc = won ? Math.max(open, Math.min(WX.ASC.length - 1, this.asc + 1)) : open;
      m.runs++; if (won) m.wins[r.hero] = (m.wins[r.hero] || 0) + 1;
      const score = this.score(won); m.best = Math.max(m.best, score);
      m.history.unshift({ hero: r.hero, asc: this.asc, won, act: r.act, floor: r.stats.floors, realm: r.realm, score, date: Date.now() });
      m.history = m.history.slice(0, 12);
      store.setItem(META_KEY, JSON.stringify(m));
      this.clearSave();
      return m;
    }
    score(won) { const s = this.run.stats; return Math.round((s.floors * 5 + s.kills * 2 + s.elites * 15 + s.bosses * 50 + this.run.realm * 20 + (won ? 300 : 0)) * (1 + this.asc * 0.15)); }

    /* ═════════════ 지도 ═════════════ */
    genMap() {
      const ROWS = 12, COLS = 6;
      const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      const edges = [];
      const mk = (r, c) => grid[r][c] || (grid[r][c] = { id: `${r}-${c}`, r, c, type: null, next: [], jx: U.rand(-16, 16), jy: U.rand(-10, 10) });
      const crosses = (r, a, b) => edges.some(e => e[0] === r && ((a < e[1] && b > e[2]) || (a > e[1] && b < e[2])));
      for (let p = 0; p < 6; p++) {
        let c = p === 0 ? U.rand(0, 2) : p === 1 ? U.rand(3, 5) : U.rand(0, COLS - 1);
        mk(0, c);
        for (let r = 0; r < ROWS - 1; r++) {
          const opts = U.shuffle([c - 1, c, c + 1].filter(x => x >= 0 && x < COLS));
          let nc = opts.find(x => !crosses(r, c, x)); if (nc === undefined) nc = c;
          const n = mk(r, c), nid = `${r + 1}-${nc}`;
          if (!n.next.includes(nid)) { n.next.push(nid); edges.push([r, c, nc]); }
          mk(r + 1, nc); c = nc;
        }
      }
      const nodes = {};
      for (const row of grid) for (const n of row) if (n) nodes[n.id] = n;
      const parents = id => Object.values(nodes).filter(n => n.next.includes(id));
      for (let r = 0; r < ROWS; r++) {
        for (const n of grid[r]) {
          if (!n) continue;
          if (r === 0) { n.type = 'battle'; continue; }
          if (r === ROWS - 1) { n.type = 'rest'; continue; }
          if (r === 6) { n.type = 'treasure'; continue; }
          const W = [['battle', 45], ['event', 23], ['elite', r >= 4 ? 13 : 0], ['shop', r >= 2 ? 9 : 0], ['rest', r >= 4 && r < ROWS - 2 ? 11 : 0]].filter(x => x[1] > 0);
          const ps = parents(n.id);
          for (let k = 0; k < 20; k++) {
            const t = U.pickW(W, x => x[1])[0];
            if (['elite', 'rest', 'shop'].includes(t) && ps.some(p => p.type === t)) continue;
            n.type = t; break;
          }
          if (!n.type) n.type = 'battle';
        }
      }
      for (const n of grid[ROWS - 1]) if (n) n.next.push('boss');
      nodes.boss = { id: 'boss', r: ROWS, c: (COLS - 1) / 2, type: 'boss', next: [], jx: 0, jy: 0 };
      this.run.map = { nodes, rows: ROWS, cols: COLS };
      this.run.pos = null;
      this.run.boss = U.pick(WX.ACTS[this.run.act].bosses).id;
    }
    // 이번 장의 우두머리 (예전 저장에는 boss가 없으므로 첫 번째로 대신한다)
    actBoss() { const bs = WX.ACTS[this.run.act].bosses; return bs.find(b => b.id === this.run.boss) || bs[0]; }
    actDesc() { return `${WX.ACTS[this.run.act].desc} ${this.actBoss().desc}`; }
    nextNodes() {
      const m = this.run.map;
      if (!this.run.pos) return Object.values(m.nodes).filter(n => n.r === 0);
      return m.nodes[this.run.pos].next.map(id => m.nodes[id]);
    }
    enterNode(id) {
      const n = this.run.map.nodes[id];
      if (!n || !this.nextNodes().includes(n)) return null;
      this.run.pos = id; n.visited = true; this.run.floor++; this.run.stats.floors++;
      switch (n.type) {
        case 'battle': this.startCombat(this.pickEncounter('normal'), 'normal'); return 'combat';
        case 'elite': this.startCombat(this.pickEncounter('elite'), 'elite'); return 'combat';
        case 'boss': this.startCombat(this.pickEncounter('boss'), 'boss'); return 'combat';
        case 'event': this.curEvent = this.pickEvent(); return 'event';
        case 'shop': this.genShop(); return 'shop';
        case 'rest': return 'rest';
        case 'treasure': this.treasure = this.randomRelic(); return 'treasure';
      }
      return null;
    }
    pickEncounter(type) {
      const A = WX.ACTS[this.run.act];
      if (type === 'boss') return [this.actBoss().id];
      const pool = type === 'normal' ? (this.run.battles < 3 ? A.early : A.normal) : A.elite;
      let enc, k = 0;
      do { enc = U.pick(pool); } while (pool.length > 1 && enc.join() === this.run.lastEnc && k++ < 10);
      this.run.lastEnc = enc.join();
      if (type === 'normal') this.run.battles++;
      return enc;
    }
    nextAct() {
      this.run.act++; this.run.battles = 0; this.run.lastEnc = null;
      this.run.hp += Math.ceil((this.run.maxHp - this.run.hp) * (this.asc >= 5 ? 0.5 : 1));
      this.genMap();
      this.notices.push({ type: 'act', act: this.run.act });
    }

    /* ═════════════ 경지 ═════════════ */
    gainInsight(n) {
      const r = this.run; r.insight += n;
      while (r.realm < WX.REALMS.length - 1 && r.insight >= WX.REALMS[r.realm + 1].need) {
        r.realm++;
        this.gainMaxHp(WX.REALMS[r.realm].hp);
        this.notices.push({ type: 'realm', realm: r.realm });
      }
    }
    maxEnergy() { let e = 3 + (this.run.realm >= 5 ? 1 : 0); for (const id of this.run.relics) e += (WX.RELICS[id].energy || 0); return e; }
    handSize() { let h = 5 + (this.run.realm >= 3 ? 1 : 0); for (const id of this.run.relics) h += (WX.RELICS[id].draw || 0); return h; }

    /* ═════════════ 전투 ═════════════ */
    startCombat(enc, type, opts = {}) {
      const run = this.run;
      const cb = this.cb = { type, opts, enemies: [], draw: [], hand: [], discard: [], exhaust: [], turn: 0, attacks: 0, result: null, playing: null };
      cb.p = { uid: 'player', isPlayer: true, name: this.hero.name, hp: run.hp, maxHp: run.maxHp, block: 0, status: {}, energy: 0 };
      for (const id of enc) this.spawnEnemy(id);
      cb.draw = U.shuffle(run.deck.map(c => ({ uid: c.uid, id: c.id, up: c.up })));
      run.counters.chilbo = run.counters.chilbo || 0;
      if (run.realm >= 4) this.applyStatus(cb.p, 'str', 1, true);
      if (run.realm >= 6) this.applyStatus(cb.p, 'dex', 2, true);
      if (run.realm >= 7) this.gainBlock(20, true);
      this.relicHook('onCombatStart');
      this.emit('combatStart');
      this.startPlayerTurn();
    }
    spawnEnemy(id, minion = false) {
      const d = WX.ENEMIES[id]; const asc = this.asc;
      const hp = Math.round(U.rand(d.hp[0], d.hp[1]) * (minion ? 0.7 : 1) * (asc >= 1 ? 1.1 : 1) * (asc >= 3 && (d.elite || d.boss) ? 1.15 : 1));
      const e = { uid: U.uid('e'), id, def: d, name: d.name, hp, maxHp: hp, block: 0, status: {}, intent: null, turn: 0, hist: [], mem: {}, dead: false, minion };
      this.cb.enemies.push(e);
      if (asc >= 2) this.applyStatus(e, 'str', 1, true);
      if (d.onSpawn) d.onSpawn(e, this);
      return e;
    }
    summon(id) {
      if (this.aliveEnemies().length >= 4) return null;
      const e = this.spawnEnemy(id, true);
      this.emit('summon', { u: e });
      return e;
    }
    aliveEnemies() { return this.cb ? this.cb.enemies.filter(e => !e.dead) : []; }
    st(u, k) { return (u && u.status[k]) || 0; }
    strOf(u) {
      if (!u) return 0;
      let s = u.status.str || 0;
      if (u.isPlayer && this.run.hero === 'gaebang' && u.hp * 2 <= u.maxHp) s += 2;
      return s;
    }
    calcAtk(src, tgt, base, opts = {}) {
      let d = base + this.strOf(src);
      if (opts.mult) d *= opts.mult;
      if (src && src.status.weak > 0) d *= 0.75;
      if (tgt && tgt.status.vuln > 0) d *= 1.5;
      return Math.max(0, Math.floor(d));
    }
    intentDmg(e, base) { return this.calcAtk(e, this.p, base); }
    maxHpNow() { return this.cb ? this.cb.p.maxHp : this.run.maxHp; }

    startPlayerTurn() {
      const cb = this.cb, p = cb.p;
      if (cb.result) return;
      cb.turn++;
      delete p.status.reflect;
      if (!p.status.barricade) p.block = 0;
      p.energy = this.maxEnergy() + (p.status.nextEnergy || 0); delete p.status.nextEnergy;
      if (p.status.poison > 0) { this.dealDamage(null, p, p.status.poison, { kind: 'poison' }); this.applyStatus(p, 'poison', -1, true); if (this.checkEnd()) return; }
      if (p.status.plumAura) this.addPlum(p.status.plumAura);
      if (p.status.dragonAura) this.applyStatus(p, 'dragon', p.status.dragonAura);
      if (p.status.energyAura) p.energy += p.status.energyAura;
      if (p.status.poisonAura) for (const e of this.aliveEnemies()) this.applyPoison(e, p.status.poisonAura);
      this.relicHook('onTurnStart');
      let n = this.handSize() + (p.status.nextDraw || 0); delete p.status.nextDraw;
      if (cb.turn === 1 && this.hasRelic('biyeon')) n += 2;
      this.draw(n);
      for (const e of this.aliveEnemies()) e.intent = e.def.ai(e, this);
      this.checkEnd();
      this.emit('turnStart');
    }
    draw(n) {
      const cb = this.cb; let drawn = 0;
      for (let i = 0; i < n; i++) {
        if (cb.hand.length >= 10) break;
        if (!cb.draw.length) {
          if (!cb.discard.length) break;
          cb.draw = U.shuffle(cb.discard); cb.discard = [];
          this.emit('shuffle');
        }
        cb.hand.push(cb.draw.pop()); drawn++;
      }
      if (drawn) this.emit('draw', { n: drawn });
    }
    cost(c) { const d = WX.CARDS[c.id]; return c.up && d.costU !== undefined ? d.costU : d.cost; }
    isExhaust(c) { const d = WX.CARDS[c.id]; return c.up && d.exhaustU !== undefined ? d.exhaustU : !!d.exhaust; }
    canPlay(c) {
      const d = WX.CARDS[c.id];
      if (!this.cb || this.cb.result || d.unplayable) return false;
      return this.cost(c) <= this.cb.p.energy;
    }
    playCard(uid, targetUid) {
      const cb = this.cb; if (!cb || cb.result) return false;
      const i = cb.hand.findIndex(c => c.uid === uid); if (i < 0) return false;
      const c = cb.hand[i], d = WX.CARDS[c.id], p = cb.p;
      if (!this.canPlay(c)) return false;
      let t = null;
      if (d.target === 'enemy') {
        t = cb.enemies.find(e => e.uid === targetUid && !e.dead);
        if (!t) { const al = this.aliveEnemies(); if (al.length === 1) t = al[0]; else return false; }
      }
      p.energy -= this.cost(c);
      cb.hand.splice(i, 1);
      if (d.type === 'attack') cb.attacks++;
      cb.playing = c;
      this.emit('play', { card: c, def: d, target: t });
      d.play(this, t, c.up, c);
      if (d.type === 'attack' && this.run.hero === 'hwasan') this.addPlum(1);
      if (d.tags && d.tags.includes('dragon')) this.applyStatus(p, 'dragon', 1);
      this.relicHook('onCardPlay', d, c);
      if (d.type !== 'power') { if (this.isExhaust(c)) { cb.exhaust.push(c); this.emit('exhaust', { card: c }); } else cb.discard.push(c); }
      cb.playing = null;
      this.run.stats.cards++;
      this.checkEnd();
      return true;
    }

    hit(t, base, times = 1, opts = {}) {
      let total = 0;
      for (let i = 0; i < times; i++) {
        if (!t || t.dead || this.cb.result) break;
        let mult = opts.mult || 1;
        if (this.hasRelic('mukryong') && this.cb.attacks === 1 && this.cb.playing && WX.CARDS[this.cb.playing.id].type === 'attack') mult *= 2;
        total += this.dealDamage(this.p, t, this.calcAtk(this.p, t, base, { mult }), { kind: 'attack', fx: opts.fx });
      }
      return total;
    }
    hitAll(base, times = 1, opts = {}) { let t = 0; for (let i = 0; i < times; i++) for (const e of this.aliveEnemies()) t += this.hit(e, base, 1, opts); return t; }
    hitRandom(base, times = 1, opts = {}) { let t = 0; for (let i = 0; i < times; i++) { const al = this.aliveEnemies(); if (!al.length || this.cb.result) break; t += this.hit(U.pick(al), base, 1, opts); } return t; }

    dealDamage(src, tgt, amt, opts = {}) {
      if (!tgt || tgt.dead || !this.cb || this.cb.result) return 0;
      amt = Math.max(0, Math.floor(amt));
      const kind = opts.kind || 'attack';
      let blocked = 0;
      if (kind !== 'poison' && kind !== 'bleed' && kind !== 'direct') { blocked = Math.min(tgt.block, amt); tgt.block -= blocked; }
      const loss = amt - blocked;
      tgt.hp -= loss;
      if (src && src.isPlayer && !tgt.isPlayer) { this.run.stats.dmg += loss; if (loss > this.run.stats.maxHit) this.run.stats.maxHit = loss; }
      this.emit('damage', { u: tgt, amt: loss, blocked, kind, src, fx: opts.fx });
      if (tgt.hp <= 0) {
        if (tgt.isPlayer) { tgt.hp = 0; this.cb.result = 'lose'; this.emit('death', { u: tgt }); return loss; }
        if (tgt.status.undying) { delete tgt.status.undying; tgt.hp = Math.floor(tgt.maxHp * 0.4); this.emit('revive', { u: tgt }); this.say(tgt, '크르르르…'); }
        else {
          tgt.hp = 0; tgt.dead = true; tgt.block = 0; tgt.intent = null; this.run.stats.kills++;
          this.emit('death', { u: tgt });
          if (tgt.def.boss) for (const m of this.aliveEnemies()) if (m.minion) { m.dead = true; m.hp = 0; this.emit('death', { u: m, flee: true }); }
          for (const e of this.aliveEnemies()) if (e.def.onAllyDeath) e.def.onAllyDeath(e, this, tgt);
          this.checkEnd();
        }
      } else if (!tgt.isPlayer && tgt.def.onDamaged) tgt.def.onDamaged(tgt, this);
      if (kind === 'attack' && src && !src.dead && !this.cb.result) {
        if (tgt.status.thorns > 0) this.dealDamage(tgt, src, tgt.status.thorns, { kind: 'thorns' });
        if (tgt.isPlayer && tgt.status.reflect && amt > 0) this.dealDamage(tgt, src, amt, { kind: 'thorns' });
      }
      return loss;
    }
    checkEnd() {
      const cb = this.cb; if (!cb) return null;
      if (cb.result) return cb.result;
      if (cb.p.hp <= 0) cb.result = 'lose';
      else if (!this.aliveEnemies().length) cb.result = 'win';
      return cb.result;
    }
    applyStatus(u, key, n, quiet) {
      if (!u || u.dead || !n) return;
      if (key === 'stun' && u.def && u.def.boss) { this.emit('immune', { u, text: '점혈 면역' }); return; }
      if (u.isPlayer && key === 'poison' && n > 0 && this.run.hero === 'tang') { this.emit('immune', { u, text: '만독불침' }); return; }
      u.status[key] = (u.status[key] || 0) + n;
      if (u.status[key] <= 0 && key !== 'str' && key !== 'dex') delete u.status[key];
      if (u.status[key] === 0) delete u.status[key];
      this.emit('status', { u, key, n, quiet });
    }
    applyPoison(u, n) { this.applyStatus(u, 'poison', n + (this.run.hero === 'tang' ? 1 : 0) + (this.hasRelic('geumjam') ? 1 : 0)); }
    poisonBonus() { return (this.run && this.run.hero === 'tang' ? 1 : 0) + (this.hasRelic('geumjam') ? 1 : 0); }
    addPlum(n) { const cur = this.st(this.p, 'plum'); const add = Math.min(n, 20 - cur); if (add > 0) this.applyStatus(this.p, 'plum', add, true); }
    gainBlock(n, raw) { const p = this.p; if (!p) return; if (!raw) n += (p.status.dex || 0); n = Math.max(0, Math.floor(n)); if (!n) return; p.block += n; this.emit('block', { u: p, amt: n }); }
    enemyBlock(e, n) { if (!n || e.dead) return; e.block += n; this.emit('block', { u: e, amt: n }); }
    enemyAttack(e, base, hits = 1) {
      let tot = 0;
      for (let i = 0; i < hits; i++) { if (this.cb.result || e.dead) break; tot += this.dealDamage(e, this.p, this.calcAtk(e, this.p, base), { kind: 'attack' }); }
      return tot;
    }
    gainEnergy(n) { this.p.energy += n; this.emit('energy', { n }); }
    healUnit(u, n) { if (!u || u.dead) return; const b = u.hp; u.hp = Math.min(u.maxHp, u.hp + n); if (u.hp > b) this.emit('heal', { u, amt: u.hp - b }); }
    heal(n) {
      if (this.cb) return this.healUnit(this.cb.p, n);
      const b = this.run.hp; this.run.hp = Math.min(this.run.maxHp, this.run.hp + n); this.emit('heal', { amt: this.run.hp - b });
    }
    gainMaxHp(n) { this.run.maxHp += n; this.run.hp += n; if (this.cb) { this.cb.p.maxHp += n; this.cb.p.hp += n; } }
    loseHp(n) { if (this.cb) this.dealDamage(null, this.cb.p, n, { kind: 'direct' }); else this.run.hp = Math.max(1, this.run.hp - n); this.emit('hurt', { amt: n }); }
    gainGold(n) { this.run.gold += n; this.emit('gold', { n }); }
    loseGold(n) { this.run.gold = Math.max(0, this.run.gold - n); this.emit('gold', { n: -n }); }
    say(u, text) { this.emit('say', { u, text }); }
    addCardToCombat(id, where = 'discard') {
      const c = this.mkCard(id);
      if (where === 'draw') this.cb.draw.splice(U.rand(0, this.cb.draw.length), 0, c);
      else if (where === 'hand' && this.cb.hand.length < 10) this.cb.hand.push(c);
      else this.cb.discard.push(c);
      this.emit('addCard', { card: c, where });
    }
    addCardToDeck(id, up = false) { const c = this.mkCard(id, up); this.run.deck.push(c); this.emit('deck'); return c; }
    removeCard(uid) { this.run.deck = this.run.deck.filter(c => c.uid !== uid); this.emit('deck'); }
    canUpgrade(c) { const d = WX.CARDS[c.id]; return !c.up && d.type !== 'curse'; }
    upgradeCard(uid) { const c = this.run.deck.find(x => x.uid === uid); if (c && this.canUpgrade(c)) { c.up = true; this.emit('deck'); return true; } return false; }
    upgradeRandom(n, type) {
      const cand = U.shuffle(this.run.deck.filter(c => this.canUpgrade(c) && (!type || WX.CARDS[c.id].type === type)));
      cand.slice(0, n).forEach(c => { c.up = true; });
      return Math.min(n, cand.length);
    }

    endPlayerTurn() {
      const cb = this.cb, p = cb.p; if (!cb || cb.result) return [];
      for (const c of cb.hand.slice()) { const d = WX.CARDS[c.id]; if (d.onTurnEndInHand) d.onTurnEndInHand(this, c); }
      for (const c of cb.hand) { if (WX.CARDS[c.id].ethereal) cb.exhaust.push(c); else cb.discard.push(c); }
      cb.hand = [];
      this.emit('discardHand');
      if (p.status.plumBloom && p.status.plum > 0) {
        for (let i = 0; i < p.status.plumBloom; i++) { const al = this.aliveEnemies(); if (!al.length) break; this.dealDamage(p, U.pick(al), p.status.plum, { kind: 'plum', fx: 'plum' }); }
      }
      if (p.status.bleed > 0) { this.dealDamage(null, p, p.status.bleed, { kind: 'bleed' }); this.applyStatus(p, 'bleed', -1, true); }
      this.decay(p);
      this.relicHook('onTurnEnd');
      if (this.checkEnd()) return [];
      const steps = cb.enemies.filter(e => !e.dead).map(e => ({ e, run: () => this.enemyAct(e) }));
      steps.push({ e: null, run: () => this.startPlayerTurn() });
      return steps;
    }
    decay(u) { for (const k of ['weak', 'vuln']) if (u.status[k] > 0) { u.status[k]--; if (!u.status[k]) delete u.status[k]; } }
    enemyAct(e) {
      if (e.dead || this.cb.result) return;
      if (!e.status.barricade) e.block = 0;
      if (e.status.poison > 0) { this.dealDamage(null, e, e.status.poison, { kind: 'poison' }); if (!e.dead) this.applyStatus(e, 'poison', -1, true); if (e.dead || this.cb.result) return; }
      if (e.status.stun > 0) { this.applyStatus(e, 'stun', -1, true); this.emit('stunned', { u: e }); }
      else if (e.intent) { this.emit('enemyAct', { u: e, intent: e.intent }); e.intent.act(this, e); }
      e.turn++;
      if (e.dead || this.cb.result) return;
      if (e.status.bleed > 0) { this.dealDamage(null, e, e.status.bleed, { kind: 'bleed' }); if (!e.dead) this.applyStatus(e, 'bleed', -1, true); }
      if (!e.dead && e.status.ritual) this.applyStatus(e, 'str', e.status.ritual);
      this.decay(e);
      this.checkEnd();
    }
    usePotion(i) {
      const id = this.run.potions[i]; if (!id) return false;
      const P = WX.POTIONS[id];
      if (this.cb) { if (this.cb.result) return false; }
      else if (!P.outside) return false;
      this.run.potions[i] = null;
      this.emit('potion', { id });
      P.use(this);
      if (this.cb) this.checkEnd();
      return true;
    }
    discardPotion(i) { this.run.potions[i] = null; }
    addPotion(id) { const i = this.run.potions.indexOf(null); if (i < 0) return false; this.run.potions[i] = id; return true; }
    randomPotion() { return U.pickW(Object.keys(WX.POTIONS), k => WX.POTIONS[k].w); }
    randomRelic(rarity) {
      let pool = Object.keys(WX.RELICS).filter(id => WX.RELICS[id].rarity !== 'boss' && !this.run.relics.includes(id) && (!rarity || WX.RELICS[id].rarity === rarity));
      if (!pool.length) return null;
      return U.pickW(pool, id => WX.RELICS[id].rarity === 'rare' ? 1 : 2.5);
    }
    addRelic(id) { if (!id || this.run.relics.includes(id)) return; this.run.relics.push(id); const r = WX.RELICS[id]; if (r.onPickup) r.onPickup(this); this.emit('relic', { id, gained: true }); }

    finishCombat() {
      const cb = this.cb, run = this.run;
      run.hp = Math.max(1, Math.min(cb.p.hp, cb.p.maxHp)); run.maxHp = cb.p.maxHp;
      this.cb = null;
      this.relicHook('onCombatWin');
      const type = cb.type;
      if (type === 'boss') run.stats.bosses++;
      if (type === 'elite') run.stats.elites++;
      if (type === 'boss' && run.act >= 3) { this.victory = true; return 'victory'; }
      const R = {
        type,
        gold: (type === 'boss' ? U.rand(90, 110) : type === 'elite' ? U.rand(30, 40) : U.rand(12, 20)) + (cb.opts.bonusGold || 0),
        insight: type === 'boss' ? 60 : type === 'elite' ? 25 : U.rand(8, 12),
        cards: this.genCardChoices(type), potion: null, relic: null, bossRelics: null
      };
      if (type === 'elite') R.relic = this.randomRelic();
      if (Math.random() < (type === 'normal' ? 0.4 : 0.7)) R.potion = this.randomPotion();
      if (type === 'boss') R.bossRelics = U.sample(Object.keys(WX.RELICS).filter(id => WX.RELICS[id].rarity === 'boss' && !run.relics.includes(id)), 3);
      this.gainGold(R.gold);
      this.gainInsight(R.insight);
      this.reward = R;
      return 'reward';
    }
    cardPool(rarity) { const s = this.hero.school; return Object.values(WX.CARDS).filter(d => d.rarity === rarity && !d.special && (d.school === s || d.school === 'neutral')); }
    genCardChoices(type, n = 3) {
      const res = []; let guard = 0; const s = this.hero.school;
      while (res.length < n && guard++ < 60) {
        const x = Math.random(); let r;
        if (type === 'boss') r = x < 0.3 ? 'legend' : 'rare';
        else if (type === 'elite') r = x < 0.07 ? 'legend' : x < 0.45 ? 'rare' : 'common';
        else r = x < 0.03 ? 'legend' : x < 0.25 ? 'rare' : 'common';
        const pool = this.cardPool(r).filter(d => !res.some(c => c.id === d.id));
        if (!pool.length) continue;
        const d = U.pickW(pool, d => d.school === s ? 2 : 1);
        res.push(this.mkCard(d.id, Math.random() < (this.run.act - 1) * 0.15));
      }
      return res;
    }
    genShop() {
      const price = r => r === 'legend' ? U.rand(150, 175) : r === 'rare' ? U.rand(72, 92) : U.rand(45, 58);
      const s = this.hero.school;
      const pickCard = (r, school) => { const p = this.cardPool(r).filter(d => school ? d.school === school : true); return p.length ? U.pick(p).id : null; };
      const ids = [pickCard('common', s), pickCard('common', s), pickCard(U.chance(0.15) ? 'legend' : 'rare', s), pickCard('common', 'neutral'), pickCard('rare', 'neutral')].filter(Boolean);
      const uniq = [...new Set(ids)];
      const cards = uniq.map(id => ({ card: this.mkCard(id), price: price(WX.CARDS[id].rarity), sold: false }));
      const sale = U.pick(cards); if (sale) { sale.price = Math.floor(sale.price / 2); sale.sale = true; }
      const relics = []; for (let i = 0; i < 3; i++) { const r = this.randomRelic(); if (r && !relics.some(x => x.id === r)) relics.push({ id: r, price: WX.RELICS[r].rarity === 'rare' ? U.rand(210, 250) : U.rand(140, 165), sold: false }); }
      const potions = [0, 1, 2].map(() => { const id = this.randomPotion(); return { id, price: U.rand(40, 70), sold: false }; });
      this.shop = { cards, relics, potions, removed: false };
    }
    buy(kind, i) {
      const it = this.shop[kind][i]; if (!it || it.sold || this.run.gold < it.price) return false;
      if (kind === 'potions' && !this.run.potions.includes(null)) return false;
      this.run.gold -= it.price; it.sold = true;
      if (kind === 'cards') this.run.deck.push(it.card);
      if (kind === 'relics') this.addRelic(it.id);
      if (kind === 'potions') this.addPotion(it.id);
      this.emit('gold', { n: -it.price });
      return true;
    }
    shopRemove(uid) { if (this.shop.removed || this.run.gold < this.run.removeCost) return false; this.run.gold -= this.run.removeCost; this.run.removeCost += 25; this.shop.removed = true; this.removeCard(uid); return true; }
    restHeal() { if (this.hasRelic('yeouiju')) return 0; const n = Math.floor(this.run.maxHp * 0.3); const b = this.run.hp; this.heal(n); return this.run.hp - b; }
    pickEvent() {
      let pool = WX.EVENTS.filter(e => e.acts.includes(this.run.act) && !this.run.seenEvents.includes(e.id));
      if (!pool.length) { this.run.seenEvents = []; pool = WX.EVENTS.filter(e => e.acts.includes(this.run.act)); }
      const ev = U.pick(pool); this.run.seenEvents.push(ev.id); return ev;
    }
    chooseEvent(i) {
      const ch = this.curEvent.choices[i];
      if (!ch || (ch.cond && !ch.cond(this))) return null;
      return ch.go(this) || { text: '' };
    }

    /* 카드 설명 미리보기 도우미 */
    descHelper(staticMode) {
      const g = this, inC = !!(this.cb && !staticMode);
      const show = (v, base) => U.num(v, v > base ? 'up' : v < base ? 'down' : '');
      return {
        inC,
        d: base => { if (!inC) return U.num(base); return show(g.calcAtk(g.p, null, base), base); },
        b: base => { if (!inC) return U.num(base); return show(Math.max(0, base + (g.p.status.dex || 0)), base); },
        po: n => U.num(n + (g.run ? g.poisonBonus() : 0)),
        st: k => inC ? (g.p.status[k] || 0) : 0,
        block: () => inC ? g.p.block : 0
      };
    }
  }
  WX.Game = Game;
})(globalThis.WX = globalThis.WX || {});
