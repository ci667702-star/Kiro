// 규칙 검사: node tools/test.js
const assert = require('assert');
const path = require('path');
const mem = {};
globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem(k, v) { mem[k] = v; }, removeItem(k) { delete mem[k]; } };
for (const f of ['core', 'cards', 'enemies', 'items', 'events', 'engine']) require(path.join(__dirname, '..', 'js', f + '.js'));
const WX = globalThis.WX;
const META = 'geomro_meta_v1';
const reset = () => { for (const k in mem) delete mem[k]; };
const fight = (id, hero = 'hwasan', asc = 0) => {
  const g = new WX.Game(); g.newRun(hero, asc); g.run.hp = g.run.maxHp = 9999;
  g.startCombat([id], 'boss'); return { g, e: g.cb.enemies[0] };
};
const endTurn = g => { for (const s of g.endPlayerTurn()) s.run(); };
const tests = {
  '장마다 정해진 우두머리 중 하나가 나온다'() {
    const seen = new Set();
    for (let i = 0; i < 200; i++) { const g = new WX.Game(); g.newRun('tang'); seen.add(g.pickEncounter('boss')[0]); }
    assert.deepStrictEqual([...seen].sort(), ['greenKing', 'madoboss']);
  },
  '우두머리 정보가 없는 예전 저장도 이어진다'() {
    const g = new WX.Game(); g.newRun('tang'); delete g.run.boss; delete g.run.asc; g.save();
    const h = new WX.Game(); assert(h.load());
    assert.deepStrictEqual(h.pickEncounter('boss'), ['madoboss']); assert.strictEqual(h.asc, 0);
  },
  '녹림왕: 기 모을 때 22 피해를 주면 붕산격이 끊긴다'() {
    const { g, e } = fight('greenKing'); endTurn(g);
    assert(e.intent.note);
    g.dealDamage(g.p, e, 21); assert.strictEqual(e.intent.k, 'buf');
    g.dealDamage(g.p, e, 1); assert.strictEqual(e.intent.k, 'sleep');
    endTurn(g); assert.strictEqual(e.intent.name, '헛손질');
  },
  '녹림왕: 막지 못하면 붕산격이 나온다'() {
    const { g, e } = fight('greenKing'); endTurn(g); endTurn(g);
    assert.strictEqual(e.intent.name, '붕산격');
    g.dealDamage(g.p, e, 25); assert.strictEqual(e.intent.name, '붕산격');
  },
  '요월: 분신 수만큼 호신강기를 얻고, 쓰러지면 분신도 사라진다'() {
    const { g, e } = fight('moonLady'); endTurn(g);
    assert.strictEqual(g.aliveEnemies().length, 3); assert.strictEqual(e.block, 14);
    e.block = 0; g.dealDamage(g.p, e, 9999); assert.strictEqual(g.cb.result, 'win');
  },
  '천마: 2페이즈는 천마멸세로 시작한다'() {
    const { g, e } = fight('heavenlyDemon'); g.dealDamage(g.p, e, 220); endTurn(g);
    assert.strictEqual(e.intent.name, '천마멸세');
  },
  '축기는 다음 턴 내력을 한 번만 늘린다'() {
    const { g } = fight('heavenlyDemon'); const c = g.mkCard('josik'); g.cb.hand.push(c); g.playCard(c.uid);
    endTurn(g); assert.strictEqual(g.p.energy, 4); endTurn(g); assert.strictEqual(g.p.energy, 3);
  },
  '천외천은 이긴 단계의 다음 단계만 열린다'() {
    const g = new WX.Game(); g.newRun('tang', 5); assert.strictEqual(g.asc, 0);
    g.recordRun(false); assert.strictEqual(g.maxAsc(), 0);
    g.newRun('tang'); g.recordRun(true); assert.strictEqual(g.maxAsc(), 1);
    g.newRun('tang', 0); g.recordRun(true); assert.strictEqual(g.maxAsc(), 1);
    for (let i = 0; i < 9; i++) { g.newRun('tang', 9); g.recordRun(true); }
    assert.strictEqual(g.maxAsc(), 5);
  },
  '예전 기록에 승리가 있으면 1단이 열려 있다'() {
    mem[META] = JSON.stringify({ runs: 3, wins: { tang: 1 }, best: 1, history: [] });
    assert.strictEqual(new WX.Game().maxAsc(), 1);
  },
  '천외천 5단 효과가 모두 적용된다'() {
    mem[META] = JSON.stringify({ runs: 9, wins: { tang: 5 }, best: 1, history: [], asc: 5 });
    const { g, e } = fight('madoboss', 'tang', 5);
    assert.strictEqual(e.maxHp, Math.round(140 * 1.1 * 1.15)); assert.strictEqual(e.status.str, 1);
    assert(g.run.deck.some(c => c.id === 'simma'));
    g.cb = null; g.run.maxHp = 100; g.run.hp = 40; g.nextAct(); assert.strictEqual(g.run.hp, 70);
  }
};
let bad = 0;
for (const [n, f] of Object.entries(tests)) { reset(); try { f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n', e.message); } }
process.exit(bad ? 1 : 0);
