// 슈바르츠실트(회전하지 않는) 블랙홀. 길이 단위는 사건의 지평선 반지름 rs = 1, 빛의 속도 c = 1.
// 셰이더(shader.js)도 같은 식을 쓴다. 여기 있는 CPU 버전은 검사와 화면 수치 표시에 쓴다.
(function (root) {
  const ISCO = 3;                       // 안정된 원궤도의 한계
  const PHOTON = 1.5;                   // 빛이 원을 그리며 도는 거리
  const B_CRIT = 1.5 * Math.sqrt(3);    // 이보다 가깝게 겨눈 빛은 빨려 든다

  // 빛의 경로: x'' = -1.5 h^2 x / r^5 (h = |x × v|, 경로를 따라 일정)
  function deriv(s, h2) {
    const r2 = s[0] * s[0] + s[1] * s[1];
    const k = -1.5 * h2 / (r2 * r2 * Math.sqrt(r2));
    return [s[2], s[3], k * s[0], k * s[1]];
  }
  function rk4(s, h2, dt) {
    const add = (a, b, t) => a.map((v, i) => v + b[i] * t);
    const a = deriv(s, h2), b = deriv(add(s, a, dt / 2), h2);
    const c = deriv(add(s, b, dt / 2), h2), d = deriv(add(s, c, dt), h2);
    return s.map((v, i) => v + dt / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
  }
  // 아주 멀리서 충돌 거리 b로 쏜 빛. 잡히면 { captured: true }, 아니면 휜 각도(라디안)
  function shoot(b, far = 4000, step = 0.02) {
    let s = [-far, b, 1, 0];
    const h2 = b * b;
    for (let i = 0; i < 200000; i++) {
      const r = Math.hypot(s[0], s[1]);
      if (r < 1) return { captured: true };
      if (r > far * 1.01 && s[0] * s[2] + s[1] * s[3] > 0) break;
      s = rk4(s, h2, step * r);
    }
    return { captured: false, angle: Math.abs(Math.atan2(s[3], s[2])), s };
  }

  // 셰이더와 똑같은 걸음(보폭 0.085r)으로 쫓아간 빛. 셰이더의 정확도 검사용
  function march(b, far = 30, max = 260) {
    let x = -Math.sqrt(far * far - b * b), y = b, h2, vx = 1, vy = 0;
    h2 = b * b; let r = far, k = -1.5 * h2 / r ** 5, ax = k * x, ay = k * y;
    for (let i = 0; i < max; i++) {
      const dt = 0.085 * r / Math.max(Math.hypot(vx, vy), 0.3);
      const hx = vx + dt / 2 * ax, hy = vy + dt / 2 * ay;
      x += dt * hx; y += dt * hy; r = Math.hypot(x, y); k = -1.5 * h2 / r ** 5;
      ax = k * x; ay = k * y; vx = hx + dt / 2 * ax; vy = hy + dt / 2 * ay;
      const out = x * vx + y * vy;
      if (r < 1 && out < 0) return { captured: true, steps: i + 1 };
      if (r > far && out > 0) return { captured: false, angle: Math.abs(Math.atan2(vy, vx)), steps: i + 1 };
    }
    return { captured: r < 3, steps: max };
  }

  // 거리 r에 가만히 떠 있는 사람의 시계가 먼 곳보다 느리게 가는 비율
  const clock = r => r > 1 ? Math.sqrt(1 - 1 / r) : 0;
  // 원반 물질의 속도(그 자리에 떠 있는 사람이 잰 값)
  const orbitSpeed = r => Math.sqrt(0.5 / (r - 1));

  const api = { ISCO, PHOTON, B_CRIT, rk4, shoot, march, clock, orbitSpeed };
  if (typeof module !== 'undefined') module.exports = api; else root.Physics = api;
})(this);
