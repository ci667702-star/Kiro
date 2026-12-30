// WebGL2로 그리기: 광선 추적 → 빛 번짐 → 화면. 느리면 해상도를 스스로 낮춘다.
function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('이 브라우저에서 WebGL2를 쓸 수 없습니다.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    throw new Error('이 그래픽 장치는 필요한 색상 형식을 지원하지 않습니다.');
  gl.bindVertexArray(gl.createVertexArray());

  function program(fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('셰이더 오류: ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('셰이더 연결 오류: ' + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  }
  function texture(w, h, ifmt, fmt, type, data, wrapS = gl.CLAMP_TO_EDGE, wrapT = wrapS) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrapS], [gl.TEXTURE_WRAP_T, wrapT]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  function target(w, h, half = true) {
    const tex = half ? texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null) : texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.REPEAT, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }
  const free = t => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); };
  function draw(prog, dst, uniforms, texs = {}) {
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    const w = dst ? dst.w : canvas.width, h = dst ? dst.h : canvas.height;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(prog.u.uRes, w, h);
    for (const k in uniforms) {
      const v = uniforms[k], l = prog.u[k];
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 3) gl.uniform3fv(l, v);
      else gl.uniformMatrix3fv(l, false, v);
    }
    let i = 0;
    for (const k in texs) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[k]); gl.uniform1i(prog.u[k], i++); }
    gl.activeTexture(gl.TEXTURE0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // 원반 무늬: 이어 붙여도 티가 안 나는 잡음, 회전 방향으로 길게
  function noise() {
    const W = 1024, H = 512, a = new Float32Array(W * H);
    let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    let amp = 1, sum = 0;
    for (let o = 0; o < 5; o++, amp *= 0.62) {
      const cw = 6 << o, ch = 16 << o, g = Float32Array.from({ length: cw * ch }, rnd);
      sum += amp;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const fx = x / W * cw, fy = y / H * ch, ix = fx | 0, iy = fy | 0;
        let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const x1 = (ix + 1) % cw, y1 = (iy + 1) % ch;
        a[y * W + x] += amp * ((g[iy * cw + ix] * (1 - u) + g[iy * cw + x1] * u) * (1 - v) + (g[y1 * cw + ix] * (1 - u) + g[y1 * cw + x1] * u) * v);
      }
    }
    return texture(W, H, gl.R8, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(a, v => Math.min(255, Math.max(0, (v / sum - .5) * 1.7 + .5) * 255)), gl.REPEAT);
  }
  // 온도 → 색. 플랑크 법칙을 사람 눈의 감도로 적분한다.
  function heat() {
    const N = 256, d = new Uint8Array(N * 4);
    const G = (x, m, a, b) => Math.exp(-.5 * ((x - m) / (x < m ? a : b)) ** 2);
    for (let i = 0; i < N; i++) {
      const T = 1000 + 19000 * i / (N - 1); let X = 0, Y = 0, Z = 0;
      for (let l = 380; l <= 780; l += 5) {
        const B = 1 / (l ** 5 * (Math.exp(1.4388e7 / (l * T)) - 1));
        X += B * (1.056 * G(l, 599.8, 37.9, 31) + .362 * G(l, 442, 16, 26.7) - .065 * G(l, 501.1, 20.4, 26.2));
        Y += B * (.821 * G(l, 568.8, 46.9, 40.5) + .286 * G(l, 530.9, 16.3, 31.1));
        Z += B * (1.217 * G(l, 437, 11.8, 36) + .681 * G(l, 459, 26, 13.8));
      }
      const c = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z].map(v => Math.max(v, 0));
      const m = Math.max(...c);
      d.set([...c.map(v => v / m * 255), 255], i * 4);
    }
    return texture(N, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d);
  }

  const P = { trace: program(TRACE), sky: program(SKY), down: program(DOWN), up: program(UP), final: program(FINAL) };
  const tNoise = noise(), tHeat = heat(), sky = target(2048, 1024, false);
  draw(P.sky, sky, {});
  let main = null, chain = [], ups = [], scale = 0.7;

  function resize() {
    const W = Math.max(2, Math.round(canvas.clientWidth)), H = Math.max(2, Math.round(canvas.clientHeight));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale));
    if (main && main.w === w && main.h === h) return;
    if (main) [main, ...chain, ...ups].forEach(free);
    main = target(w, h); chain = []; ups = [];
    for (let i = 1; i <= 6; i++) {
      const cw = Math.max(1, w >> i), ch = Math.max(1, h >> i);
      chain.push(target(cw, ch)); if (i < 6) ups.push(target(cw, ch));
    }
  }
  return {
    get scale() { return scale; },
    set scale(v) { scale = Math.min(1.5, Math.max(.3, v)); },
    finish() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); },
    render(u, dim) {
      resize();
      draw(P.trace, main, u, { uNoise: tNoise, uSky: sky.tex, uHeat: tHeat });
      chain.forEach((c, i) => draw(P.down, c, { uFirst: i ? 0 : 1 }, { uTex: i ? chain[i - 1].tex : main.tex }));
      let last = chain[5];
      gl.enable(gl.BLEND); 
      for (let i = 4; i >= 0; i--) {
        gl.blendFunc(gl.ONE, gl.ZERO);
        draw(P.up, ups[i], {}, { uTex: last.tex });
        gl.blendFunc(gl.ONE, gl.ONE);
        draw(P.up, ups[i], {}, { uTex: chain[i].tex });
        last = ups[i];
      }
      gl.disable(gl.BLEND);
      draw(P.final, null, { uDim: dim }, { uTex: main.tex, uBloom: last.tex });
    }
  };
}
