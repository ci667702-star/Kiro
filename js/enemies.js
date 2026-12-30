(function (WX) {
  'use strict';
  const U = WX.U;
  const E = WX.ENEMIES = {};

  /* 의도(intent) 빌더 */
  const I = {
    atk: (name, dmg, hits = 1, after) => ({ k: after ? 'atkdebuf' : 'atk', name, dmg, hits, act(g, e) { const d = g.enemyAttack(e, dmg, hits); if (after) after(g, e, d); } }),
    atkDef: (name, dmg, hits, blk) => ({ k: 'atkdef', name, dmg, hits, act(g, e) { g.enemyAttack(e, dmg, hits); g.enemyBlock(e, blk); } }),
    def: (name, blk, after) => ({ k: 'def', name, act(g, e) { g.enemyBlock(e, blk); if (after) after(g, e); } }),
    buf: (name, fn) => ({ k: 'buf', name, act: fn }),
    debuf: (name, fn) => ({ k: 'debuf', name, act: fn }),
    summon: (name, fn) => ({ k: 'summon', name, act: fn }),
    heal: (name, fn) => ({ k: 'heal', name, act: fn }),
    sleep: (name) => ({ k: 'sleep', name, act() {} })
  };
  WX.INTENT = I;

  /* 가중 무작위, 같은 행동 3연속 금지 */
  function choose(e, opts) {
    const h = e.hist, a = h[h.length - 1], b = h[h.length - 2];
    let c = opts.filter(o => !(a === o.id && b === o.id) && !(o.once && h.includes(o.id)) && !(o.nr && a === o.id) && (!o.cond || o.cond()));
    if (!c.length) c = opts;
    const o = U.pickW(c);
    h.push(o.id);
    return o.f();
  }
  const cyc = (e, list) => list[e.turn % list.length]();
  function D(id, o) { o.id = id; E[id] = o; }

  /* ═════════════ 제1장 ═════════════ */
  D('bandit', { name: '산적 졸개', hanja: '賊', hp: [18, 23],
    ai: (e, g) => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('칼질', 6) },
      { id: 'b', w: 1, f: () => I.atkDef('기습', 4, 1, 4) },
      { id: 'c', w: 1, nr: true, f: () => I.debuf('노려보기', g => g.applyStatus(g.p, 'weak', 1)) }
    ]) });
  D('wolf', { name: '굶주린 늑대', hanja: '狼', hp: [11, 15],
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('물어뜯기', 3, 2) },
      { id: 'b', w: 1, f: () => I.atk('할퀴기', 5, 1, g => g.applyStatus(g.p, 'bleed', 2)) }
    ]) });
  D('axeman', { name: '흑풍채 도부수', hanja: '斧', hp: [30, 35],
    ai: e => e.turn === 0 ? I.buf('도끼를 간다', (g, e) => g.applyStatus(e, 'str', 2)) : choose(e, [
      { id: 'a', w: 1, nr: true, f: () => I.atk('내려찍기', 10) },
      { id: 'b', w: 1, f: () => I.atkDef('휘두르기', 6, 1, 6) }
    ]) });
  D('ronin', { name: '사파 낭인', hanja: '浪', hp: [32, 38],
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('쾌도', 8) },
      { id: 'b', w: 1, nr: true, f: () => I.debuf('비열한 수작', g => { g.applyStatus(g.p, 'vuln', 2); g.applyStatus(g.p, 'weak', 1); }) },
      { id: 'c', w: 1, f: () => I.def('도를 거두다', 9, (g, e) => g.applyStatus(e, 'str', 1)) }
    ]) });
  D('snake', { name: '독사', hanja: '蛇', hp: [14, 18],
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('독니', 3, 1, g => g.applyStatus(g.p, 'poison', 3)) },
      { id: 'b', w: 1, f: () => I.atk('휘감기', 6) }
    ]) });
  D('iron', { name: '철혈도객', hanja: '鐵', hp: [76, 82], elite: true,
    onSpawn: e => { e.mem.o = U.rand(0, 2); },
    ai: e => [() => I.atk('철혈일도', 15), () => I.def('철벽', 12, (g, e) => g.applyStatus(e, 'str', 2)), () => I.atk('연환도', 5, 3)][(e.turn + e.mem.o) % 3]() });
  D('twinBlack', { name: '흑괴', hanja: '黑', hp: [42, 46], elite: true,
    onAllyDeath: (e, g, d) => { if (d.id === 'twinWind') { g.applyStatus(e, 'str', 4); g.say(e, '아우야!! 네놈을 찢어 죽이겠다!'); } },
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('흑살장', 11) },
      { id: 'b', w: 1, f: () => I.atk('협공', 6, 1, g => g.applyStatus(g.p, 'bleed', 3)) }
    ]) });
  D('twinWind', { name: '풍괴', hanja: '風', hp: [38, 42], elite: true,
    onAllyDeath: (e, g, d) => { if (d.id === 'twinBlack') { g.applyStatus(e, 'str', 4); g.say(e, '형님!! 이 원한, 피로 갚으리라!'); } },
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('풍마권', 4, 2) },
      { id: 'b', w: 1, nr: true, f: () => I.debuf('혼란', g => { g.applyStatus(g.p, 'weak', 2); }) },
      { id: 'c', w: 1, nr: true, f: () => I.def('풍벽', 0, g => { for (const a of g.aliveEnemies()) g.enemyBlock(a, 7); }) }
    ]) });
  D('tiger', { name: '산군', hanja: '虎', hp: [82, 88], elite: true,
    ai: e => cyc(e, [
      () => I.debuf('포효', g => { g.applyStatus(g.p, 'weak', 2); g.applyStatus(g.p, 'vuln', 2); }),
      () => I.atk('덮치기', 20),
      () => I.atk('발톱', 8, 2),
      () => I.atk('물어뜯기', 7, 1, g => g.applyStatus(g.p, 'bleed', 4))
    ]) });
  D('madoboss', { name: '흑풍채주 마도광', hanja: '魔刀', hp: [140, 140], boss: true,
    onSpawn: (e, g) => g.say(e, '흐흐흐… 이 흑풍채의 길목을 지나가려면 목을 두고 가라!'),
    ai: (e, g) => e.turn === 0
      ? I.summon('수하 소집', (g, e) => { g.summon('bandit'); g.summon('bandit'); g.say(e, '얘들아, 쳐라!'); })
      : cyc({ turn: e.turn - 1 }, [
        () => I.atk('폭풍도', 6, 2),
        () => I.def('도기 응축', 10, (g, e) => g.applyStatus(e, 'str', 1)),
        () => I.atk('광풍참', 20),
        () => I.atk('흑풍난무', 4, 3, g => g.applyStatus(g.p, 'weak', 1)),
        () => g.aliveEnemies().filter(x => x.minion).length < 1
          ? I.summon('호령', (g, e) => { g.summon('bandit'); g.say(e, '이놈들, 뭣들 하느냐!'); })
          : I.buf('호령', g => { for (const a of g.aliveEnemies()) g.applyStatus(a, 'str', 1); })
      ]) });

  // 기를 모으는 턴에 충분한 피해를 주면 필살기가 끊긴다
  const BREAK = 22;
  D('greenKing', { name: '녹림왕 철패산', hanja: '綠林', hp: [200, 200], boss: true,
    onSpawn: (e, g) => g.say(e, '녹림 칠십이채가 다 내 발아래다. 어디, 네놈 뼈는 얼마나 단단하냐?'),
    onDamaged: (e, g) => {
      if (e.mem.chargeHp == null || e.mem.chargeHp - e.hp < BREAK) return;
      e.mem.chargeHp = null; e.mem.broken = true;
      e.intent = I.sleep('자세가 무너졌다');
      g.applyStatus(e, 'vuln', 2);
      g.say(e, '크윽! 기혈이…!');
    },
    ai: (e, g) => cyc(e, [
      () => I.atk('산악권', 14),
      () => {
        e.mem.chargeHp = e.hp; e.mem.broken = false;
        g.say(e, '산을 무너뜨리는 일격을 보여 주마!');
        const it = I.buf(`기 모으기 · ${BREAK} 피해로 저지`, (g, e) => { e.mem.chargeHp = null; });
        it.note = `이번 턴에 체력을 ${BREAK} 이상 깎으면 자세가 무너져 붕산격을 쓰지 못한다.`;
        return it;
      },
      () => e.mem.broken ? I.atk('헛손질', 9) : I.atk('붕산격', 34),
      () => I.def('철포공', 14, (g, e) => g.applyStatus(e, 'str', 3)),
      () => I.atk('연환각', 6, 3)
    ]) });

  /* ═════════════ 제2장 ═════════════ */
  D('cultist', { name: '혈교 무사', hanja: '血', hp: [44, 50],
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('혈도', 12) },
      { id: 'b', w: 2, f: () => I.atk('혈격', 7, 1, g => g.applyStatus(g.p, 'bleed', 3)) },
      { id: 'c', w: 1, nr: true, f: () => I.def('혈기', 6, (g, e) => g.applyStatus(e, 'str', 2)) }
    ]) });
  D('shaman', { name: '혈교 술사', hanja: '咒', hp: [34, 38],
    ai: (e, g) => choose(e, [
      { id: 'a', w: 2, cond: () => g.aliveEnemies().some(x => x.hp < x.maxHp - 8), f: () => I.heal('혈치유', g => { for (const a of g.aliveEnemies()) g.healUnit(a, 12); }) },
      { id: 'b', w: 1, nr: true, f: () => I.buf('혈주', g => { for (const a of g.aliveEnemies()) g.applyStatus(a, 'str', 2); }) },
      { id: 'c', w: 2, f: () => I.atk('저주', 6, 1, g => g.applyStatus(g.p, 'weak', 2)) }
    ]) });
  D('assassin', { name: '귀영 자객', hanja: '影', hp: [30, 34],
    ai: e => cyc(e, [() => I.atk('연격', 5, 3), () => I.def('은신', 14), () => I.atk('암살', 18)]) });
  D('jiangshi', { name: '강시', hanja: '屍', hp: [58, 64],
    onSpawn: (e, g) => g.applyStatus(e, 'undying', 1, true),
    ai: e => cyc(e, [() => I.atk('강시권', 14), () => I.sleep('덜그럭…'), () => I.atk('시독', 7, 1, g => g.applyStatus(g.p, 'poison', 3))]) });
  D('poisoner', { name: '독마 문도', hanja: '毒', hp: [36, 40],
    ai: e => choose(e, [
      { id: 'a', w: 1, nr: true, f: () => I.debuf('독무', g => g.applyStatus(g.p, 'poison', 5)) },
      { id: 'b', w: 2, f: () => I.atk('독장', 7, 1, g => g.applyStatus(g.p, 'poison', 2)) }
    ]) });
  D('bloodguard', { name: '혈교 호법', hanja: '護', hp: [125, 135], elite: true,
    ai: e => e.turn === 0 ? I.buf('혈공 운기', (g, e) => g.applyStatus(e, 'str', 3)) : choose(e, [
      { id: 'a', w: 2, f: () => I.atk('혈룡장', 18) },
      { id: 'b', w: 2, f: () => I.atk('혈장연타', 6, 3) },
      { id: 'c', w: 1, nr: true, f: () => I.def('호신혈기', 16, (g, e) => g.applyStatus(e, 'str', 2)) }
    ]) });
  D('ghostlady', { name: '쌍검귀녀', hanja: '鬼', hp: [95, 102], elite: true,
    onSpawn: (e, g) => g.say(e, '호호… 예쁜 피를 보여주렴.'),
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('쌍검난무', 5, 4) },
      { id: 'b', w: 2, f: () => I.atk('혈화', 10, 1, g => g.applyStatus(g.p, 'bleed', 5)) },
      { id: 'c', w: 1, nr: true, f: () => I.def('귀영보', 12) }
    ]) });
  D('jiangshiKing', { name: '철갑강시왕', hanja: '殭', hp: [150, 160], elite: true,
    onSpawn: (e, g) => g.applyStatus(e, 'thorns', 3, true),
    ai: e => cyc(e, [() => I.def('철갑', 22), () => I.atk('시왕권', 22), () => I.debuf('시독무', g => { g.applyStatus(g.p, 'poison', 6); g.applyStatus(g.p, 'weak', 1); })]) });
  D('bloodboss', { name: '혈마 혈영자', hanja: '血魔', hp: [270, 270], boss: true,
    onSpawn: (e, g) => g.say(e, '백 년의 봉인이 풀렸다. 강호를 피로 씻어 주마!'),
    onDamaged: (e, g) => { if (!e.mem.p2 && e.hp <= e.maxHp / 2) { e.mem.p2 = true; g.say(e, '혈교도여, 일어나라!'); g.summon('cultist'); g.summon('cultist'); } },
    ai: e => cyc(e, [
      () => I.debuf('혈해천지', g => { g.applyStatus(g.p, 'weak', 2); g.applyStatus(g.p, 'vuln', 2); }),
      () => I.atk('혈우', 4, 5),
      () => I.atk('흡혈마공', 16, 1, (g, e, d) => { if (d > 0) g.healUnit(e, d); }),
      () => I.def('혈기폭주', 20, (g, e) => g.applyStatus(e, 'str', 3))
    ]) });

  // 분신이 남아 있는 동안 행동할 때마다 호신강기를 두른다
  D('phantom', { name: '요월의 분신', hanja: '影', hp: [26, 30],
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('허영검', 6) },
      { id: 'b', w: 1, nr: true, f: () => I.atk('월광', 4, 1, g => g.applyStatus(g.p, 'weak', 1)) }
    ]) });
  const phantoms = g => g.aliveEnemies().filter(x => x.id === 'phantom').length;
  function mirrored(it) {
    const act = it.act;
    it.act = (g, e) => { act(g, e); g.enemyBlock(e, 7 * phantoms(g)); };
    it.note = '행동한 뒤 살아 있는 분신 하나당 호신강기 7을 얻는다.';
    return it;
  }
  D('moonLady', { name: '환월궁주 요월', hanja: '妖月', hp: [280, 280], boss: true,
    onSpawn: (e, g) => g.say(e, '물에 비친 달을 벨 수 있겠느냐? 어느 것이 진짜 나일까…'),
    ai: (e, g) => mirrored(cyc(e, [
      () => I.summon('경화수월', (g, e) => { g.summon('phantom'); g.summon('phantom'); }),
      () => I.atk('월영검', 7, 3),
      () => I.debuf('미혼무', g => { g.applyStatus(g.p, 'weak', 2); g.addCardToCombat('hwangak', 'draw'); g.addCardToCombat('hwangak', 'discard'); }),
      () => I.atk('섭혼장', 20, 1, g => g.applyStatus(g.p, 'bleed', 4)),
      () => phantoms(g) < 2
        ? I.summon('달그림자', (g, e) => { g.summon('phantom'); g.say(e, '벤 것은 그림자뿐이란다.'); })
        : I.buf('월하광무', g => { for (const a of g.aliveEnemies()) g.applyStatus(a, 'str', 2); })
    ])) });

  /* ═════════════ 제3장 ═════════════ */
  D('demonDisciple', { name: '천마신교 교도', hanja: '敎', hp: [52, 58],
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('마검', 13) },
      { id: 'b', w: 2, f: () => I.atkDef('마공', 8, 1, 8) },
      { id: 'c', w: 1, nr: true, f: () => I.buf('광신', (g, e) => g.applyStatus(e, 'str', 2)) }
    ]) });
  D('demonCaptain', { name: '마교 무사장', hanja: '將', hp: [68, 74],
    ai: e => cyc(e, [
      () => I.buf('호령', g => { for (const a of g.aliveEnemies()) g.applyStatus(a, 'str', 2); }),
      () => I.atk('쌍도', 9, 2),
      () => I.atk('마도참', 20)
    ]) });
  D('illusionist', { name: '환술사', hanja: '幻', hp: [44, 48],
    ai: e => choose(e, [
      { id: 'a', w: 1, nr: true, f: () => I.debuf('환영술', g => { g.addCardToCombat('hwangak', 'discard'); g.addCardToCombat('hwangak', 'draw'); }) },
      { id: 'b', w: 2, f: () => I.atk('환영검', 9) },
      { id: 'c', w: 1, nr: true, f: () => I.debuf('미혼향', g => g.applyStatus(g.p, 'weak', 2)) }
    ]) });
  D('demonMan', { name: '마인', hanja: '魔', hp: [60, 66],
    onSpawn: (e, g) => g.applyStatus(e, 'ritual', 2, true),
    ai: e => choose(e, [{ id: 'a', w: 1, f: () => I.atk('마수', 8) }, { id: 'b', w: 1, f: () => I.atk('마기', 4, 2) }]) });
  D('leftGuard', { name: '좌호법', hanja: '左', hp: [100, 106], elite: true,
    onAllyDeath: (e, g) => { g.applyStatus(e, 'str', 5); g.say(e, '감히 우호법을…!'); },
    ai: e => choose(e, [
      { id: 'a', w: 2, f: () => I.atk('마광장', 16) },
      { id: 'b', w: 1, nr: true, f: () => I.def('합격진', 0, g => { for (const a of g.aliveEnemies()) g.enemyBlock(a, 12); }) },
      { id: 'c', w: 2, f: () => I.atk('마령조', 7, 2) }
    ]) });
  D('rightGuard', { name: '우호법', hanja: '右', hp: [95, 100], elite: true,
    onAllyDeath: (e, g) => { g.applyStatus(e, 'str', 5); g.say(e, '좌호법의 원수!'); },
    ai: (e, g) => choose(e, [
      { id: 'a', w: 1, nr: true, f: () => I.debuf('산공독', g => { g.applyStatus(g.p, 'weak', 2); g.applyStatus(g.p, 'vuln', 2); }) },
      { id: 'b', w: 2, f: () => I.atk('마창', 18) },
      { id: 'c', w: 1, cond: () => g.aliveEnemies().some(x => x.hp < x.maxHp - 15), f: () => I.heal('마령 치유', g => { for (const a of g.aliveEnemies()) g.healUnit(a, 15); }) }
    ]) });
  D('bloodKing', { name: '혈수마왕', hanja: '魔王', hp: [200, 210], elite: true,
    onSpawn: (e, g) => g.say(e, '천마님의 길을 막는 벌레로구나.'),
    ai: e => cyc(e, [() => I.def('마왕강림', 15, (g, e) => g.applyStatus(e, 'str', 3)), () => I.atk('혈수', 12, 2), () => I.atk('대파멸', 36)]) });
  D('heavenlyDemon', { name: '천마', hanja: '天魔', hp: [420, 420], boss: true,
    onSpawn: (e, g) => g.say(e, '하늘 아래 나를 막을 자, 아무도 없다.'),
    onDamaged: (e, g) => {
      if (!e.mem.p2 && e.hp <= e.maxHp / 2) {
        e.mem.p2 = true;
        delete e.status.weak; delete e.status.vuln; delete e.status.poison; delete e.status.bleed;
        g.applyStatus(e, 'str', 5);
        g.say(e, '천마해체대법(天魔解體大法)! 이제야 조금 재미있어지는구나!');
        g.emit('phase', { u: e });
      }
    },
    ai: e => {
      if (e.mem.p2) {
        if (e.mem.t2 == null) e.mem.t2 = e.turn; // 2페이즈 첫 의도부터 센다
        const t = e.turn - e.mem.t2;
        return [() => I.atk('천마멸세', 9, 4), () => I.def('천마불사신', 30, (g, e) => g.applyStatus(e, 'str', 3)), () => I.atk('천마검', 40)][t % 3]();
      }
      return cyc(e, [
        () => I.atk('천마군림보', 10, 2),
        () => I.def('천마신공', 25, (g, e) => g.applyStatus(e, 'str', 2)),
        () => I.atk('천마혈하', 30),
        () => I.debuf('천마압', g => { g.applyStatus(g.p, 'weak', 3); g.applyStatus(g.p, 'vuln', 3); g.addCardToCombat('simma', 'discard'); g.addCardToCombat('simma', 'draw'); })
      ]);
    } });

  /* ═════════════ 장 구성 ═════════════ */
  WX.ACTS = {
    1: { name: '강호초출', hanja: '江湖初出', theme: 'act1',
      desc: '산적과 사파가 들끓는 변방의 길.',
      early: [['bandit'], ['wolf', 'wolf'], ['snake', 'bandit'], ['bandit', 'wolf']],
      normal: [['axeman'], ['ronin'], ['bandit', 'bandit', 'wolf'], ['snake', 'snake', 'wolf'], ['axeman', 'snake'], ['ronin', 'wolf'], ['bandit', 'axeman']],
      elite: [['iron'], ['twinBlack', 'twinWind'], ['tiger']],
      bosses: [{ id: 'madoboss', desc: '흑풍채주 마도광이 중원으로 가는 길목을 막고 있다.' }, { id: 'greenKing', desc: '녹림왕 철패산이 중원으로 가는 산길을 틀어쥐고 있다.' }] },
    2: { name: '혈풍혈우', hanja: '血風血雨', theme: 'act2',
      desc: '백 년 전 멸문한 혈교가 되살아나 피비린내 나는 바람이 중원을 휩쓴다.',
      early: [['cultist'], ['assassin', 'poisoner'], ['jiangshi']],
      normal: [['cultist', 'shaman'], ['assassin', 'assassin'], ['jiangshi', 'poisoner'], ['cultist', 'cultist'], ['shaman', 'jiangshi'], ['poisoner', 'poisoner', 'assassin']],
      elite: [['bloodguard'], ['ghostlady'], ['jiangshiKing']],
      bosses: [{ id: 'bloodboss', desc: '그 한가운데 혈마 혈영자가 기다린다.' }, { id: 'moonLady', desc: '그 틈을 타 환월궁주 요월이 사람들의 마음을 홀리고 있다.' }] },
    3: { name: '천마강림', hanja: '天魔降臨', theme: 'act3',
      desc: '십만대산(十萬大山), 천마신교의 본산.',
      early: [['demonDisciple', 'illusionist'], ['demonMan'], ['demonCaptain']],
      normal: [['demonDisciple', 'demonDisciple'], ['demonCaptain', 'illusionist'], ['demonMan', 'demonDisciple'], ['illusionist', 'illusionist', 'demonDisciple'], ['demonCaptain', 'demonMan']],
      elite: [['leftGuard', 'rightGuard'], ['bloodKing']],
      bosses: [{ id: 'heavenlyDemon', desc: '백 년 만에 천마가 깨어나려 한다.' }] }
  };
})(globalThis.WX = globalThis.WX || {});
