// 옆에서 본 빛의 길. 마우스 높이로 직접 한 줄기를 쏜다.
function createRays(canvas) {
  const START = -16, ctx = canvas.getContext('2d');
  function path(b) {
    let s = [START, b, 1, 0]; const pts = [[START, b]], h2 = b * b;
    let caught = false;
    for (let i = 0; i < 1500; i++) {
      const r = Math.hypot(s[0], s[1]);
      if (r <= 1.01) { caught = true; break; }
      if (r > 26) break;
      const n = Physics.rk4(s, h2, Math.min(.12, .03 * r));
      s = n; pts.push([s[0], s[1]]);
    }
    let turn = 0;
    for (let i = 2; i < pts.length; i++) {
      const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), c = Math.atan2(pts[i - 1][1] - pts[i - 2][1], pts[i - 1][0] - pts[i - 2][0]);
      turn += Math.atan2(Math.sin(a - c), Math.cos(a - c));
    }
    return { pts, caught, turn: Math.abs(turn) };
  }
  const fan = []; for (let b = -8.75; b < 9; b += .5) fan.push(path(b));
  let mine = null, mineB = null;
  return function draw(alpha, t, mouseY) {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (alpha < .01) return null;
    const S = H / 21, cx = W * .5, cy = H * .43, P = p => [cx + p[0] * S, cy - p[1] * S];
    ctx.globalAlpha = alpha; ctx.lineCap = ctx.lineJoin = 'round';
    const line = (o, n, color, w) => {
      ctx.beginPath();
      for (let i = 0; i < Math.min(n, o.pts.length); i++) { const q = P(o.pts[i]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
    };
    const n = Math.max(2, t * 95);
    for (const o of fan) line(o, n, o.caught ? 'rgba(255,122,64,.75)' : 'rgba(196,214,255,.5)', 1.4);
    ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 1.5 * S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, S, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    let info = null;
    if (mouseY != null) {
      const b = (cy - mouseY) / S;
      if (Math.abs(b) < 9.5) {
        if (b !== mineB) { mine = path(b); mineB = b; }
        line(mine, 1e9, '#fff', 3); info = { b: Math.abs(b), caught: mine.caught, deg: mine.turn * 180 / Math.PI };
      }
    }
    ctx.globalAlpha = 1;
    return info;
  };
}
