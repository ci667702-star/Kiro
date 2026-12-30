(function (WX) {
  'use strict';
  const U = WX.U;
  const legendFor = g => U.pick(Object.values(WX.CARDS).filter(d => d.rarity === 'legend' && !d.special && (d.school === 'neutral' || d.school === g.hero.school))).id;
  const rareFor = g => U.pick(Object.values(WX.CARDS).filter(d => d.rarity === 'rare' && !d.special && (d.school === 'neutral' || d.school === g.hero.school))).id;
  const cname = id => WX.CARDS[id].name;

  WX.EVENTS = [
    { id: 'cave', title: '절벽 아래의 동굴', hanja: '洞', acts: [1, 2, 3],
      text: '발을 헛디뎌 절벽 아래로 떨어졌으나, 기이하게도 덩굴에 걸려 목숨을 건졌다.\n덩굴 너머 동굴 안, 가부좌를 튼 채 백골이 된 고수 한 분과 낡은 비급 한 권이 놓여 있다.',
      choices: [
        { label: '비급을 펼친다', sub: '체력 -10 · 전설 초식 획득', go: g => { g.loseHp(10); const id = legendFor(g); g.addCardToDeck(id); return { text: `비급의 글자가 눈에 박히듯 새겨진다. 피를 토하며 깨달음을 얻었다.\n\n[전설 초식 「${cname(id)}」 획득]` }; } },
        { label: '백골에 삼배를 올린다', sub: '최대 체력 +5 · 대환단 획득', go: g => { g.gainMaxHp(5); const ok = g.addPotion('daehwan'); return { text: `세 번째 절을 올리자 백골이 바스러지며 작은 옥함이 드러났다.\n"후인이여, 예(禮)를 아는구나."\n\n[최대 체력 +5${ok ? ' · 대환단 획득' : ' · 영약 주머니가 가득 찼다'}]` }; } },
        { label: '조용히 떠난다', sub: '아무 일도 없다', go: () => ({ text: '선인의 안식을 방해하지 않기로 했다. 동굴을 나서자 바람이 시원하다.' }) }
      ] },
    { id: 'drunkard', title: '주막의 취선', hanja: '酒', acts: [1, 2, 3],
      text: '허름한 주막 구석, 낡은 호리병을 든 노인이 술 내기를 청한다.\n"이기면 이 늙은이의 비기를 알려주지. 지면… 술값은 자네가 내게."',
      choices: [
        { label: '술 대결에 응한다', sub: '50%: 강화된 희귀 초식 / 50%: 은자 -30, 체력 -5', go: g => {
          if (U.chance(0.5)) { const id = rareFor(g); g.addCardToDeck(id, true); return { text: `열두 병째, 노인이 먼저 탁자에 엎어졌다.\n"끄윽… 내가 졌네. 약속은 지키지."\n\n[강화된 「${cname(id)}」 획득]` }; }
          g.loseGold(30); g.loseHp(5); return { text: '세 병째부터 기억이 없다. 눈을 뜨니 주머니가 가볍고 머리가 깨질 듯하다.\n\n[은자 -30 · 체력 -5]' }; } },
        { label: '술값만 대신 내준다', sub: '은자 -20 · 깨달음 +25', cond: g => g.run.gold >= 20, go: g => { g.loseGold(20); g.gainInsight(25); return { text: '노인은 껄껄 웃으며 한마디 던진다.\n"검은 손이 아니라 마음으로 쥐는 것이야."\n\n[깨달음 +25]' }; } },
        { label: '자리를 피한다', sub: '', go: () => ({ text: '취객과 엮여 좋을 일은 없다.' }) }
      ] },
    { id: 'girl', title: '쫓기는 소녀', hanja: '俠', acts: [1, 2, 3],
      text: '다급한 발소리. 흰 옷의 소녀가 피투성이가 되어 달려온다. 뒤로는 흉악한 무리가 뒤쫓고 있다.\n"살려주세요, 대협!"',
      choices: [
        { label: '검을 뽑는다', sub: '고수와 전투 · 승리 시 보물', go: () => ({ text: '"협객이 길을 막는구나. 같이 죽여라!"', combat: { type: 'elite' } }) },
        { label: '은자로 무리를 매수한다', sub: '은자 -60 · 보물 획득', cond: g => g.run.gold >= 60, go: g => { g.loseGold(60); const r = g.randomRelic(); if (r) g.addRelic(r); return { text: `무리는 은자를 세더니 침을 뱉고 사라졌다. 소녀는 품에서 무언가를 꺼내 건넨다.\n"가문의 보물이에요. 은혜는 잊지 않겠어요."\n\n[${r ? WX.RELICS[r].name + ' 획득' : '은자 획득'}]` }; } },
        { label: '못 본 척한다', sub: '심마 1장 추가', go: g => { g.addCardToDeck('simma'); return { text: '등 뒤로 비명이 들렸다. 그 소리가 오래도록 귓가를 떠나지 않는다.\n\n[저주 「심마」 추가]' }; } }
      ] },
    { id: 'ginseng', title: '만년설삼', hanja: '蔘', acts: [1, 2, 3],
      text: '깊은 설산의 바위틈, 사람 형상을 한 설삼이 은은한 빛을 뿜고 있다. 천 년, 아니 만 년은 묵었으리라.',
      choices: [
        { label: '그 자리에서 먹는다', sub: '최대 체력 +10 · 체력 10 회복', go: g => { g.gainMaxHp(10); g.heal(10); return { text: '뜨거운 기운이 단전에서 사지백해로 퍼져나간다.\n\n[최대 체력 +10]' }; } },
        { label: '내공 수련에 쓴다', sub: '깨달음 +40', go: g => { g.gainInsight(40); return { text: '설삼의 정기를 단전에 갈무리하자, 막혀 있던 혈도 하나가 뻥 뚫렸다.\n\n[깨달음 +40]' }; } },
        { label: '캐서 내다 판다', sub: '은자 +100', go: g => { g.gainGold(100); return { text: '약방 주인의 눈이 휘둥그레졌다.\n\n[은자 +100]' }; } }
      ] },
    { id: 'qi', title: '주화입마', hanja: '魔', acts: [1, 2, 3],
      text: '운기조식 중 기혈이 역류한다! 단전이 끓어오르고 눈앞에 환영이 어른거린다.',
      choices: [
        { label: '억지로 기를 다스린다', sub: '체력 -8 · 초식 1장 제거', go: g => { g.loseHp(8); return { text: '피를 한 움큼 토해냈지만, 엉킨 기혈과 함께 쓸모없는 습관 하나가 떨어져 나갔다.', select: 'remove' }; } },
        { label: '흐름에 몸을 맡긴다', sub: '무작위 초식 2장 강화 · 심마 1장', go: g => { const n = g.upgradeRandom(2); g.addCardToDeck('simma'); return { text: `광기와 깨달음은 종이 한 장 차이. 초식이 한층 날카로워졌지만, 마음 한편에 그림자가 드리웠다.\n\n[초식 ${n}장 강화 · 저주 「심마」 추가]` }; } },
        { label: '즉시 수련을 멈춘다', sub: '체력 -3', go: g => { g.loseHp(3); return { text: '간신히 기를 가라앉혔다. 위험했다.' }; } }
      ] },
    { id: 'merchant', title: '수상한 행상', hanja: '商', acts: [1, 2, 3],
      text: '얼굴을 가린 행상이 보따리를 펼친다.\n"귀한 물건이 있소. 값은… 피로 치르시오."',
      choices: [
        { label: '피로 값을 치른다', sub: '체력 -13 · 보물 획득', go: g => { g.loseHp(13); const r = g.randomRelic(); if (r) g.addRelic(r); return { text: `행상이 손목을 긋자 피가 그릇에 고였다. 그는 만족스럽게 웃으며 물건을 건넨다.\n\n[${r ? WX.RELICS[r].name + ' 획득' : '…빈 상자였다'}]` }; } },
        { label: '은자로 산다', sub: '은자 -90 · 보물 획득', cond: g => g.run.gold >= 90, go: g => { g.loseGold(90); const r = g.randomRelic(); if (r) g.addRelic(r); return { text: `"쳇, 재미없는 손님이군."\n\n[${r ? WX.RELICS[r].name + ' 획득' : '없음'}]` }; } },
        { label: '거절한다', sub: '', go: () => ({ text: '행상은 어깨를 으쓱하고 안개 속으로 사라졌다.' }) }
      ] },
    { id: 'waterfall', title: '천 길 폭포', hanja: '瀑', acts: [1, 2, 3],
      text: '천 길 폭포가 쏟아지는 바위 위. 이곳이라면 초식의 깨달음을 얻을 수 있을 것 같다.',
      choices: [
        { label: '폭포 아래 선다', sub: '체력 -6 · 초식 1장 강화 · 깨달음 +10', go: g => { g.loseHp(6); g.gainInsight(10); return { text: '물줄기가 천근 바위처럼 어깨를 짓누른다. 그 속에서 검로(劍路)가 보였다.', select: 'upgrade' }; } },
        { label: '바위 위에서 명상한다', sub: '깨달음 +25', go: g => { g.gainInsight(25); return { text: '물소리가 사라지고, 마음만 남았다.\n\n[깨달음 +25]' }; } }
      ] },
    { id: 'demonart', title: '사파의 유혹', hanja: '邪', acts: [2, 3],
      text: '검은 장포의 사내가 비급을 내민다.\n"정파의 위선에 지치지 않았나? 이 흡성대법이라면 천하가 그대 발아래일세."',
      choices: [
        { label: '받아들인다', sub: '전설 「흡성대법」 · 심마 1장', go: g => { g.addCardToDeck('heupseong'); g.addCardToDeck('simma'); return { text: '비급을 펼치는 순간, 남의 내력을 빨아들이는 감각이 온몸을 지배했다. 달콤하고… 끔찍했다.\n\n[「흡성대법」 · 저주 「심마」 추가]' }; } },
        { label: '거절하고 검을 겨눈다', sub: '전투', go: () => ({ text: '"어리석은 놈. 그렇다면 네 내력부터 빨아먹어 주마!"', combat: { type: 'normal' } }) },
        { label: '무시하고 지나간다', sub: '', go: () => ({ text: '사내의 비웃음이 등 뒤에서 오래 울렸다.' }) }
      ] },
    { id: 'stele', title: '검성의 비석', hanja: '碑', acts: [1, 2, 3],
      text: '이끼 낀 비석에 깊은 검흔(劍痕)이 새겨져 있다. 수백 년 전 어느 검성(劍聖)이 남긴 흔적이다.',
      choices: [
        { label: '검흔을 따라 그린다', sub: '깨달음 +20 · 무작위 공격 초식 1장 강화', go: g => { g.gainInsight(20); const n = g.upgradeRandom(1, 'attack'); return { text: `손끝이 검흔을 따라가자, 수백 년 전의 검기가 되살아나는 듯했다.\n\n[깨달음 +20${n ? ' · 초식 강화' : ''}]` }; } },
        { label: '탁본을 떠서 판다', sub: '은자 +45', go: g => { g.gainGold(45); return { text: '서책상이 좋은 값을 쳐 주었다.\n\n[은자 +45]' }; } }
      ] },
    { id: 'monk', title: '소림 탁발승', hanja: '佛', acts: [1, 2, 3],
      text: '자비로운 미소를 띤 노승이 목탁을 두드리며 시주를 청한다.\n"아미타불. 시주께서는 번뇌가 많아 보이시는구려."',
      choices: [
        { label: '시주한다', sub: '은자 -35 · 초식 1장 제거', cond: g => g.run.gold >= 35, go: g => { g.loseGold(35); return { text: '"번뇌 하나를 내려놓으시오."', select: 'remove' }; } },
        { label: '가르침을 청한다', sub: '체력 20 회복', go: g => { g.heal(20); return { text: '노승의 경문이 마음을 씻어 내린다.\n\n[체력 +20]' }; } },
        { label: '합장하고 지나간다', sub: '', go: () => ({ text: '"아미타불."' }) }
      ] },
    { id: 'tournament', title: '비무대회', hanja: '武', acts: [2, 3],
      text: '마을 광장에 비무대가 섰다. 현판에는 커다란 글씨로 적혀 있다.\n「우승 상금 은자 백오십 냥」',
      choices: [
        { label: '참가한다', sub: '고수와 전투 · 승리 시 은자 +120 추가', go: () => ({ text: '"다음 도전자! 앞으로!"', combat: { type: 'elite', bonusGold: 120 } }) },
        { label: '구경한다', sub: '깨달음 +15', go: g => { g.gainInsight(15); return { text: '고수들의 초식을 지켜보는 것만으로도 공부가 된다.\n\n[깨달음 +15]' }; } }
      ] },
    { id: 'beggars', title: '개방 분타', hanja: '丐', acts: [1, 2, 3],
      text: '누더기 차림의 거지들이 길을 막는다.\n"개방의 형제들이오. 한 푼 보태주시면 좋은 것을 드리리다."',
      choices: [
        { label: '은자 25를 준다', sub: '무작위 영약 · 깨달음 +10', cond: g => g.run.gold >= 25, go: g => { g.loseGold(25); const p = g.randomPotion(); const ok = g.addPotion(p); g.gainInsight(10); return { text: `"의리가 있으시구려!" 거지들이 낡은 약병과 함께 마교의 동향을 귀띔해 준다.\n\n[${ok ? WX.POTIONS[p].name + ' 획득 · ' : ''}깨달음 +10]` }; } },
        { label: '함께 술판을 벌인다', sub: '체력 12 회복', go: g => { g.heal(12); return { text: '거지들과 어울려 개다리춤을 추다 보니 시름이 잊혔다.\n\n[체력 +12]' }; } }
      ] }
  ];
})(globalThis.WX = globalThis.WX || {});
