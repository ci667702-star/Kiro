(function (WX) {
  'use strict';
  const CARDS = WX.CARDS = {};
  function def(id, o) {
    o.id = id; o.school = o.school || 'neutral'; o.rarity = o.rarity || 'common';
    CARDS[id] = o;
  }
  const V = (u, a, b) => (u ? b : a);
  const dr = (g) => 3 * g.st(g.p, 'dragon');

  /* ───────── 공용 기본 ───────── */
  def('guard', { name: '운기', hanja: '運氣', type: 'skill', cost: 1, rarity: 'basic',
    desc: (u, P) => `{호신강기} ${P.b(V(u, 5, 8))}를 얻는다.`, play: (g, t, u) => g.gainBlock(V(u, 5, 8)) });

  /* ───────── 공용 일반 ───────── */
  def('yeonhwan', { name: '연환퇴', hanja: '連環腿', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 5, 6))} 피해를 2회 준다.`, play: (g, t, u) => g.hit(t, V(u, 5, 6), 2) });
  def('cheolpo', { name: '철포삼', hanja: '鐵布衫', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 8, 11))}를 얻는다.`, play: (g, t, u) => g.gainBlock(V(u, 8, 11)) });
  def('geumna', { name: '금나수', hanja: '擒拿手', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 5, 7))} 피해. {약화} ${V(u, 1, 2)}.`, play: (g, t, u) => { g.hit(t, V(u, 5, 7)); g.applyStatus(t, 'weak', V(u, 1, 2)); } });
  def('ihyeong', { name: '이형환위', hanja: '移形換位', type: 'skill', cost: 0,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 3, 5))}. 카드 1장을 뽑는다.`, play: (g, t, u) => { g.gainBlock(V(u, 3, 5)); g.draw(1); } });
  def('gyeokgong', { name: '격공장', hanja: '隔空掌', type: 'attack', cost: 2, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 12, 16))} 피해. {내상} 2.`, play: (g, t, u) => { g.hit(t, V(u, 12, 16)); g.applyStatus(t, 'vuln', 2); } });
  def('tonap', { name: '토납법', hanja: '吐納法', type: 'skill', cost: 0, exhaust: true,
    desc: u => `{내력} +${V(u, 1, 2)}.`, play: (g, t, u) => g.gainEnergy(V(u, 1, 2)) });
  def('saja', { name: '사자후', hanja: '獅子吼', type: 'skill', cost: 2, costU: 1, exhaust: true,
    desc: () => `모든 적에게 {내상} 2, {약화} 1.`, play: g => { for (const e of g.aliveEnemies()) { g.applyStatus(e, 'vuln', 2); g.applyStatus(e, 'weak', 1); } } });
  def('unryong', { name: '운룡대팔식', hanja: '雲龍八式', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 6, 8))}. 다음 턴 카드 2장을 더 뽑는다.`, play: (g, t, u) => { g.gainBlock(V(u, 6, 8)); g.applyStatus(g.p, 'nextDraw', 2); } });
  def('bunggwon', { name: '붕권', hanja: '崩拳', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 9, 12))} 피해.`, play: (g, t, u) => g.hit(t, V(u, 9, 12)) });
  def('seonpung', { name: '선풍각', hanja: '旋風脚', type: 'attack', cost: 1,
    desc: (u, P) => `모든 적에게 ${P.d(V(u, 5, 7))} 피해.`, play: (g, t, u) => g.hitAll(V(u, 5, 7)) });

  def('josik', { name: '조식', hanja: '調息', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 5, 8))}. {축기} 1.`, play: (g, t, u) => { g.gainBlock(V(u, 5, 8)); g.applyStatus(g.p, 'nextEnergy', 1); } });

  /* ───────── 공용 희귀 ───────── */
  def('jeomhyeol', { name: '점혈수', hanja: '點穴手', type: 'skill', cost: 2, costU: 1, rarity: 'rare', target: 'enemy', exhaust: true,
    desc: () => `대상을 {점혈}한다 (다음 행동 봉쇄).`, play: (g, t) => g.applyStatus(t, 'stun', 1) });
  def('geumgang', { name: '금강불괴', hanja: '金剛不壞', type: 'power', cost: 2, costU: 1, rarity: 'rare',
    desc: () => `{심법}. 호신강기가 턴 시작 시 사라지지 않는다.`, play: g => g.applyStatus(g.p, 'barricade', 1) });
  def('yeokgeun', { name: '역근경', hanja: '易筋經', type: 'power', cost: 1, rarity: 'rare',
    desc: u => `{심법}. {공력} +${V(u, 2, 3)}.`, play: (g, t, u) => g.applyStatus(g.p, 'str', V(u, 2, 3)) });
  def('bukmyeong', { name: '북명신공', hanja: '北冥神功', type: 'attack', cost: 2, rarity: 'rare', target: 'enemy', exhaust: true,
    desc: (u, P) => `${P.d(V(u, 10, 14))} 피해. 입힌 피해만큼 체력을 회복한다.`, play: (g, t, u) => { const d = g.hit(t, V(u, 10, 14)); if (d > 0) g.heal(d); } });
  def('neungpa', { name: '능파미보', hanja: '凌波微步', type: 'power', cost: 1, rarity: 'rare',
    desc: u => `{심법}. {신법} +${V(u, 2, 3)}.`, play: (g, t, u) => g.applyStatus(g.p, 'dex', V(u, 2, 3)) });
  def('taesan', { name: '태산압정', hanja: '泰山壓頂', type: 'attack', cost: 1, costU: 0, rarity: 'rare', target: 'enemy',
    desc: (u, P) => `현재 {호신강기}만큼 피해. (${P.d(P.block())})`, play: (g, t) => g.hit(t, g.p.block) });
  def('mugeuk', { name: '무극심법', hanja: '無極心法', type: 'power', cost: 3, costU: 2, rarity: 'rare',
    desc: () => `{심법}. 턴 시작 시 {내력} +1.`, play: g => g.applyStatus(g.p, 'energyAura', 1) });

  /* ───────── 공용 전설 ───────── */
  def('yukmaek', { name: '육맥신검', hanja: '六脈神劍', type: 'attack', cost: 3, rarity: 'legend',
    desc: (u, P) => `무작위 적에게 ${P.d(V(u, 6, 8))} 피해를 6회.`, play: (g, t, u) => g.hitRandom(V(u, 6, 8), 6) });
  def('geongon', { name: '건곤대나이', hanja: '乾坤大挪移', type: 'skill', cost: 2, costU: 1, rarity: 'legend',
    desc: (u, P) => `{호신강기} ${P.b(12)}. 이번 턴 받는 공격 피해를 공격자에게 되돌린다.`, play: g => { g.gainBlock(12); g.applyStatus(g.p, 'reflect', 1); } });
  def('dokgo', { name: '독고구검', hanja: '獨孤九劍', type: 'attack', cost: 1, rarity: 'legend', target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 8, 11))} 피해. 대상이 공격하려 한다면 3회 준다. (파검식)`,
    play: (g, t, u) => { const atk = t.intent && t.intent.dmg != null; g.hit(t, V(u, 8, 11), atk ? 3 : 1); } });
  def('heupseong', { name: '흡성대법', hanja: '吸星大法', type: 'attack', cost: 2, rarity: 'legend', target: 'enemy', exhaust: true, special: true,
    desc: (u, P) => `${P.d(V(u, 15, 20))} 피해. {공력} +${V(u, 1, 2)}. 버린 더미에 {심마} 1장.`,
    play: (g, t, u) => { g.hit(t, V(u, 15, 20)); g.applyStatus(g.p, 'str', V(u, 1, 2)); g.addCardToCombat('simma', 'discard'); } });

  /* ───────── 저주 ───────── */
  def('simma', { name: '심마', hanja: '心魔', type: 'curse', cost: 0, rarity: 'curse', unplayable: true, special: true, school: 'curse',
    desc: () => `사용 불가. 턴 종료 시 손에 있으면 체력 2를 잃는다.`, onTurnEndInHand: g => g.dealDamage(null, g.p, 2, { kind: 'direct' }) });
  def('hwangak', { name: '환각', hanja: '幻覺', type: 'curse', cost: 0, rarity: 'curse', unplayable: true, ethereal: true, special: true, school: 'curse',
    desc: () => `사용 불가. 턴 종료 시 사라진다.` });
  def('husayu', { name: '내상 후유증', hanja: '後遺症', type: 'curse', cost: 0, rarity: 'curse', unplayable: true, special: true, school: 'curse',
    desc: () => `사용 불가. 손만 차지한다.` });

  /* ───────── 화산파 ───────── */
  const H = 'hwasan';
  def('hs_strike', { school: H, name: '삼재검', hanja: '三才劍', type: 'attack', cost: 1, rarity: 'basic', target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 6, 9))} 피해.`, play: (g, t, u) => g.hit(t, V(u, 6, 9)) });
  def('hs_maehwa', { school: H, name: '매화낙영', hanja: '梅花落英', type: 'attack', cost: 1, rarity: 'basic', target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 4, 5))} 피해를 2회. {매화} +1.`, play: (g, t, u) => { g.hit(t, V(u, 4, 5), 2, { fx: 'plum' }); g.addPlum(1); } });
  def('hs_bunbun', { school: H, name: '매화분분', hanja: '梅花紛紛', type: 'attack', cost: 0, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 3, 5))} 피해. {매화} +1.`, play: (g, t, u) => { g.hit(t, V(u, 3, 5), 1, { fx: 'plum' }); g.addPlum(1); } });
  def('hs_cheongpung', { school: H, name: '청풍검', hanja: '淸風劍', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 7, 10))} 피해. 카드 1장을 뽑는다.`, play: (g, t, u) => { g.hit(t, V(u, 7, 10)); g.draw(1); } });
  def('hs_manggae', { school: H, name: '매화만개', hanja: '梅花滿開', type: 'attack', cost: 1,
    desc: (u, P) => `모든 적에게 ${V(u, 4, 6)}+{매화} (${P.d(V(u, 4, 6) + P.st('plum'))}) 피해.`,
    play: (g, t, u) => g.hitAll(V(u, 4, 6) + g.st(g.p, 'plum'), 1, { fx: 'plum' }) });
  def('hs_nakhwa', { school: H, name: '낙화유수', hanja: '落花流水', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${V(u, 5, 7)}+{매화} (${P.b(V(u, 5, 7) + P.st('plum'))})를 얻는다.`,
    play: (g, t, u) => g.gainBlock(V(u, 5, 7) + g.st(g.p, 'plum')) });
  def('hs_amhyang', { school: H, name: '암향표', hanja: '暗香飄', type: 'skill', cost: 1, costU: 0,
    desc: () => `{매화} +3. 카드 1장을 뽑는다.`, play: g => { g.addPlum(3); g.draw(1); } });
  def('hs_geomgi', { school: H, name: '검기상인', hanja: '劍氣傷人', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 7, 9))} 피해. {출혈} ${V(u, 3, 4)}.`, play: (g, t, u) => { g.hit(t, V(u, 7, 9)); g.applyStatus(t, 'bleed', V(u, 3, 4)); } });
  def('hs_yukhap', { school: H, name: '육합검', hanja: '六合劍', type: 'attack', cost: 2, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 14, 18))} 피해. {매화}가 5 이상이면 5를 소모하고 피해 2배.`,
    play: (g, t, u) => { let m = 1; if (g.st(g.p, 'plum') >= 5) { g.applyStatus(g.p, 'plum', -5); m = 2; } g.hit(t, V(u, 14, 18), 1, { mult: m, fx: m > 1 ? 'plum' : null }); } });
  def('hs_janyeong', { school: H, name: '잔영보', hanja: '殘影步', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 8, 11))}. {매화} +1.`, play: (g, t, u) => { g.gainBlock(V(u, 8, 11)); g.addPlum(1); } });
  def('hs_sambae', { school: H, name: '매화삼롱', hanja: '梅花三弄', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 3, 4))} 피해를 3회.`, play: (g, t, u) => g.hit(t, V(u, 3, 4), 3, { fx: 'plum' }) });
  def('hs_24', { school: H, name: '이십사수매화검법', hanja: '二十四手', type: 'attack', cost: 2, rarity: 'rare', target: 'enemy',
    desc: (u, P) => `{매화}를 모두 소모하고, 소모한 수만큼 ${P.d(V(u, 3, 4))} 피해. (${P.st('plum')}회)`,
    play: (g, t, u) => { const n = g.st(g.p, 'plum'); if (n > 0) { g.applyStatus(g.p, 'plum', -n); g.hit(t, V(u, 3, 4), n, { fx: 'plum' }); } } });
  def('hs_jaha', { school: H, name: '자하신공', hanja: '紫霞神功', type: 'power', cost: 2, costU: 1, rarity: 'rare',
    desc: () => `{심법}. 턴 시작 시 {매화} +2.`, play: g => g.applyStatus(g.p, 'plumAura', 2) });
  def('hs_bloom', { school: H, name: '매화검진', hanja: '梅花劍陣', type: 'power', cost: 2, costU: 1, rarity: 'rare',
    desc: () => `{심법}. 턴 종료 시 무작위 적에게 {매화} 수만큼 피해.`, play: g => g.applyStatus(g.p, 'plumBloom', 1) });
  def('hs_cheonha', { school: H, name: '천하매화', hanja: '天下梅花', type: 'skill', cost: 1, costU: 0, rarity: 'legend', exhaust: true,
    desc: () => `{매화}를 두 배로 늘린다.`, play: g => g.addPlum(g.st(g.p, 'plum')) });

  /* ───────── 개방 ───────── */
  const G = 'gaebang';
  def('gb_strike', { school: G, name: '봉격', hanja: '棒擊', type: 'attack', cost: 1, rarity: 'basic', target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 6, 9))} 피해.`, play: (g, t, u) => g.hit(t, V(u, 6, 9)) });
  def('gb_hangryong', { school: G, name: '항룡유회', hanja: '亢龍有悔', type: 'attack', cost: 2, rarity: 'basic', target: 'enemy', tags: ['dragon'],
    desc: (u, P) => `${P.d(V(u, 12, 16) + 3 * P.st('dragon'))} 피해. {항룡}.`, play: (g, t, u) => g.hit(t, V(u, 12, 16) + dr(g), 1, { fx: 'dragon' }) });
  def('gb_gyeonryong', { school: G, name: '견룡재전', hanja: '見龍在田', type: 'attack', cost: 1, target: 'enemy', tags: ['dragon'],
    desc: (u, P) => `${P.d(V(u, 7, 10) + 3 * P.st('dragon'))} 피해. {항룡}.`, play: (g, t, u) => g.hit(t, V(u, 7, 10) + dr(g), 1, { fx: 'dragon' }) });
  def('gb_biryong', { school: G, name: '비룡재천', hanja: '飛龍在天', type: 'attack', cost: 2, tags: ['dragon'],
    desc: (u, P) => `모든 적에게 ${P.d(V(u, 8, 11) + 3 * P.st('dragon'))} 피해. {항룡}.`, play: (g, t, u) => g.hitAll(V(u, 8, 11) + dr(g), 1, { fx: 'dragon' }) });
  def('gb_sinryong', { school: G, name: '신룡파미', hanja: '神龍擺尾', type: 'attack', cost: 1, target: 'enemy', tags: ['dragon'],
    desc: (u, P) => `${P.d(V(u, 5, 7) + 3 * P.st('dragon'))} 피해. {호신강기} ${P.b(V(u, 5, 7))}. {항룡}.`,
    play: (g, t, u) => { g.hit(t, V(u, 5, 7) + dr(g), 1, { fx: 'dragon' }); g.gainBlock(V(u, 5, 7)); } });
  def('gb_jingyeong', { school: G, name: '진경백리', hanja: '震驚百里', type: 'attack', cost: 3, rarity: 'rare', target: 'enemy', tags: ['dragon'],
    desc: (u, P) => `${P.d(V(u, 20, 26) + 3 * P.st('dragon'))} 피해. {내상} 2. {항룡}.`,
    play: (g, t, u) => { g.hit(t, V(u, 20, 26) + dr(g), 1, { fx: 'dragon' }); g.applyStatus(t, 'vuln', 2); } });
  def('gb_ssanggyeon', { school: G, name: '봉타쌍견', hanja: '棒打雙犬', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 4, 5))} 피해를 2회. {약화} 1.`, play: (g, t, u) => { g.hit(t, V(u, 4, 5), 2); g.applyStatus(t, 'weak', 1); } });
  def('gb_banja', { school: G, name: '반자결', hanja: '絆字訣', type: 'skill', cost: 1, target: 'enemy',
    desc: u => `{약화} ${V(u, 2, 3)}, {내상} ${V(u, 1, 2)}.`, play: (g, t, u) => { g.applyStatus(t, 'weak', V(u, 2, 3)); g.applyStatus(t, 'vuln', V(u, 1, 2)); } });
  def('gb_chwi', { school: G, name: '취팔선보', hanja: '醉八仙步', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 6, 9))}. 체력이 절반 이하면 2배.`,
    play: (g, t, u) => { const b = V(u, 6, 9); g.gainBlock(g.p.hp * 2 <= g.p.maxHp ? (b + g.st(g.p, 'dex')) * 2 : b, g.p.hp * 2 <= g.p.maxHp); } });
  def('gb_dongnyang', { school: G, name: '동냥', hanja: '乞食', type: 'skill', cost: 0, exhaust: true,
    desc: u => `체력 ${V(u, 3, 5)} 회복. 은자 +6.`, play: (g, t, u) => { g.heal(V(u, 3, 5)); g.gainGold(6); } });
  def('gb_sul', { school: G, name: '취권', hanja: '醉拳', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 3, 4))} 피해를 2~4회 (취기 따라).`, play: (g, t, u) => g.hit(t, V(u, 3, 4), 2 + Math.floor(Math.random() * 3)) });
  def('gb_tagu', { school: G, name: '타구진', hanja: '打狗陣', type: 'power', cost: 1, rarity: 'rare',
    desc: u => `{심법}. {반탄} ${V(u, 3, 5)}.`, play: (g, t, u) => g.applyStatus(g.p, 'thorns', V(u, 3, 5)) });
  def('gb_yongeum', { school: G, name: '용음', hanja: '龍吟', type: 'power', cost: 2, costU: 1, rarity: 'rare',
    desc: () => `{심법}. 턴 시작 시 {용력} +1.`, play: g => g.applyStatus(g.p, 'dragonAura', 1) });
  def('gb_18', { school: G, name: '항룡십팔장', hanja: '降龍十八掌', type: 'attack', cost: 3, costU: 2, rarity: 'legend',
    desc: (u, P) => `무작위 적에게 ${P.d(2)} 피해를 18회. {용력} +1.`, play: g => { g.hitRandom(2, 18, { fx: 'dragon' }); g.applyStatus(g.p, 'dragon', 1); } });

  /* ───────── 사천당가 ───────── */
  const T = 'tang';
  def('tg_strike', { school: T, name: '비도', hanja: '飛刀', type: 'attack', cost: 1, rarity: 'basic', target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 6, 9))} 피해.`, play: (g, t, u) => g.hit(t, V(u, 6, 9), 1, { fx: 'dart' }) });
  def('tg_dokmu', { school: T, name: '독무', hanja: '毒霧', type: 'skill', cost: 1, rarity: 'basic',
    desc: (u, P) => `모든 적에게 {중독} ${P.po(V(u, 3, 4))}.`, play: (g, t, u) => { for (const e of g.aliveEnemies()) g.applyPoison(e, V(u, 3, 4)); } });
  def('tg_chilbo', { school: T, name: '칠보추혼', hanja: '七步追魂', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 3, 5))} 피해. {중독} ${P.po(V(u, 4, 6))}.`, play: (g, t, u) => { g.hit(t, V(u, 3, 5), 1, { fx: 'dart' }); g.applyPoison(t, V(u, 4, 6)); } });
  def('tg_yeonno', { school: T, name: '연노', hanja: '連弩', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 3, 4))} 피해를 3회.`, play: (g, t, u) => g.hit(t, V(u, 3, 4), 3, { fx: 'dart' }) });
  def('tg_ihwa', { school: T, name: '폭우이화침', hanja: '暴雨梨花針', type: 'attack', cost: 2, rarity: 'rare',
    desc: (u, P) => `무작위 적에게 ${P.d(V(u, 2, 3))} 피해를 6회. 적중마다 {중독} 1.`,
    play: (g, t, u) => { for (let i = 0; i < 6; i++) { const al = g.aliveEnemies(); if (!al.length) break; const e = WX.U.pick(al); g.hit(e, V(u, 2, 3), 1, { fx: 'dart' }); g.applyStatus(e, 'poison', 1); } } });
  def('tg_manchun', { school: T, name: '만천화우', hanja: '滿天花雨', type: 'attack', cost: 2, rarity: 'rare',
    desc: (u, P) => `모든 적에게 ${P.d(V(u, 3, 4))} 피해를 3회. 매 회 {중독} ${P.po(1)}.`,
    play: (g, t, u) => { for (let i = 0; i < 3; i++) { g.hitAll(V(u, 3, 4), 1, { fx: 'dart' }); for (const e of g.aliveEnemies()) g.applyPoison(e, 1); } } });
  def('tg_gongsim', { school: T, name: '독기공심', hanja: '毒氣攻心', type: 'skill', cost: 1, costU: 0, target: 'enemy',
    desc: () => `대상의 {중독} 수치만큼 즉시 피해 (중독은 그대로).`, play: (g, t) => g.dealDamage(g.p, t, g.st(t, 'poison'), { kind: 'poison' }) });
  def('tg_maeng', { school: T, name: '맹독', hanja: '猛毒', type: 'skill', cost: 2, costU: 1, rarity: 'rare', target: 'enemy', exhaust: true,
    desc: () => `대상의 {중독}을 두 배로 늘린다.`, play: (g, t) => g.applyStatus(t, 'poison', g.st(t, 'poison')) });
  def('tg_mijong', { school: T, name: '미종보', hanja: '迷蹤步', type: 'skill', cost: 1,
    desc: (u, P) => `{호신강기} ${P.b(V(u, 7, 10))}. 모든 적에게 {약화} 1.`, play: (g, t, u) => { g.gainBlock(V(u, 7, 10)); for (const e of g.aliveEnemies()) g.applyStatus(e, 'weak', 1); } });
  def('tg_dokhyang', { school: T, name: '독향', hanja: '毒香', type: 'power', cost: 2, costU: 1, rarity: 'rare',
    desc: (u, P) => `{심법}. 턴 시작 시 모든 적에게 {중독} ${P.po(2)}.`, play: g => g.applyStatus(g.p, 'poisonAura', 2) });
  def('tg_sanhon', { school: T, name: '산혼침', hanja: '散魂針', type: 'attack', cost: 0, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 2, 3))} 피해. {중독} ${P.po(V(u, 2, 3))}.`, play: (g, t, u) => { g.hit(t, V(u, 2, 3), 1, { fx: 'dart' }); g.applyPoison(t, V(u, 2, 3)); } });
  def('tg_hyeolyeong', { school: T, name: '혈영비도', hanja: '血影飛刀', type: 'attack', cost: 1, target: 'enemy',
    desc: (u, P) => `${P.d(V(u, 8, 11))} 피해. {출혈} ${V(u, 2, 3)}.`, play: (g, t, u) => { g.hit(t, V(u, 8, 11), 1, { fx: 'dart' }); g.applyStatus(t, 'bleed', V(u, 2, 3)); } });
  def('tg_hoeseon', { school: T, name: '회선표', hanja: '回旋鏢', type: 'attack', cost: 1,
    desc: (u, P) => `무작위 적에게 ${P.d(V(u, 6, 8))} 피해를 2회.`, play: (g, t, u) => g.hitRandom(V(u, 6, 8), 2, { fx: 'dart' }) });
  def('tg_cheonra', { school: T, name: '천라지망', hanja: '天羅地網', type: 'skill', cost: 2, rarity: 'legend', exhaust: true,
    desc: (u, P) => `모든 적에게 {중독} ${P.po(V(u, 8, 12))}, {약화} 2.`, play: (g, t, u) => { for (const e of g.aliveEnemies()) { g.applyPoison(e, V(u, 8, 12)); g.applyStatus(e, 'weak', 2); } } });
})(globalThis.WX = globalThis.WX || {});
