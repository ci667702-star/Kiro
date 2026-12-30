(function (WX) {
  'use strict';
  let uidN = 0;
  const U = WX.U = {
    uid: (p = 'c') => p + (++uidN).toString(36) + Math.random().toString(36).slice(2, 6),
    rand: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    sample: (arr, n) => U.shuffle(arr.slice()).slice(0, n),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    chance: p => Math.random() < p,
    pickW(items, wf = it => it.w) {
      let t = 0; for (const it of items) t += wf(it);
      let r = Math.random() * t;
      for (const it of items) { r -= wf(it); if (r <= 0) return it; }
      return items[items.length - 1];
    },
    num: (v, cls = '') => `<i class="n ${cls}">${v}</i>`,
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  };

  // 상태이상 / 버프
  WX.STATUS = {
    str: { name: '공력', icon: '力', buff: true, desc: n => `공격 피해가 ${n} ${n >= 0 ? '증가' : '감소'}한다.`, kw: '공격 초식의 피해가 수치만큼 증가한다.' },
    dex: { name: '신법', icon: '步', buff: true, desc: n => `호신강기 획득량이 ${n} 증가한다.`, kw: '카드로 얻는 호신강기가 수치만큼 증가한다.' },
    weak: { name: '약화', icon: '弱', debuff: true, desc: n => `${n}턴 동안 공격 피해가 25% 감소한다.`, kw: '기혈이 흐트러져 공격 피해가 25% 감소한다. 턴마다 1씩 줄어든다.' },
    vuln: { name: '내상', icon: '傷', debuff: true, desc: n => `${n}턴 동안 받는 공격 피해가 50% 증가한다.`, kw: '내부가 상해 받는 공격 피해가 50% 증가한다. 턴마다 1씩 줄어든다.' },
    poison: { name: '중독', icon: '毒', debuff: true, desc: n => `턴 시작 시 ${n} 피해를 입고 1 감소한다.`, kw: '턴 시작 시 수치만큼 피해(호신강기 무시)를 입고, 수치가 1 줄어든다.' },
    bleed: { name: '출혈', icon: '血', debuff: true, desc: n => `턴 종료 시 ${n} 피해를 입고 1 감소한다.`, kw: '턴 종료 시 수치만큼 피해(호신강기 무시)를 입고, 수치가 1 줄어든다.' },
    stun: { name: '점혈', icon: '穴', debuff: true, desc: () => '혈도가 막혀 다음 행동을 하지 못한다.', kw: '혈도를 짚어 적의 다음 행동을 봉쇄한다. 우두머리에게는 통하지 않는다.' },
    plum: { name: '매화', icon: '梅', buff: true, desc: n => `매화 ${n}송이. 화산의 초식이 매화를 사용한다.`, kw: '화산의 검기가 피워낸 꽃. 일부 초식이 매화를 사용하거나 소모한다.' },
    dragon: { name: '용력', icon: '龍', buff: true, desc: n => `항룡 초식의 피해가 ${n * 3} 증가한다.`, kw: '항룡 초식의 피해가 용력 1당 3 증가한다.' },
    barricade: { name: '금강불괴', icon: '剛', buff: true, flag: true, desc: () => '호신강기가 턴 시작 시 사라지지 않는다.' },
    thorns: { name: '반탄', icon: '反', buff: true, desc: n => `공격받을 때 공격자에게 ${n} 피해를 되돌린다.`, kw: '공격받을 때마다 공격자에게 수치만큼 피해를 되돌린다.' },
    plumBloom: { name: '매화검진', icon: '陣', buff: true, desc: n => `턴 종료 시 무작위 적에게 매화 수만큼 피해 (${n}회).` },
    plumAura: { name: '자하신공', icon: '紫', buff: true, desc: n => `턴 시작 시 매화 +${n}.` },
    dragonAura: { name: '용음', icon: '吟', buff: true, desc: n => `턴 시작 시 용력 +${n}.` },
    poisonAura: { name: '독향', icon: '香', buff: true, desc: n => `턴 시작 시 모든 적에게 중독 ${n}.` },
    energyAura: { name: '무극심법', icon: '極', buff: true, desc: n => `턴 시작 시 내력 +${n}.` },
    reflect: { name: '건곤대나이', icon: '乾', buff: true, flag: true, desc: () => '이번 턴 받는 공격 피해를 공격자에게 그대로 되돌린다.' },
    ritual: { name: '마기', icon: '魔', buff: true, desc: n => `턴 종료 시 공력 +${n}.` },
    undying: { name: '불사', icon: '不', buff: true, flag: true, desc: () => '처음 쓰러질 때 체력 40%로 되살아난다.' },
    nextDraw: { name: '운룡', icon: '雲', buff: true, desc: n => `다음 턴 카드 ${n}장을 더 뽑는다.` },
    nextEnergy: { name: '축기', icon: '蓄', buff: true, desc: n => `다음 턴 내력 +${n}.` }
  };

  WX.KEYWORDS = {
    '호신강기': '받는 피해를 먼저 막아준다. 내 턴이 시작되면 사라진다.',
    '소멸': '사용하면 이번 전투에서 제외된다.',
    '심법': '한 번 펼치면 전투가 끝날 때까지 효과가 지속된다.',
    '항룡': '항룡십팔장의 초식. 사용할 때마다 용력 +1. 용력 1당 피해 +3.',
    '심마': '마음속 마귀. 사용할 수 없고, 턴 종료 시 손에 있으면 체력 2를 잃는다.',
    '내력': '초식을 펼치는 데 필요한 힘. 매 턴 다시 차오른다.'
  };
  for (const k in WX.STATUS) { const s = WX.STATUS[k]; if (!WX.KEYWORDS[s.name]) WX.KEYWORDS[s.name] = s.kw || s.desc(1); }

  // 무공 경지
  WX.REALMS = [
    { name: '삼류', hanja: '三流', need: 0, hp: 0, bonus: '강호에 갓 발을 들인 풋내기.' },
    { name: '이류', hanja: '二流', need: 30, hp: 5, bonus: '최대 체력 +5' },
    { name: '일류', hanja: '一流', need: 75, hp: 6, bonus: '최대 체력 +6' },
    { name: '절정', hanja: '絶頂', need: 140, hp: 6, bonus: '최대 체력 +6 · 매 턴 카드 +1장' },
    { name: '초절정', hanja: '超絶頂', need: 220, hp: 7, bonus: '최대 체력 +7 · 전투 시작 시 공력 +1' },
    { name: '화경', hanja: '化境', need: 320, hp: 8, bonus: '최대 체력 +8 · 매 턴 내력 +1' },
    { name: '현경', hanja: '玄境', need: 440, hp: 10, bonus: '최대 체력 +10 · 전투 시작 시 신법 +2' },
    { name: '생사경', hanja: '生死境', need: 600, hp: 12, bonus: '최대 체력 +12 · 전투 시작 시 호신강기 20' }
  ];

  // 천외천(天外天): 천마를 꺾을 때마다 한 단계씩 열리는 난이도. 효과는 누적된다.
  WX.ASC = [
    { hanja: '江湖', name: '강호', desc: '본래의 강호.' },
    { hanja: '一天', name: '천외천 1단', desc: '모든 적의 체력 +10%' },
    { hanja: '二天', name: '천외천 2단', desc: '모든 적이 공력 1을 지니고 나타난다' },
    { hanja: '三天', name: '천외천 3단', desc: '고수와 우두머리의 체력 +15%' },
    { hanja: '四天', name: '천외천 4단', desc: '심마 1장을 품고 여정을 시작한다' },
    { hanja: '五天', name: '천외천 5단', desc: '장을 넘을 때 잃은 체력의 절반만 회복한다' }
  ];

  WX.NODE = {
    battle: { h: '戰', name: '전투', desc: '강호의 무뢰배와 맞선다.' },
    elite: { h: '强', name: '고수', desc: '강력한 고수. 보물을 지니고 있다.' },
    event: { h: '緣', name: '기연', desc: '무슨 일이 벌어질지 모른다.' },
    shop: { h: '店', name: '객잔', desc: '초식과 보물, 영약을 사고판다.' },
    rest: { h: '修', name: '수련', desc: '운기조식으로 회복하거나 초식을 연마한다.' },
    treasure: { h: '寶', name: '보물', desc: '숨겨진 보물이 있다.' },
    boss: { h: '魔', name: '우두머리', desc: '이 장의 마지막 적.' }
  };
})(globalThis.WX = globalThis.WX || {});
