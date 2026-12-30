// 개발용 헤드리스 시뮬레이터: node tools/sim.js [판수]
const path = require('path');
const base = path.join(__dirname, '..', 'js');
for (const f of ['core', 'cards', 'enemies', 'items', 'events', 'engine']) require(path.join(base, f + '.js'));
const WX = globalThis.WX, U = WX.U;
const N = +process.argv[2] || 60;
const res = { hwasan: [], gaebang: [], tang: [] };
let errors = 0;

function bot(g) {
  let guard = 0;
  while (!g.cb.result && guard++ < 60) {
    const playable = g.cb.hand.filter(c => g.canPlay(c));
    if (!playable.length) break;
    // 심법 > 공격 > 기술 우선, 비싼 카드 먼저
    playable.sort((a, b) => { const o = { power: 0, attack: 1, skill: 2 }; const da = WX.CARDS[a.id], db = WX.CARDS[b.id]; return (o[da.type] - o[db.type]) || (g.cost(b) - g.cost(a)); });
    const incoming = g.aliveEnemies().reduce((s, e) => s + (e.intent && e.intent.dmg != null ? g.intentDmg(e, e.intent.dmg) * (e.intent.hits || 1) : 0), 0);
    let c = playable[0];
    if (incoming > g.p.block + 4) { const sk = playable.find(x => WX.CARDS[x.id].type === 'skill'); if (sk) c = sk; }
    const al = g.aliveEnemies(); al.sort((a, b) => (b.def.boss ? 1 : 0) - (a.def.boss ? 1 : 0) || a.hp - b.hp);
    g.playCard(c.uid, al[0] && al[0].uid);
  }
  if (!g.cb.result) { for (const s of g.endPlayerTurn()) { if (g.cb.result) break; s.run(); } }
}

function playRun(hero) {
  const g = new WX.Game(); g.newRun(hero);
  let steps = 0;
  while (steps++ < 400) {
    const nn = g.nextNodes(); if (!nn.length) throw new Error('no next nodes');
    const pref = t => ({ rest: g.run.hp < g.run.maxHp * 0.5 ? 0 : 3, elite: g.run.hp > g.run.maxHp * 0.7 ? 2 : 6, shop: 2, event: 1, treasure: 0, battle: 1, boss: 0 }[t]);
    nn.sort((a, b) => pref(a.type) - pref(b.type));
    const n = nn[0];
    g.lastType = n.type;
    const scr = g.enterNode(n.id);
    if (scr === 'combat') {
      let t = 0; while (!g.cb.result && t++ < 80) bot(g);
      if (g.cb.result !== 'win') { (globalThis.KILL = globalThis.KILL || {})[g.cb.type + ':' + g.cb.enemies.map(e => e.id).join(',')] = (KILL[g.cb.type + ':' + g.cb.enemies.map(e => e.id).join(',')] || 0) + 1; return { won: false, act: g.run.act, floor: g.run.floor, realm: g.run.realm, turns: t }; }
      const r = g.finishCombat();
      if (r === 'victory') return { won: true, act: 3, floor: g.run.floor, realm: g.run.realm };
      const R = g.reward; if (R.cards.length) g.run.deck.push(R.cards[0]);
      if (R.relic) g.addRelic(R.relic); if (R.potion) g.addPotion(R.potion);
      if (R.bossRelics && R.bossRelics.length) g.addRelic(R.bossRelics[0]);
      if (R.type === 'boss') g.nextAct();
    } else if (scr === 'event') {
      const idx = g.curEvent.choices.findIndex(c => !c.cond || c.cond(g));
      const out = g.chooseEvent(idx);
      if (out.select === 'remove') g.removeCard(g.run.deck[0].uid);
      if (out.select === 'upgrade') g.upgradeRandom(1);
      if (out.combat) { g.startCombat(g.pickEncounter(out.combat.type), out.combat.type, out.combat); let t = 0; while (!g.cb.result && t++ < 80) bot(g); if (g.cb.result !== 'win') return { won: false, act: g.run.act, floor: g.run.floor }; g.finishCombat(); }
    } else if (scr === 'shop') { g.buy('cards', 0); g.buy('potions', 0); }
    else if (scr === 'rest') { if (g.run.hp < g.run.maxHp * 0.6) g.restHeal(); else g.upgradeRandom(1); }
    else if (scr === 'treasure') { g.addRelic(g.treasure); }
    for (let i = 0; i < g.run.potions.length; i++) if (g.run.potions[i] && WX.POTIONS[g.run.potions[i]].outside && g.run.hp < g.run.maxHp / 2) g.usePotion(i);
    JSON.parse(JSON.stringify(g.run)); // 저장 가능 여부
  }
  throw new Error('run too long');
}

for (const h of Object.keys(res)) for (let i = 0; i < N; i++) {
  try { res[h].push(playRun(h)); } catch (e) { errors++; if (errors < 5) console.error(h, e.stack); }
}
for (const h in res) {
  const r = res[h]; const w = r.filter(x => x.won).length;
  const acts = [1, 2, 3].map(a => r.filter(x => !x.won && x.act === a).length);
  console.log(h, `win ${w}/${r.length}`, 'death by act', acts.join('/'), 'avg floor', (r.reduce((s, x) => s + x.floor, 0) / r.length).toFixed(1), 'avg realm', (r.reduce((s, x) => s + (x.realm || 0), 0) / r.length).toFixed(1));
}
console.log('errors', errors);
console.log(Object.entries(globalThis.KILL || {}).sort((a, b) => b[1] - a[1]).slice(0, 12));
