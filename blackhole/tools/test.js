const P = require('../physics.js');
let bad = 0;
const near = (name, got, want, tol) => {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', name, 'got', got, 'want', want);
};
// 잡히는 빛과 빠져나가는 빛의 경계를 이분법으로 찾아 이론값과 비교
let lo = 2, hi = 4;
for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; P.shoot(m).captured ? lo = m : hi = m; }
near('그림자 경계 b', hi, P.B_CRIT, 2e-3);
for (const b of [50, 100, 300]) {
  const want = 2 / b + 15 * Math.PI / 16 / (b * b);
  near('약한 휘어짐 b=' + b, P.shoot(b).angle, want, want * 0.01);
}
// 화면을 그리는 셰이더의 큰 보폭으로도 같은 결과가 나오는지
lo = 2; hi = 4;
for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; P.march(m).captured ? lo = m : hi = m; }
near('셰이더 보폭: 그림자 경계', hi, P.B_CRIT, P.B_CRIT * 0.01);
for (const b of [3, 4, 6, 10]) near('셰이더 보폭: 휘어짐 b=' + b, P.march(b).angle, P.shoot(b, 30).angle, 0.03);
near('ISCO 원반 속도는 빛의 절반', P.orbitSpeed(3), 0.5, 1e-12);
near('광자구에서 원궤도 속도는 빛의 속도', P.orbitSpeed(1.5), 1, 1e-12);
near('r=4/3에서 시계는 절반 속도', P.clock(4 / 3), 0.5, 1e-12);
console.log(bad ? bad + '개 실패' : '전부 통과');
process.exit(bad ? 1 : 0);
