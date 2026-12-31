/* One particle system that morphs between shapes as you scroll. Raw WebGL, no libraries.
   Some scenes also tell a short story on their own: a "from" shape turns into a "to" shape. */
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

  const ease = v => v * v * (3 - 2 * v);
  const edgeBox = (cx, cy, w, h) => R() < 0.5 ? [cx + jit(w), cy + (R() < 0.5 ? -h : h) / 2] : [cx + (R() < 0.5 ? -w : w) / 2, cy + jit(h)];

  const tangle = () => fill(i => {                   /* crossing loops */
    const k = i % 9, t = R() * TAU, r = 0.75 + 0.28 * Math.sin(3 * t + k);
    return [r * Math.cos(t * (1 + k % 2) + k) + jit(0.09), r * Math.sin(t + k * 1.7) * 0.85 + jit(0.09), 0.6 * Math.sin(t * 2 + k * 2.3) + jit(0.09)];
  });
  const servers = () => fill(() => {                 /* 21 × 10 = 210 little servers */
    const col = (R() * 21) | 0, row = (R() * 10) | 0, x = (col - 10) * 0.104, y = (row - 4.5) * 0.15;
    const p = R() < 0.8 ? edgeBox(x, y, 0.072, 0.1) : [x + jit(0.04), y + 0.018];
    return [p[0], p[1], jit(0.02)];
  });
  const saturn = () => fill(i => {
    if (i % 2) return sphere(0.66);
    const t = R() * TAU, r = R() < 0.7 ? 0.9 + R() * 0.16 : 1.11 + R() * 0.11;   /* two bands with a gap */
    return [Math.cos(t) * r, Math.sin(t) * r * 0.3 + Math.cos(t) * r * 0.16, Math.sin(t) * r * 0.95];
  });
  const cloud = () => {                              /* outline of a cloud */
    const puffs = [[-0.55, -0.08, 0.36], [-0.1, 0.18, 0.52], [0.45, 0.04, 0.42], [0.78, -0.18, 0.26]];
    const inside = (x, y, skip) => puffs.some((c, j) => j !== skip && Math.hypot(x - c[0], y - c[1]) < c[2] - 0.005)
      || (skip !== -1 && x > -0.55 && x < 0.78 && y > -0.43 && y < -0.08);
    return fill(() => {
      for (;;) {
        const m = R();
        if (m < 0.14) return [-0.55 + R() * 1.33, -0.44 + jit(0.015), jit(0.08)];
        if (m < 0.3) { const x = jit(2), y = jit(1.4); if (inside(x, y, -2)) return [x, y, jit(0.2)]; continue; }
        const j = (R() * 4) | 0, c = puffs[j], t = R() * TAU, x = c[0] + Math.cos(t) * c[2], y = c[1] + Math.sin(t) * c[2];
        if (y > -0.44 && !inside(x, y, j)) return [x + jit(0.015), y + jit(0.015), jit(0.08)];
      }
    });
  };
  const cluster = () => fill(i => {                  /* 3×3×3 cube of pods, drawn as edges */
    const k = i % 27, c = [(k % 3) - 1, ((k / 3 | 0) % 3) - 1, (k / 9 | 0) - 1].map(v => v * 0.52);
    const axis = (R() * 3) | 0;
    return c.map((v, j) => v + (j === axis ? jit(0.3) : (R() < 0.5 ? -0.15 : 0.15)));
  });
  const brain = m => {                               /* side profile: folds, cerebellum, stem */
    if (m === 0) { const t = R(); return [0.22 + t * 0.2 + jit(0.11), -0.45 - t * 0.55, jit(0.12)]; }
    if (m < 3) { const v = sphere(1); return [0.6 + v[0] * 0.32, -0.45 + v[1] * 0.2 + jit(0.02), v[2] * 0.4]; }
    let v, f, n = 0;
    do { v = sphere(1); f = Math.sin(8 * v[0] + 3 * Math.sin(6 * v[1])) + Math.sin(8 * v[1] + 3 * Math.sin(6 * v[0] + 4 * v[2])); }
    while (Math.abs(f) > 0.3 && ++n < 12);           /* keep points on the ridges */
    const y = v[1] < 0 ? v[1] * 0.48 : v[1] * 0.78;
    return [v[0] * 1.12, y + 0.08 - 0.12 * Math.max(0, -v[0]) * (v[1] < 0), v[2] * 0.66];
  };
  const twoBrains = () => fill(i => {                /* mine and the machine's, facing each other */
    const p = brain((i >> 1) % 20), left = i % 2 === 0;
    return [(left ? -p[0] : p[0]) * 0.52 + (left ? -0.66 : 0.66), p[1] * 0.52, p[2] * 0.52];
  });
  const oneBrain = () => fill(i => brain((i >> 1) % 20));

  /* a layered network of 12 agents that wires itself up, one agent at a time */
  const nodes = [3, 4, 4, 1].flatMap((n, layer) => Array.from({ length: n }, (_, j) =>
    ({ layer, p: [-0.96 + layer * 0.64, (j - (n - 1) / 2) * 0.46, jit(0.16)] })));
  nodes.forEach((n, k) => n.born = k / (nodes.length - 1) * 0.8);
  const edges = nodes.flatMap(a => nodes.filter(b => b.layer === a.layer + 1).map(b => [a, b]));
  const net = new Float32Array(N * 2);
  const network = () => fill(i => {
    if (i % 2 === 0) {                               /* even particles: the agents */
      const n = nodes[(R() * nodes.length) | 0];
      net.set([n.born, -1], i * 2);
      return sphere(n.layer === 3 ? 0.14 : 0.075).map((v, j) => v + n.p[j]);
    }
    const [a, b] = edges[(R() * edges.length) | 0], t = R();   /* odd particles: their connections */
    net.set([Math.max(0, b.born - 0.07 + t * 0.07), a.layer + t], i * 2);
    return a.p.map((v, j) => v + (b.p[j] - v) * t + jit(0.008));
  });
  const scatter = () => fill(() => sphere(1.1 + R() * 0.6));

  const galaxy = () => fill(i => {
    const r = 0.15 + Math.pow(R(), 1.6) * 1.5, a = r * 3.2 + (i % 3) * TAU / 3 + jit(0.7);
    const y = jit(0.18), z = Math.sin(a) * r;
    return [Math.cos(a) * r, y * 0.5 - z * 0.87, y * 0.87 + z * 0.5];   /* tipped toward the viewer */
  });

  /* colours: a calm jewel palette on deep navy. A second colour paints every other particle. */
  const ice = [0.66, 0.80, 1.00], coral = [1.00, 0.54, 0.42], mint = [0.40, 0.92, 0.73], steel = [0.56, 0.64, 0.80],
        azure = [0.42, 0.70, 1.00], sand = [0.98, 0.80, 0.52], pearl = [0.80, 0.86, 0.97], iris = [0.62, 0.62, 1.00],
        teal = [0.34, 0.84, 0.90], violet = [0.56, 0.50, 0.92];
  const state = (shape, c, spin, c2 = c) => ({ shape, c, c2, spin });
  /* scene: desktop offset x, brightness, seconds the story takes, from → to */
  const look = {
    name:    { x: 0.00, alpha: 1.00, from: state(() => text("ANJUL"), ice, 0.05) },
    release: { x: 0.45, alpha: 0.95, secs: 0.7, from: state(tangle, coral, 1.00), to: state(() => text("2H"), mint, 0.06) },
    migrate: { x: 0.45, alpha: 0.90, secs: 1.1, from: state(servers, steel, 0.10), to: state(saturn, azure, 0.55, sand) },
    cost:    { x: 0.45, alpha: 0.85, secs: 1.0, from: state(cloud, pearl, 0.08), to: state(cluster, iris, 0.70) },
    brain:   { x: 0.45, alpha: 0.75, secs: 1.1, from: state(twoBrains, sand, 0.06, teal), to: state(oneBrain, mint, 0.22) },
    demo:    { x: 0.00, alpha: 0.20, from: state(oneBrain, mint, 0.22) },
    agents:  { x: 0.45, alpha: 0.95, secs: 2.2, net: true, from: state(scatter, violet, 0.20), to: state(network, sand, 0.16, violet) },
    galaxy:  { x: 0.00, alpha: 0.22, from: state(galaxy, iris, 0.50) },
    hello:   { x: 0.00, alpha: 0.90, from: state(() => text("HELLO"), ice, 0.05) },
  };

  const vs = `
  attribute vec3 a0, a1, b0, b1; attribute float seed, tone; attribute vec2 net;
  uniform vec3 colA, colA2, colB, colB2;
  uniform float storyA, storyB, netA, netB, mixv, time, angle, tilt, scale, px, intro;
  uniform vec2 res, center, mouse;
  varying float v; varying vec3 tint;
  float told(float s, float isNet){
    return isNet > 0.5 ? smoothstep(net.x, net.x + 0.18, s * 1.02) : smoothstep(0.0, 1.0, clamp(s * 1.6 - seed * 0.6, 0.0, 1.0));
  }
  void main(){
    float ka = told(storyA, netA), kb = told(storyB, netB);
    float m = smoothstep(0.0, 1.0, clamp(mixv * 1.6 - seed * 0.6, 0.0, 1.0));
    vec3 p = mix(mix(a0, a1, ka), mix(b0, b1, kb), m);
    float swirl = sin(mix(ka, kb, step(0.5, m)) * 3.14159) * 0.09;
    float burst = sin(m * 3.14159) * 0.35 + swirl + (1.0 - intro) * (1.5 + seed * 2.0);
    p += burst * vec3(sin(seed * 91.0 + time), cos(seed * 47.0 + time * 0.8), sin(seed * 23.0 - time));
    p += 0.006 * vec3(sin(time * 1.3 + seed * 60.0), cos(time + seed * 80.0), 0.0);
    tint = mix(mix(colA, colA2, tone), mix(colB, colB2, tone), m);
    /* signals travelling along the finished network */
    float live = mix(netA * smoothstep(0.85, 1.0, storyA), netB * smoothstep(0.85, 1.0, storyB), m);
    float pulse = net.y < 0.0 ? 0.0 : live * pow(max(0.0, cos(6.28318 * (net.y * 0.5 - time * 0.55))), 24.0);
    tint *= 1.0 + pulse * 1.8;
    float c = cos(angle), s = sin(angle), ct = cos(tilt), st = sin(tilt);
    p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
    p = vec3(p.x, ct * p.y - st * p.z, st * p.y + ct * p.z);
    float k = 3.0 / (3.0 - clamp(p.z, -2.5, 2.0));
    vec2 q = center + p.xy * k * scale;
    vec2 d = q - mouse; float l = length(d);
    q += d / max(l, 1.0) * smoothstep(130.0 * px, 0.0, l) * 55.0 * px;
    gl_Position = vec4(q / res * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = (1.2 + seed * 1.6 + pulse * 2.0) * k * px;
    float born = mix(mix(1.0, ka, netA), mix(1.0, kb, netB), m);   /* unborn agents stay faint */
    v = (0.45 + 0.55 * fract(seed * 7.31)) * mix(0.12, 1.0, born);
  }`;
  const fs = `
  precision mediump float; varying vec3 tint; uniform float alpha; varying float v;
  void main(){
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(tint, smoothstep(0.5, 0.1, d) * v * alpha);
  }`;

  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog); gl.useProgram(prog);

  const U = {};
  "mixv time angle tilt scale px intro res center mouse alpha colA colA2 colB colB2 storyA storyB netA netB".split(" ")
    .forEach(n => U[n] = gl.getUniformLocation(prog, n));
  const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const attr = (name, size) => {
    const loc = gl.getAttribLocation(prog, name);
    return b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
  };
  const sceneList = scenes.map(el => {
    const L = look[el.dataset.shape], from = buffer(L.from.shape());
    return { el, ...L, to: L.to || L.from, fromBuf: from, toBuf: L.to ? buffer(L.to.shape()) : from, clock: 0, story: 0 };
  });
  attr("seed", 1)(buffer(Float32Array.from({ length: N }, R)));
  attr("tone", 1)(buffer(Float32Array.from({ length: N }, (_, i) => i % 2)));
  attr("net", 2)(buffer(net));                        /* filled while building the network shape */
  const A0 = attr("a0", 3), A1 = attr("a1", 3), B0 = attr("b0", 3), B1 = attr("b1", 3);

  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(0.027, 0.043, 0.078, 1);
  if (!still) document.documentElement.classList.add("gl");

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
    const vh = innerHeight, mid = vh / 2;
    /* a tall (pinned) section holds its shape for as long as it stays on screen */
    const c = scenes.map(el => { const r = el.getBoundingClientRect(), a = r.top + Math.min(r.height, vh) / 2; return [a, a + Math.max(0, r.height - vh)]; });
    if (c[0][0] >= mid) return 0;
    for (let i = 0; i < c.length - 1; i++) {
      if (c[i][1] >= mid) return i;
      if (c[i + 1][0] > mid) {
        const k = (mid - c[i][1]) / (c[i + 1][0] - c[i][1]);
        return i + Math.min(1, Math.max(0, (k - 0.25) / 0.5));   /* hold each shape, then morph */
      }
    }
    return c.length - 1;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const target = progress();
    smooth = still ? Math.round(target) : smooth + (target - smooth) * 0.09;
    const i = Math.max(0, Math.min(Math.floor(smooth), sceneList.length - 2)), f = smooth - i;

    /* scroll drives each story: down plays it forward, back up rewinds it */
    sceneList.forEach(s => {
      if (!s.secs) return;
      const r = s.el.getBoundingClientRect(), vh = innerHeight;
      const on = r.height > vh * 1.3 ? -r.top > vh * 0.22 : r.top < vh * 0.15;
      s.clock = Math.min(1, Math.max(0, s.clock + (on ? dt : -dt) / s.secs));
      s.story = still ? 1 : s.clock;
      s.el.classList.toggle("told", s.story > 0.4);
    });

    const P = sceneList[i], Q = sceneList[i + 1], lerp = (a, b, t = f) => a + (b - a) * t;
    const mix3 = (a, b, t) => a.map((c, k) => lerp(c, b[k], t));
    if (i !== cur) { cur = i; A0(P.fromBuf); A1(P.toBuf); B0(Q.fromBuf); B1(Q.toBuf); }
    const t = still ? 0 : (now - t0) / 1000, narrow = innerWidth < 800;
    const ka = ease(P.story), kb = ease(Q.story);
    const spin = lerp(lerp(P.from.spin, P.to.spin, ka), lerp(Q.from.spin, Q.to.spin, kb));
    gl.uniform1f(U.mixv, f);
    gl.uniform1f(U.time, t);
    gl.uniform1f(U.storyA, P.story);
    gl.uniform1f(U.storyB, Q.story);
    gl.uniform1f(U.netA, P.net ? 1 : 0);
    gl.uniform1f(U.netB, Q.net ? 1 : 0);
    gl.uniform3f(U.colA, ...mix3(P.from.c, P.to.c, ka));
    gl.uniform3f(U.colA2, ...mix3(P.from.c2, P.to.c2, ka));
    gl.uniform3f(U.colB, ...mix3(Q.from.c, Q.to.c, kb));
    gl.uniform3f(U.colB2, ...mix3(Q.from.c2, Q.to.c2, kb));
    gl.uniform1f(U.intro, still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.6), 3));
    gl.uniform1f(U.angle, Math.sin(t * 0.35) * spin + sx * 0.4);
    gl.uniform1f(U.tilt, sy * 0.3 + spin * 0.2);
    gl.uniform1f(U.px, px);
    gl.uniform2f(U.res, W, H);
    gl.uniform2f(U.mouse, mx, my);
    const isWord = s => s.el.dataset.shape === "name" || s.el.dataset.shape === "hello";
    const big = (isWord(P) ? 1 - f : 0) + (isWord(Q) ? f : 0);    /* words use the full width */
    gl.uniform1f(U.scale, narrow ? W * (0.36 + 0.1 * big) : Math.min(W * (0.22 + 0.2 * big), H * (0.36 + 0.3 * big)));
    gl.uniform2f(U.center, W * (0.5 + (narrow ? 0 : lerp(P.x, Q.x) * 0.5)), H * (narrow ? 0.73 : 0.5 + 0.17 * big));
    gl.uniform1f(U.alpha, lerp(P.alpha, Q.alpha) * (narrow ? 0.8 : 0.85));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, N);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
