/* =========================================================
   Pruthvi Radadiya — portfolio
   Hero: a simulated spinning LiDAR, ray-cast against a small
   procedural street scene and rendered as a live point cloud.
   ========================================================= */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- UI bits ---------------- */
  document.getElementById("year").textContent = new Date().getFullYear();

  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Reveal on scroll
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  // Demo videos: load and play only while on screen
  const videos = document.querySelectorAll("video.auto-video");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const vio = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      const active = !v.classList.contains("mv-img") || v.classList.contains("is-active");
      if (e.isIntersecting && active) v.play().catch(() => {});
      else v.pause();
    }), { threshold: 0.25 });
    videos.forEach((v) => vio.observe(v));
  } else {
    videos.forEach((v) => { v.controls = true; v.preload = "metadata"; });
  }

  // Sensor-modality switcher
  const viewer = document.getElementById("modal-viewer");
  if (viewer) {
    const buttons = document.querySelectorAll(".segmented button");
    buttons.forEach((btn) =>
      btn.addEventListener("click", () => {
        const mode = btn.dataset.mode;
        buttons.forEach((b) => b.classList.toggle("is-active", b === btn));
        viewer.querySelectorAll(".mv-img").forEach((el) => {
          const on = el.dataset.mode === mode;
          el.classList.toggle("is-active", on);
          if (el.tagName === "VIDEO") on && !reduceMotion ? el.play().catch(() => {}) : el.pause();
        });
      })
    );
  }

  // Pick-cell HMI demo: cycles through picks like the real dashboard
  const hmi = document.getElementById("hmi");
  if (hmi) {
    const $ = (id) => document.getElementById(id);
    const bc = $("hmi-bc"), resp = $("hmi-resp"), door = $("hmi-door"), pid = $("hmi-id"), hist = $("hmi-hist");
    const lights = hmi.querySelectorAll(".stack i");
    const setLight = (cls) => lights.forEach((l) => l.classList.toggle("on", l.classList.contains(cls)));
    let id = 123, step = 0;
    const code = () => String(10000 + Math.floor(Math.random() * 89999));
    const addHist = (ok, msg) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>#${id}</span><span class="${ok ? "ok" : "bad"}">${msg}</span>`;
      hist.prepend(li);
      while (hist.children.length > 3) hist.lastChild.remove();
    };
    setInterval(() => { bc.textContent = code(); }, 500);
    const tick = () => {
      step = (step + 1) % 8;
      if (step === 0) { id++; pid.textContent = id; resp.className = "hmi__code"; resp.textContent = '{ "status": "processing" }'; setLight("y"); }
      if (step === 2) {
        const doorOpen = id % 4 === 2;
        door.textContent = doorOpen ? "OPEN" : "CLOSED"; door.className = doorOpen ? "bad" : "ok";
        if (doorOpen) { resp.className = "hmi__code bad"; resp.textContent = '{ "pickSuccessful": false,\n  "errorMessage": "Door is open" }'; setLight("r"); addHist(false, "door open"); }
        else { resp.className = "hmi__code ok"; resp.textContent = `{ "pickSuccessful": true,\n  "barcode": ${bc.textContent} }`; setLight("g"); addHist(true, "picked ×4"); }
      }
      if (step === 5) { door.textContent = "CLOSED"; door.className = "ok"; }
    };
    id--; addHist(true, "picked ×4"); id++;
    if (!reduceMotion) setInterval(tick, 700);
  }

  /* ---------------- LiDAR hero ---------------- */
  const canvas = document.getElementById("lidar");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });

  // Seeded RNG so the scene is the same every visit
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rr = (a, b) => a + (b - a) * rand();

  const CLS = { ground: 0, building: 1, car: 2, ped: 3, veg: 4, pole: 5 };
  const boxes = [];   // {x0,x1,y0,y1,z0,z1,cls}
  const spheres = []; // {x,y,z,r,cls}

  const addBox = (cx, cy, w, l, h, cls, z0 = 0) =>
    boxes.push({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - l / 2, y1: cy + l / 2, z0, z1: z0 + h, cls });

  // Buildings on both sides, with a cross street at y ≈ 20..30
  for (const side of [-1, 1]) {
    let y = -70;
    while (y < 75) {
      const len = rr(8, 20);
      const mid = y + len / 2;
      if (!(mid > 16 && mid < 32) && !(side === -1 && mid > -22 && mid < -12)) {
        const depth = rr(8, 14);
        const x0 = 10 + rr(0, 1.5);
        addBox(side * (x0 + depth / 2), mid, depth, len, rr(7, 19), CLS.building);
      }
      y += len + rr(0.8, 3.5);
    }
  }
  // Buildings along the cross street (further away)
  for (const side of [-1, 1]) {
    for (let x = 14; x < 70; x += rr(10, 18)) {
      addBox(side * (x + 6), 38 + rr(0, 3), rr(8, 12), rr(8, 12), rr(8, 22), CLS.building);
    }
  }

  // Cars: moving lanes and parked along the kerb
  const cars = [
    [-2.2, 12], [-2.2, -15], [-2.2, 33], [2.2, 10.5], [2.2, 27], [2.2, -11],
    [5.0, 4], [5.0, 17.5], [5.0, -21], [-5.0, 7], [-5.0, 37], [-5.0, -28], [5.0, 45],
    [12, 24.5], [-17, 22.5]
  ];
  cars.forEach(([x, y], i) => {
    const crossing = Math.abs(y - 23.5) < 2 && Math.abs(x) > 9; // cars in the cross street
    const w = crossing ? 4.5 : 1.9, l = crossing ? 1.9 : 4.5;
    addBox(x, y, w, l, rr(1.4, 1.65), CLS.car);
    boxes[boxes.length - 1].conf = (0.86 + rand() * 0.13).toFixed(2);
    boxes[boxes.length - 1].id = i;
  });

  // Pedestrians on the sidewalks
  [[7.4, 8], [7.9, 9], [-7.2, 15], [-7.6, -6], [7.2, 30], [-3.5, 21.5], [8.4, -16]].forEach(([x, y]) => {
    addBox(x, y, 0.55, 0.55, rr(1.6, 1.85), CLS.ped);
    boxes[boxes.length - 1].conf = (0.78 + rand() * 0.18).toFixed(2);
  });

  // Trees and poles
  for (const side of [-1, 1]) {
    for (let y = -60; y < 70; y += rr(10, 15)) {
      if (y > 15 && y < 33) continue;
      const x = side * 8.2;
      addBox(x, y, 0.35, 0.35, 3.2, CLS.pole);
      spheres.push({ x, y, z: 4.6, r: rr(1.5, 2.2), cls: CLS.veg });
    }
  }

  // Ray-cast a 32-beam spinning sensor
  const SENSOR = { x: 0, y: 0, z: 1.9 };
  const BEAMS = 32;
  const AZ = window.innerWidth < 700 ? 720 : 1100;
  const RANGE = 75;
  const beamEl = [];
  for (let i = 0; i < BEAMS; i++) {
    const t = i / (BEAMS - 1);
    beamEl.push((-25 + 35 * Math.pow(t, 0.75)) * Math.PI / 180); // denser near the horizon
  }

  const px = [], py = [], pz = [], pc = [], pa = [];
  for (let a = 0; a < AZ; a++) {
    const az = (a / AZ) * Math.PI * 2;
    const ca = Math.cos(az), sa = Math.sin(az);
    for (let b = 0; b < BEAMS; b++) {
      const ce = Math.cos(beamEl[b]);
      const dx = ce * sa, dy = ce * ca, dz = Math.sin(beamEl[b]);
      let tBest = RANGE, cls = -1;

      if (dz < 0) { const t = -SENSOR.z / dz; if (t < tBest) { tBest = t; cls = CLS.ground; } }

      for (let k = 0; k < boxes.length; k++) {
        const bx = boxes[k];
        let t0 = 0, t1 = tBest;
        // slab test
        if (Math.abs(dx) < 1e-9) { if (SENSOR.x < bx.x0 || SENSOR.x > bx.x1) continue; }
        else { let ta = (bx.x0 - SENSOR.x) / dx, tb = (bx.x1 - SENSOR.x) / dx; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) continue; }
        if (Math.abs(dy) < 1e-9) { if (SENSOR.y < bx.y0 || SENSOR.y > bx.y1) continue; }
        else { let ta = (bx.y0 - SENSOR.y) / dy, tb = (bx.y1 - SENSOR.y) / dy; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) continue; }
        { let ta = (bx.z0 - SENSOR.z) / dz, tb = (bx.z1 - SENSOR.z) / dz; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) continue; }
        if (t0 < tBest) { tBest = t0; cls = bx.cls; }
      }

      for (let k = 0; k < spheres.length; k++) {
        const s = spheres[k];
        const ox = SENSOR.x - s.x, oy = SENSOR.y - s.y, oz = SENSOR.z - s.z;
        const bq = ox * dx + oy * dy + oz * dz;
        const c = ox * ox + oy * oy + oz * oz - s.r * s.r;
        const disc = bq * bq - c;
        if (disc < 0) continue;
        const t = -bq - Math.sqrt(disc);
        if (t > 0 && t < tBest && rand() > 0.35) { tBest = t; cls = s.cls; } // foliage is porous
      }

      if (cls < 0) continue;
      if (cls === CLS.ground && tBest > 48) continue;
      const n = 1 + (rand() - 0.5) * 0.012; // range noise
      px.push(SENSOR.x + dx * tBest * n);
      py.push(SENSOR.y + dy * tBest * n);
      pz.push(SENSOR.z + dz * tBest * n);
      pc.push(cls);
      pa.push(az);
    }
  }
  const N = px.length;
  const X = Float32Array.from(px), Y = Float32Array.from(py), Z = Float32Array.from(pz);
  const C = Uint8Array.from(pc), A = Float32Array.from(pa);

  // Per-point base colour
  const R = new Uint8Array(N), G = new Uint8Array(N), B = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    let r, g, b;
    const d = Math.hypot(X[i], Y[i]);
    switch (C[i]) {
      case CLS.ground: { const f = Math.max(0.35, 1 - d / 55); r = 91 * f; g = 200 * f; b = 255 * f; break; }
      case CLS.building: { const h = Math.min(1, Z[i] / 18); r = 150 + 100 * h; g = 165 + 85 * h; b = 195 + 60 * h; break; }
      case CLS.car: r = 200; g = 245; b = 96; break;
      case CLS.ped: r = 255; g = 138; b = 91; break;
      case CLS.veg: r = 110; g = 170; b = 120; break;
      default: r = 170; g = 175; b = 185;
    }
    R[i] = r; G[i] = g; B[i] = b;
  }

  // Labelled detections: cars & pedestrians within range
  const dets = boxes.filter((b) => {
    if (b.cls !== CLS.car && b.cls !== CLS.ped) return false;
    const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
    return my > -2 && my < 32 && Math.hypot(mx, my) < 30;
  });
  dets.forEach((b) => { b.labelled = Math.hypot((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2) < 19 || b.cls === CLS.ped; });

  /* ---- rendering ---- */
  let W = 0, H = 0, DPR = 1, img = null, buf32 = null, data = null;
  const BG = (255 << 24) | (13 << 16) | (11 << 8) | 10; // ABGR little-endian → #0a0b0d

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.floor(canvas.clientWidth * DPR);
    H = Math.floor(canvas.clientHeight * DPR);
    canvas.width = W; canvas.height = H;
    img = ctx.createImageData(W, H);
    data = img.data;
    buf32 = new Uint32Array(data.buffer);
  }
  resize();
  window.addEventListener("resize", () => { resize(); if (!running) frame(performance.now()); });

  // Camera
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  const hudFrame = document.getElementById("hud-frame");
  let frameNo = 0;
  const t0 = performance.now();

  function frame(now) {
    const t = (now - t0) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;

    const narrow = W / DPR < 820;
    const yaw = -0.55 + Math.sin(t * 0.06) * 0.5 + mouse.x * 0.35;
    const pitch = 0.42 + mouse.y * -0.08;
    const dist = narrow ? 50 : 32;
    const tx = 0, ty = 9, tz = 0;
    const cx = tx + dist * Math.cos(pitch) * Math.sin(yaw);
    const cy = ty - dist * Math.cos(pitch) * Math.cos(yaw);
    const cz = tz + dist * Math.sin(pitch);

    // camera basis
    let fx = tx - cx, fy = ty - cy, fz = tz - cz;
    const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    let rx = fy, ry = -fx, rz = 0; // cross(f, up)
    const rl = Math.hypot(rx, ry); rx /= rl; ry /= rl;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;

    const F = H * (narrow ? 0.95 : 1.15);
    const ox = W * (narrow ? 0.5 : 0.66), oy = H * (narrow ? 0.24 : 0.36);

    const project = (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const zc = dx * fx + dy * fy + dz * fz;
      if (zc < 0.5) return null;
      return [ox + ((dx * rx + dy * ry + dz * rz) / zc) * F, oy - ((dx * ux + dy * uy + dz * uz) / zc) * F, zc];
    };

    buf32.fill(BG);

    const sweep = (t * Math.PI * 2 * 0.35) % (Math.PI * 2);
    const ps = Math.max(1, Math.round(DPR));
    for (let i = 0; i < N; i++) {
      const dx = X[i] - cx, dy = Y[i] - cy, dz = Z[i] - cz;
      const zc = dx * fx + dy * fy + dz * fz;
      if (zc < 0.5) continue;
      const sx = (ox + ((dx * rx + dy * ry + dz * rz) / zc) * F) | 0;
      const sy = (oy - ((dx * ux + dy * uy + dz * uz) / zc) * F) | 0;
      if (sx < 0 || sy < 0 || sx >= W - 2 || sy >= H - 2) continue;

      let dA = sweep - A[i]; if (dA < 0) dA += Math.PI * 2;
      const k = 0.38 + 0.62 * Math.exp(-dA * 1.4);
      const r = R[i] * k, g = G[i] * k, b = B[i] * k;
      const size = zc < 30 ? ps + 1 : ps;
      for (let yy = 0; yy < size; yy++) {
        let idx = ((sy + yy) * W + sx) * 4;
        for (let xx = 0; xx < size; xx++, idx += 4) {
          data[idx] += r; data[idx + 1] += g; data[idx + 2] += b;
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Ego vehicle outline
    ctx.lineWidth = 1 * DPR;
    drawBox({ x0: -0.95, x1: 0.95, y0: -2.3, y1: 2.2, z0: 0, z1: 1.5 }, "rgba(236,233,226,0.65)", null, project);

    // Detection boxes
    ctx.font = `${10 * DPR}px "JetBrains Mono", monospace`;
    for (const d of dets) {
      const color = d.cls === CLS.car ? "rgba(200,245,96,0.85)" : "rgba(255,138,91,0.9)";
      const label = d.labelled && !narrow ? (d.cls === CLS.car ? "car " : "ped ") + d.conf : null;
      drawBox(d, color, label, project);
    }

    if (hudFrame && (frameNo++ % 6 === 0)) hudFrame.textContent = String(Math.floor(t * 10)).padStart(6, "0");
  }

  function drawBox(b, color, label, project) {
    const c = [
      [b.x0, b.y0, b.z0], [b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x0, b.y1, b.z0],
      [b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]
    ].map((p) => project(p[0], p[1], p[2]));
    if (c.some((p) => !p)) return;
    ctx.strokeStyle = color;
    ctx.beginPath();
    const E = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    for (const [i, j] of E) { ctx.moveTo(c[i][0], c[i][1]); ctx.lineTo(c[j][0], c[j][1]); }
    ctx.stroke();
    if (label) {
      let top = c[4];
      for (let i = 5; i < 8; i++) if (c[i][1] < top[1]) top = c[i];
      const w = ctx.measureText(label).width + 8 * DPR;
      ctx.fillStyle = color;
      ctx.fillRect(top[0], top[1] - 15 * DPR, w, 13 * DPR);
      ctx.fillStyle = "#0a0b0d";
      ctx.fillText(label, top[0] + 4 * DPR, top[1] - 5 * DPR);
    }
  }

  // Only animate while the hero is on screen
  let running = false, rafId = 0;
  const loop = (now) => { frame(now); rafId = requestAnimationFrame(loop); };
  const start = () => { if (!running && !reduceMotion) { running = true; rafId = requestAnimationFrame(loop); } };
  const stop = () => { running = false; cancelAnimationFrame(rafId); };

  let heroVisible = true;
  frame(performance.now());
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((e) => {
      heroVisible = e[0].isIntersecting;
      heroVisible ? start() : stop();
    }, { threshold: 0 }).observe(canvas);
  } else start();
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : heroVisible && start()));
})();
