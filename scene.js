/* The same 72 lines run down the whole page, changing shape and calming as you scroll. */
(() => {
  const canvas = document.getElementById("c"), ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sections = [...document.querySelectorAll("[data-s]")];
  const story = document.querySelector(".story");
  const bar = document.querySelector(".meter b"), pct = document.querySelector(".meter span");
  const S = 72, P = 170, TAU = Math.PI * 2;           /* strands, points per strand */
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

  /* every shape: (strand i, position t 0..1) -> [x, y] in a box of roughly -1..1 */
  const nodes = [3, 4, 4, 1].flatMap((n, c) => Array.from({ length: n }, (_, r) => [-0.9 + c * 0.6, (r - (n - 1) / 2) * 0.46, c]));
  const edges = [];
  nodes.forEach((a, i) => nodes.forEach((b, j) => { if (b[2] === a[2] + 1) edges.push([i, j]); }));

  const shapes = {
    chaos(i, t) {                                       /* a wide restless ribbon */
      const a = rnd(i, 1) * TAU, b = rnd(i, 2) * TAU;
      return [t * 2.4 - 1.2 + 0.1 * Math.sin(t * 9 + a), 0.42 * Math.sin(t * (4 + rnd(i, 3) * 6) + a) + 0.28 * Math.sin(t * 13 + b) * rnd(i, 4)];
    },
    knot(i, t) {
      const a = rnd(i, 1) * TAU, b = rnd(i, 2) * TAU, f = 2 + Math.floor(rnd(i, 3) * 4);
      const x = 0.66 * Math.sin(TAU * t * f + a) + 0.34 * Math.sin(TAU * t * 7 + b), y = 0.66 * Math.cos(TAU * t * (f + 1) + b) + 0.34 * Math.sin(TAU * t * 5 + a);
      return [0.86 * x * Math.sqrt(1 - y * y / 2), 0.86 * y * Math.sqrt(1 - x * x / 2)];   /* a ball of yarn */
    },
    straight(i, t) { return [t * 1.7 - 0.85, (i / S - 0.5) * 0.09]; },
    saturn(i, t) {
      const tilt = -0.32, c = Math.cos(tilt), s = Math.sin(tilt);
      let x, y;
      if (i < 44) {                                     /* globe: latitude and longitude lines */
        const R = 0.55;
        if (i < 22) { const lat = (i / 21 - 0.5) * 2.9, r = R * Math.cos(lat); x = r * Math.cos(t * TAU); y = R * Math.sin(lat) + r * Math.sin(t * TAU) * 0.2; }
        else { const lon = (i - 22) / 22 * Math.PI; x = R * Math.sin(t * TAU) * Math.cos(lon); y = R * Math.cos(t * TAU); }
      } else {                                          /* two ring bands */
        const k = i - 44, r = k < 17 ? 0.8 + k * 0.006 : 0.96 + (k - 17) * 0.007;
        x = r * Math.cos(t * TAU); y = r * Math.sin(t * TAU) * 0.27;
      }
      return [x * c - y * s, x * s + y * c];
    },
    funnel(i, t) {                                      /* wide spend drawn down to a narrower one */
      const u = i / (S - 1) - 0.5, k = 1 / (1 + Math.exp(-(t - 0.45) * 11));
      return [t * 2 - 1, u * (1.25 - k) + 0.02 * Math.sin(t * 14 + i) * (1 - k)];
    },
    braid(i, t) {                                       /* two strands of thought become one */
      const half = i % 2 ? 1 : -1, join = Math.min(1, Math.max(0, (t - 0.12) / 0.62)), j = join * join * (3 - 2 * join);
      const own = (rnd(i, 5) - 0.5) * 0.22;
      const twist = 0.2 * Math.sin(t * 16 + (half > 0 ? 0 : Math.PI)) * Math.sin(join * Math.PI);
      return [t * 2 - 1, half * 0.6 * (1 - j) + twist + own * (1 - 0.8 * j)];
    },
    network(i, t) {
      const [a, b] = edges[i % edges.length], A = nodes[a], B = nodes[b];
      const bow = (Math.floor(i / edges.length) - 0.8) * 0.035 * Math.sin(t * Math.PI);
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + bow];
    },
    calm(i, t) { return [t * 2 - 1, (i / (S - 1) - 0.5) * 1.5 + 0.035 * Math.sin(t * 5 + i * 0.35)]; },
    flat(i, t) { return [t * 2 - 1, (i / S - 0.5) * 0.006]; },
  };
  /* colour at both ends, how much it moves, how much "noise" the meter shows, where it sits */
  const look = {
    chaos:    { a: [242,145,123], b: [176,150,255], wob: 0.05,  noise: 100, x: 0.42, y: -0.06 },
    knot:     { a: [242,145,123], b: [224,90,110],  wob: 0.045, noise: 92,  x: 0.44, y: 0 },
    straight: { a: [143,227,192], b: [210,247,232], wob: 0.004, noise: 24,  x: 0.44, y: 0 },
    saturn:   { a: [233,196,130], b: [120,170,255], wob: 0.006, noise: 18,  x: 0.44, y: 0 },
    funnel:   { a: [176,150,255], b: [143,227,192], wob: 0.008, noise: 13,  x: 0.44, y: 0 },
    braid:    { a: [233,196,130], b: [90,205,200],  wob: 0.008, noise: 9,   x: 0.44, y: 0 },
    network:  { a: [120,170,255], b: [233,196,130], wob: 0.004, noise: 5,   x: 0.44, y: 0 },
    calm:     { a: [143,227,192], b: [120,170,255], wob: 0.012, noise: 2,   x: 0,    y: 0 },
    flat:     { a: [143,227,192], b: [143,227,192], wob: 0.0,   noise: 0,   x: 0,    y: -0.08 },
  };
  const cache = {};
  for (const k in shapes) {
    cache[k] = new Float32Array(S * P * 2);
    for (let i = 0; i < S; i++) for (let p = 0; p < P; p++) cache[k].set(shapes[k](i, p / (P - 1)), (i * P + p) * 2);
  }

  let W, H, dpr;
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; }
  addEventListener("resize", size); size();

  const ease = v => v * v * (3 - 2 * v), clamp = v => Math.min(1, Math.max(0, v));
  function progress() {
    const mid = H / 2;
    const c = sections.map(el => { const r = el.getBoundingClientRect(), a = r.top + Math.min(r.height, H) / 2; return [a, a + Math.max(0, r.height - H)]; });
    if (c[0][0] >= mid) return 0;
    for (let i = 0; i < c.length - 1; i++) {
      if (c[i][1] >= mid) return i;
      if (c[i + 1][0] > mid) return i + clamp(((mid - c[i][1]) / (c[i + 1][0] - c[i][1]) - 0.2) / 0.6);
    }
    return c.length - 1;
  }

  let smooth = progress(), told = 0, last = performance.now();
  const out = new Float32Array(S * P * 2);
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const time = still ? 0 : now / 1000, narrow = W < 800;
    smooth += (progress() - smooth) * (still ? 1 : 1 - Math.pow(0.84, dt * 60));
    const on = -story.getBoundingClientRect().top > H * 0.25;
    told = still ? +on : clamp(told + (on ? dt : -dt) / 0.9);
    story.classList.toggle("told", told > 0.45);

    const n = sections.length - 1, i = Math.max(0, Math.min(Math.floor(smooth), n - 1)), f = clamp(smooth - i);
    /* the deployment section has two states of its own: knot, then straight */
    const pick = (el, leaving) => el === story ? (leaving ? ["knot", "straight", ease(told)] : ["knot", "straight", ease(told)]) : [el.dataset.s, el.dataset.s, 0];
    const [a0, a1, ka] = pick(sections[i], true), [b0, b1, kb] = pick(sections[i + 1], false);
    const lerp = (x, y, t) => x + (y - x) * t;
    const val = key => lerp(lerp(look[a0][key], look[a1][key], ka), lerp(look[b0][key], look[b1][key], kb), f);
    const col = end => [0, 1, 2].map(c => Math.round(lerp(lerp(look[a0][end][c], look[a1][end][c], ka), lerp(look[b0][end][c], look[b1][end][c], kb), f)));

    const wob = val("wob"), A = cache[a0], A2 = cache[a1], B = cache[b0], B2 = cache[b1];
    for (let s = 0; s < S; s++) {
      const m = ease(clamp(f * 1.5 - rnd(s, 9) * 0.5));
      for (let p = 0; p < P; p++) {
        const j = (s * P + p) * 2;
        for (let d = 0; d < 2; d++) out[j + d] = lerp(lerp(A[j + d], A2[j + d], ka), lerp(B[j + d], B2[j + d], kb), m)
          + wob * Math.sin(time * (0.7 + rnd(s, d)) + p * 0.075 + s * 1.7 + d * 2);
      }
    }

    const cx = W * (0.5 + (narrow ? 0 : val("x") * 0.5)), cy = H * (narrow ? 0.29 + (smooth > n - 0.5 ? 0.04 : 0) : 0.5 + val("y"));
    const flat = clamp(smooth - (n - 1));
    const calm = a0 === "calm" ? 1 - f : b0 === "calm" ? f : 0;
    document.body.classList.toggle("reading", calm > 0.5);
    const R = narrow ? W * lerp(0.43, 0.55, calm) : lerp(Math.min(W * 0.23, H * 0.4), W * 0.5, Math.max(flat, calm));
    const X = j => cx + out[j] * R, Y = j => cy + out[j + 1] * R;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const v = a0 === "braid" ? 1 - f : b0 === "braid" ? f : 0;   /* two memories: colour runs top to bottom */
    const grad = ctx.createLinearGradient(cx - R * (1 - v), cy - R * lerp(0.4, 0.45, v), cx + R * (1 - v), cy + R * lerp(0.4, 0.45, v));
    grad.addColorStop(0, `rgb(${col("a")})`); grad.addColorStop(1, `rgb(${col("b")})`);
    ctx.strokeStyle = grad; ctx.lineWidth = 1; ctx.globalAlpha = lerp(lerp(0.34, 0.1, flat) + 0.25 * (a0 === "network" ? 1 - f : b0 === "network" ? f : 0), 0.07, calm);
    for (let s = 0; s < S; s++) {
      ctx.beginPath();
      for (let p = 0; p < P; p++) { const j = (s * P + p) * 2; p ? ctx.lineTo(X(j), Y(j)) : ctx.moveTo(X(j), Y(j)); }
      ctx.stroke();
    }

    /* travelling lights: a few always, more once the agents are talking */
    const talking = a0 === "network" ? 1 - f : b0 === "network" ? f : 0;
    ctx.fillStyle = "#fff";
    if (!still) for (let s = 0; s < S; s += talking > 0.5 ? 2 : 9) {
      const p = Math.floor(((time * (0.16 + rnd(s, 6) * 0.14) + rnd(s, 7)) % 1) * (P - 1)), j = (s * P + p) * 2;
      ctx.globalAlpha = 0.85 * (1 - flat) * (1 - 0.8 * calm); ctx.beginPath(); ctx.arc(X(j), Y(j), 1.6, 0, TAU); ctx.fill();
    }
    if (talking > 0.02) for (const [x, y] of nodes) {
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = talking;
      ctx.fillStyle = "#090b10"; ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R, R * 0.045, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#f2efe8"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    /* the last line has a slow heartbeat: the system is alive, and calm */
    if (flat > 0.6 && !still) {
      const x = ((time * 0.14) % 1) * W;
      ctx.globalAlpha = (flat - 0.6) * 2.5; ctx.fillStyle = "#d2f7e8"; ctx.beginPath(); ctx.arc(x, cy, 2.5, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    const noise = Math.round(val("noise"));
    pct.textContent = noise + "%"; bar.style.width = noise + "%";
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const menu = document.querySelector("details");
  addEventListener("click", e => { if (!menu.contains(e.target) || e.target.closest("a")) menu.open = false; });
  addEventListener("keydown", e => { if (e.key === "Escape") menu.open = false; });
})();
