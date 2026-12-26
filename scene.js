/* One particle system that morphs between shapes as you scroll. Raw WebGL, no libraries. */
(() => {
  const canvas = document.getElementById("scene");
  const scenes = [...document.querySelectorAll("[data-shape]")];
  const bar = document.getElementById("bar"), stage = document.getElementById("stage");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* reveal + deploy progress work even without WebGL */
  document.documentElement.classList.add("js");
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.15 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));
  function hud() {
    const k = Math.min(1, scrollY / Math.max(1, document.body.scrollHeight - innerHeight));
    bar.style.transform = `scaleX(${k})`;
    stage.textContent = k > 0.98 ? "deployed ✓" : `deploying · ${Math.round(k * 100)}%`;
  }
  addEventListener("scroll", hud, { passive: true });
  hud();

  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) return;

  const N = innerWidth < 800 ? 7000 : 16000;
  const R = Math.random, TAU = Math.PI * 2;
  const fill = fn => { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set(fn(i), i * 3); return a; };
  const jit = s => (R() - 0.5) * s;

  function text(word) {
    const c = document.createElement("canvas"); c.width = 900; c.height = 300;
    const x = c.getContext("2d", { willReadFrequently: true });
    let size = 260;
    do { x.font = `800 ${size}px system-ui, sans-serif`; size -= 6; } while (x.measureText(word).width > 860);
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(word, 450, 150);
    const d = x.getImageData(0, 0, 900, 300).data, pts = [];
    for (let py = 0; py < 300; py += 2) for (let px = 0; px < 900; px += 2)
      if (d[(py * 900 + px) * 4 + 3] > 128) pts.push([px, py]);
    return fill(() => {
      const p = pts[(R() * pts.length) | 0];
      return [(p[0] - 450) / 430 + jit(0.006), (150 - p[1]) / 430 + jit(0.006), jit(0.09)];
    });
  }

  const sphere = r => {
    const u = R() * 2 - 1, t = R() * TAU, s = Math.sqrt(1 - u * u);
    return [r * s * Math.cos(t), r * u, r * s * Math.sin(t)];
  };

  const shapes = {
    name: () => text("ANJUL"),
    chaos: () => fill(i => {                         /* tangled, crossing loops */
      const k = i % 9, t = R() * TAU, r = 0.75 + 0.28 * Math.sin(3 * t + k);
      return [r * Math.cos(t * (1 + k % 2) + k) + jit(0.09), r * Math.sin(t + k * 1.7) * 0.85 + jit(0.09), 0.6 * Math.sin(t * 2 + k * 2.3) + jit(0.09)];
    }),
    fast: () => text("2H"),
    hello: () => text("HELLO"),
    globe: () => fill(i => {
      if (i % 4 === 0) { const t = R() * TAU; return [Math.cos(t) * 1.05, Math.sin(t) * 0.34, Math.sin(t) * 0.99]; }
      return sphere(0.74);
    }),
    cluster: () => fill(i => {                       /* 3×3×3 cube of pods, drawn as edges */
      const k = i % 27, c = [(k % 3) - 1, ((k / 3 | 0) % 3) - 1, (k / 9 | 0) - 1].map(v => v * 0.52);
      const axis = (R() * 3) | 0;
      return c.map((v, j) => v + (j === axis ? jit(0.3) : (R() < 0.5 ? -0.15 : 0.15)));
    }),
    brain: () => fill(i => {                         /* side profile: folds, cerebellum, stem */
      const m = i % 20;
      if (m === 0) { const t = R(); return [0.22 + t * 0.2 + jit(0.11), -0.45 - t * 0.55, jit(0.12)]; }
      if (m < 3) { const v = sphere(1); return [0.6 + v[0] * 0.32, -0.45 + v[1] * 0.2 + jit(0.02), v[2] * 0.4]; }
      let v, f, n = 0;
      do { v = sphere(1); f = Math.sin(8 * v[0] + 3 * Math.sin(6 * v[1])) + Math.sin(8 * v[1] + 3 * Math.sin(6 * v[0] + 4 * v[2])); }
      while (Math.abs(f) > 0.3 && ++n < 12);           /* keep points on the ridges */
      const y = v[1] < 0 ? v[1] * 0.48 : v[1] * 0.78;
      return [v[0] * 1.12, y + 0.08 - 0.12 * Math.max(0, -v[0]) * (v[1] < 0), v[2] * 0.66];
    }),
    agents: () => {                                  /* router in the middle, 12 agents around it */
      const nodes = Array.from({ length: 12 }, (_, i) => {
        const a = i / 12 * TAU; return [Math.cos(a) * 0.9, Math.sin(a) * 0.9, (i % 3 - 1) * 0.22];
      });
      return fill(i => {
        const n = nodes[i % 12], m = i % 10;
        if (m < 2) return sphere(0.22);
        if (m < 6) return sphere(0.085).map((v, j) => v + n[j]);
        const t = R(); return n.map(v => v * t + jit(0.012));
      });
    },
    galaxy: () => fill(i => {
      const r = 0.15 + Math.pow(R(), 1.6) * 1.5, a = r * 3.2 + (i % 3) * TAU / 3 + jit(0.7);
      const y = jit(0.18), z = Math.sin(a) * r;
      return [Math.cos(a) * r, y * 0.5 - z * 0.87, y * 0.87 + z * 0.5];   /* tipped toward the viewer */
    }),
  };
  /* colour, spin, desktop offset x, brightness */
  const look = {
    name:    [[0.36, 0.82, 1.00], 0.05, 0.00, 1.0],
    chaos:   [[1.00, 0.45, 0.25], 1.00, 0.45, 1.0],
    fast:    [[0.30, 1.00, 0.70], 0.06, 0.45, 1.0],
    globe:   [[0.36, 0.82, 1.00], 0.90, 0.45, 0.8],
    cluster: [[0.55, 0.62, 1.00], 0.70, 0.45, 0.8],
    brain:   [[0.42, 1.00, 0.55], 0.22, 0.45, 0.95],
    agents:  [[1.00, 0.76, 0.34], 0.25, 0.45, 0.9],
    galaxy:  [[0.45, 0.60, 1.00], 0.50, 0.00, 0.22],
    hello:   [[0.36, 0.82, 1.00], 0.05, 0.00, 0.9],
  };

  const vs = `
  attribute vec3 a, b; attribute float seed;
  uniform float mixv, time, angle, tilt, scale, px, intro;
  uniform vec2 res, center, mouse;
  varying float v;
  void main(){
    float m = smoothstep(0.0, 1.0, clamp(mixv * 1.6 - seed * 0.6, 0.0, 1.0));
    vec3 p = mix(a, b, m);
    float burst = sin(m * 3.14159) * 0.35 + (1.0 - intro) * (1.5 + seed * 2.0);
    p += burst * vec3(sin(seed * 91.0 + time), cos(seed * 47.0 + time * 0.8), sin(seed * 23.0 - time));
    p += 0.008 * vec3(sin(time * 1.3 + seed * 60.0), cos(time + seed * 80.0), 0.0);
    float c = cos(angle), s = sin(angle), ct = cos(tilt), st = sin(tilt);
    p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
    p = vec3(p.x, ct * p.y - st * p.z, st * p.y + ct * p.z);
    float k = 3.0 / (3.0 - clamp(p.z, -2.5, 2.0));
    vec2 q = center + p.xy * k * scale;
    vec2 d = q - mouse; float l = length(d);
    q += d / max(l, 1.0) * smoothstep(130.0 * px, 0.0, l) * 55.0 * px;
    gl_Position = vec4(q / res * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = (1.3 + seed * 1.9) * k * px;
    v = 0.45 + 0.55 * fract(seed * 7.31);
  }`;
  const fs = `
  precision mediump float; uniform vec3 color; uniform float alpha; varying float v;
  void main(){
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(color, smoothstep(0.5, 0.1, d) * v * alpha);
  }`;

  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog); gl.useProgram(prog);

  const U = {};
  "mixv time angle tilt scale px intro res center mouse color alpha".split(" ").forEach(n => U[n] = gl.getUniformLocation(prog, n));
  const attr = (name, data, size) => {
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, name);
    const use = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
    use(buf); return { buf, use };
  };
  attr("seed", Float32Array.from({ length: N }, R), 1);
  const names = scenes.map(s => s.dataset.shape);
  const data = names.map(n => shapes[n]());
  const A = attr("a", data[0], 3), B = attr("b", data[1], 3);
  const bufs = data.map(d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; });

  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(0.016, 0.022, 0.04, 1);

  let W, H, px, mx = -1e4, my = -1e4, sx = 0, sy = 0, cur = -1, smooth = 0, t0 = performance.now();
  function size() {
    px = Math.min(devicePixelRatio || 1, 2);
    W = canvas.width = innerWidth * px; H = canvas.height = innerHeight * px;
    gl.viewport(0, 0, W, H);
  }
  addEventListener("resize", size); size();
  addEventListener("pointermove", e => { mx = e.clientX * px; my = H - e.clientY * px; sx = e.clientX / innerWidth - 0.5; sy = e.clientY / innerHeight - 0.5; });
  addEventListener("pointerleave", () => { mx = my = -1e4; });

  function progress() {
    const mid = innerHeight / 2;
    const c = scenes.map(s => { const r = s.getBoundingClientRect(); return r.top + Math.min(r.height, innerHeight) / 2; });
    if (c[0] >= mid) return 0;
    for (let i = 0; i < c.length - 1; i++)
      if (c[i + 1] > mid) {
        const k = (mid - c[i]) / (c[i + 1] - c[i]);
        return i + Math.min(1, Math.max(0, (k - 0.25) / 0.5));   /* hold each shape, then morph */
      }
    return c.length - 1;
  }

  function frame(now) {
    const target = progress();
    smooth = still ? Math.round(target) : smooth + (target - smooth) * 0.09;
    const i = Math.max(0, Math.min(Math.floor(smooth), names.length - 2)), f = smooth - i;
    if (i !== cur) { cur = i; A.use(bufs[i]); B.use(bufs[i + 1]); }
    const L = look[names[i]], M = look[names[i + 1]], lerp = (a, b) => a + (b - a) * f;
    const t = still ? 0 : (now - t0) / 1000, narrow = innerWidth < 800;
    const spin = lerp(L[1], M[1]);
    gl.uniform1f(U.mixv, f);
    gl.uniform1f(U.time, t);
    gl.uniform1f(U.intro, still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 2.6), 3));
    gl.uniform1f(U.angle, Math.sin(t * 0.35) * spin + sx * 0.5);
    gl.uniform1f(U.tilt, sy * 0.3 + spin * 0.22);
    gl.uniform1f(U.px, px);
    gl.uniform2f(U.res, W, H);
    gl.uniform2f(U.mouse, mx, my);
    const wide = names[i] === "name" || names[i] === "hello" ? 1 - f : 0;
    const wideNext = names[i + 1] === "name" || names[i + 1] === "hello" ? f : 0;
    const big = wide + wideNext;                                  /* words use the full width */
    gl.uniform1f(U.scale, narrow ? W * (0.36 + 0.1 * big) : Math.min(W * (0.22 + 0.2 * big), H * (0.36 + 0.3 * big)));
    gl.uniform2f(U.center, W * (0.5 + (narrow ? 0 : lerp(L[2], M[2]) * 0.5)), H * (narrow ? 0.72 : 0.5 + 0.17 * big));
    gl.uniform3f(U.color, ...L[0].map((c, k) => lerp(c, M[0][k])));
    gl.uniform1f(U.alpha, lerp(L[3], M[3]) * (narrow ? 0.75 : 0.85));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, N);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
