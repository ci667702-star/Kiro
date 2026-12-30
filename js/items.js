(function (WX) {
  'use strict';

  /* ───────── 보물 ───────── */
  WX.RELICS = {
    cheonggang: { name: '청강검', hanja: '靑剛', rarity: 'common', desc: '전투 시작 시 {공력} +1.', onCombatStart: g => g.applyStatus(g.p, 'str', 1) },
    yeomju: { name: '소림 염주', hanja: '念珠', rarity: 'common', desc: '전투 시작 시 {호신강기} 10.', onCombatStart: g => g.gainBlock(10, true) },
    hasuo: { name: '천년하수오', hanja: '首烏', rarity: 'common', desc: '얻을 때 최대 체력 +12.', onPickup: g => g.gainMaxHp(12) },
    horibyeong: { name: '취선 호리병', hanja: '葫蘆', rarity: 'common', desc: '전투 승리 시 체력 6 회복.', onCombatWin: g => g.heal(6) },
    cheonjam: { name: '천잠보의', hanja: '天蠶', rarity: 'common', desc: '턴 시작 시 {호신강기} 3.', onTurnStart: g => g.gainBlock(3, true) },
    biyeon: { name: '비연화', hanja: '飛燕', rarity: 'common', desc: '전투 첫 턴에 카드 2장을 더 뽑는다.' },
    geumjam: { name: '금잠고', hanja: '金蠶', rarity: 'common', desc: '{중독}을 부여할 때 1 더 부여한다.' },
    gwimun: { name: '귀문부', hanja: '鬼門', rarity: 'common', desc: '전투 시작 시 체력이 절반 이하면 {공력} +3.', onCombatStart: g => { if (g.p.hp * 2 <= g.p.maxHp) g.applyStatus(g.p, 'str', 3); } },
    boknang: { name: '복주머니', hanja: '福囊', rarity: 'common', desc: '전투 승리 시 은자 +15.', onCombatWin: g => g.gainGold(15) },
    hanbing: { name: '한빙옥패', hanja: '寒氷', rarity: 'common', desc: '전투 시작 시 모든 적에게 {약화} 1.', onCombatStart: g => { for (const e of g.aliveEnemies()) g.applyStatus(e, 'weak', 1); } },
    mukryong: { name: '묵룡환', hanja: '墨龍', rarity: 'rare', desc: '매 전투 첫 공격 초식의 피해가 2배.' },
    chilbo: { name: '칠보단도', hanja: '七寶', rarity: 'rare', desc: '공격 초식 3회마다 무작위 적에게 8 피해.',
      onCardPlay: (g, d) => { if (d.type !== 'attack') return; const c = g.run.counters; c.chilbo = (c.chilbo || 0) + 1; if (c.chilbo >= 3) { c.chilbo = 0; const al = g.aliveEnemies(); if (al.length) { g.emit('relic', { id: 'chilbo' }); g.dealDamage(g.p, WX.U.pick(al), 8, { kind: 'relic' }); } } } },
    okjeok: { name: '백옥적', hanja: '玉笛', rarity: 'rare', desc: '3턴마다 턴 시작 시 {내력} +1.', onTurnStart: g => { if (g.cb.turn % 3 === 0) { g.gainEnergy(1); g.emit('relic', { id: 'okjeok' }); } } },
    yaknang: { name: '약왕 보따리', hanja: '藥囊', rarity: 'rare', desc: '영약을 2개 더 지닐 수 있다.', onPickup: g => { g.run.potions.push(null, null); } },
    sinhwa: { name: '신화경', hanja: '神火', rarity: 'rare', desc: '전투 시작 시 {신법} +1, {공력} +1.', onCombatStart: g => { g.applyStatus(g.p, 'dex', 1); g.applyStatus(g.p, 'str', 1); } },
    // 우두머리 보물
    taecheong: { name: '태청단', hanja: '太淸', rarity: 'boss', desc: '매 턴 {내력} +1.', energy: 1 },
    taegeuk: { name: '태극도', hanja: '太極', rarity: 'boss', desc: '매 턴 카드를 1장 더 뽑는다.', draw: 1 },
    hyeolok: { name: '혈옥', hanja: '血玉', rarity: 'boss', desc: '매 턴 {내력} +1, 전투 시작 시 {공력} +1. 단, 전투 시작 시 덱에 {심마} 2장이 섞인다.', energy: 1,
      onCombatStart: g => { g.applyStatus(g.p, 'str', 1); g.addCardToCombat('simma', 'draw'); g.addCardToCombat('simma', 'draw'); } },
    hancheol: { name: '만년한철 갑주', hanja: '寒鐵', rarity: 'boss', desc: '얻을 때 최대 체력 +25. 전투 시작 시 {호신강기} 8.', onPickup: g => g.gainMaxHp(25), onCombatStart: g => g.gainBlock(8, true) },
    yeouiju: { name: '여의주', hanja: '如意', rarity: 'boss', desc: '매 턴 {내력} +1. 단, 수련에서 운기조식으로 체력을 회복할 수 없다.', energy: 1 }
  };

  /* ───────── 영약 ───────── */
  WX.POTIONS = {
    geumchang: { name: '금창약', hanja: '金瘡', w: 3, outside: true, desc: '체력 15 회복.', use: g => g.heal(15) },
    sohwan: { name: '소환단', hanja: '小還', w: 2, outside: true, desc: '최대 체력의 30% 회복.', use: g => g.heal(Math.floor(g.maxHpNow() * 0.3)) },
    daeryeok: { name: '대력환', hanja: '大力', w: 3, desc: '{공력} +2.', use: g => g.applyStatus(g.p, 'str', 2) },
    byeokryeok: { name: '벽력탄', hanja: '霹靂', w: 3, desc: '모든 적에게 12 피해.', use: g => { for (const e of g.aliveEnemies()) g.dealDamage(g.p, e, 12, { kind: 'potion' }); } },
    dokdan: { name: '독단', hanja: '毒丹', w: 2, desc: '모든 적에게 {중독} 6.', use: g => { for (const e of g.aliveEnemies()) g.applyPoison(e, 6); } },
    cheongsim: { name: '청심환', hanja: '淸心', w: 2, desc: '카드 3장을 뽑고 {내력} +1.', use: g => { g.draw(3); g.gainEnergy(1); } },
    hosin: { name: '호신부', hanja: '護身', w: 3, desc: '{호신강기} 15.', use: g => g.gainBlock(15, true) },
    daehwan: { name: '대환단', hanja: '大還', w: 1, outside: true, desc: '최대 체력 +5, 체력을 모두 회복.', use: g => { g.gainMaxHp(5); g.heal(999); } }
  };

  /* ───────── 영웅 ───────── */
  const rep = (id, n) => Array(n).fill(id);
  WX.HEROES = {
    hwasan: {
      id: 'hwasan', school: 'hwasan', name: '청운', title: '화산파 매화검수', hanja: '梅', hp: 75, color: '#c8506a',
      schoolName: '화산파(華山派)', style: '연계 · 축적 · 폭발',
      deck: [...rep('hs_strike', 4), ...rep('guard', 4), 'hs_maehwa', 'hs_manggae'],
      passive: { name: '암향부동(暗香浮動)', desc: '공격 초식을 펼칠 때마다 {매화} +1.' },
      lore: '매화 지는 화산의 막내 제자. 마교의 습격으로 사부를 잃던 밤, 피어나지 못한 매화 한 송이를 가슴에 품고 하산했다.',
      intro: '화산의 매화는 겨울을 견뎌야 핀다. 사부의 유언이 귓가에 맴돈다.\n"검으로 꽃을 피워라, 운아. 원한이 아니라 협(俠)으로."\n청운은 검을 등에 매고 산문을 나섰다.',
      ending: '천마가 쓰러진 자리에 붉은 매화가 흩날렸다. 청운은 피 묻은 검을 닦고 화산으로 돌아갔다.\n그해 겨울, 화산의 매화는 백 년 만에 가장 붉게 피었다고 한다.\n강호는 그를 이렇게 불렀다. — 매화검존(梅花劍尊).'
    },
    gaebang: {
      id: 'gaebang', school: 'gaebang', name: '왕삼', title: '개방 장로', hanja: '丐', hp: 84, color: '#9a7440',
      schoolName: '개방(丐幫)', style: '강인 · 누적 · 일격',
      deck: [...rep('gb_strike', 5), ...rep('guard', 4), 'gb_hangryong'],
      passive: { name: '걸개의 근성', desc: '체력이 절반 이하일 때 {공력} +2.' },
      lore: '천하 거지들의 장로. 술과 닭다리를 사랑하지만, 그의 항룡십팔장 앞에선 누구도 웃지 못한다.',
      intro: '"허허, 천마가 깨어난다고? 거지가 무서울 게 뭐 있나. 잃을 것도 없는데."\n왕삼은 술 한 모금을 들이켜고 타구봉을 어깨에 걸쳤다.\n천하의 거지들이 그의 뒤를 따랐다.',
      ending: '천마의 마지막 숨이 끊어지자, 왕삼은 털썩 주저앉아 호리병을 땄다.\n"에잉, 술맛 한번 좋구나."\n그날 이후 강호에는 이런 말이 돌았다. — 하늘 아래 가장 무서운 것은 배부른 거지다.'
    },
    tang: {
      id: 'tang', school: 'tang', name: '당소혜', title: '사천당가 독수', hanja: '毒', hp: 66, color: '#4f7f58',
      schoolName: '사천당가(四川唐家)', style: '중독 · 지속 · 광역',
      deck: [...rep('tg_strike', 5), ...rep('guard', 4), 'tg_dokmu'],
      passive: { name: '만독불침(萬毒不侵)', desc: '{중독}에 면역. 적에게 중독을 부여할 때 1 더 부여한다.' },
      lore: '사천당가의 천재 암기술사. 가문의 금지된 독경을 훔쳐 마교로 달아난 오라비를 쫓고 있다.',
      intro: '당가의 독은 피를 가리지 않는다. 그것이 설령 오라비의 피라 해도.\n소혜는 소매 속 비도의 개수를 세었다. 일흔둘.\n"모자라면, 독으로 채우면 되지."',
      ending: '천마신교의 잔해 속에서 소혜는 오라비가 남긴 독경을 불태웠다.\n연기는 하늘로 올라 비가 되어 내렸고, 그 비를 맞은 십만대산에 처음으로 꽃이 피었다.\n당가의 족보에는 그녀의 이름 옆에 단 두 글자가 적혔다. — 독후(毒后).'
    }
  };
})(globalThis.WX = globalThis.WX || {});
