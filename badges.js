// Falling, draggable footer badges. Each badge collides as a row of circles.
(() => {
  const foot = document.querySelector(".foot");
  const list = foot.querySelector(".foot__tags");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const items = [...list.children];
  const BOUNCE = 0.38, FRICTION = 0.35, STEPS = 6;
  let bodies = [], frame = 0, last = 0, still = 0, width = 0, height = 0, started = false, gravity = 1800;

  function circles(b) {
    const half = b.w / 2 - b.rad, n = Math.ceil((2 * half) / (b.rad * 0.6)) + 1;
    const c = Math.cos(b.a), s = Math.sin(b.a);
    return Array.from({ length: n }, (_, i) => {
      const d = -half + (2 * half * i) / (n - 1);
      return { x: b.x + c * d, y: b.y + s * d };
    });
  }

  // Impulse at point (px, py). (nx, ny) points from "other" (or a wall) towards "b".
  function contact(b, other, px, py, nx, ny, depth) {
    const ra = { x: px - b.x, y: py - b.y };
    const rb = other ? { x: px - other.x, y: py - other.y } : { x: 0, y: 0 };
    const oim = other ? other.im : 0, oii = other ? other.ii : 0;
    const rel = () => ({
      x: b.vx - b.va * ra.y - (other ? other.vx - other.va * rb.y : 0),
      y: b.vy + b.va * ra.x - (other ? other.vy + other.va * rb.x : 0),
    });
    const apply = (jx, jy) => {
      b.vx += jx * b.im; b.vy += jy * b.im; b.va += (ra.x * jy - ra.y * jx) * b.ii;
      if (other) { other.vx -= jx * oim; other.vy -= jy * oim; other.va -= (rb.x * jy - rb.y * jx) * oii; }
    };
    const mass = (x, y) => b.im + oim + (ra.x * y - ra.y * x) ** 2 * b.ii + (rb.x * y - rb.y * x) ** 2 * oii;
    let v = rel();
    const vn = v.x * nx + v.y * ny;
    if (vn < 0) {
      const j = (-(1 + (vn < -90 ? BOUNCE : 0)) * vn) / mass(nx, ny);
      apply(j * nx, j * ny);
      v = rel();
      const tx = -ny, ty = nx;
      const jt = Math.max(-FRICTION * j, Math.min(FRICTION * j, -(v.x * tx + v.y * ty) / mass(tx, ty)));
      apply(jt * tx, jt * ty);
    }
    const push = (depth * 0.6) / (b.im + oim);
    b.x += nx * push * b.im; b.y += ny * push * b.im;
    if (other) { other.x -= nx * push * oim; other.y -= ny * push * oim; }
  }

  function step(dt) {
    for (const b of bodies) {
      b.vy += gravity * dt;
      // Gently turn badges upright so their labels stay readable.
      b.va += (Math.cos(b.a) < -0.5 ? 14 : -Math.sin(b.a) * 8) * dt;
      if (b.grab) {
        const c = Math.cos(b.a), s = Math.sin(b.a), g = b.grab;
        const rx = c * g.x - s * g.y, ry = s * g.x + c * g.y;
        const dx = (g.px - b.x - rx) * 18 - (b.vx - b.va * ry), dy = (g.py - b.y - ry) * 18 - (b.vy + b.va * rx);
        const k11 = b.im + b.ii * ry * ry, k12 = -b.ii * rx * ry, k22 = b.im + b.ii * rx * rx, det = k11 * k22 - k12 * k12;
        const jx = (k22 * dx - k12 * dy) / det, jy = (k11 * dy - k12 * dx) / det;
        b.vx += jx * b.im; b.vy += jy * b.im; b.va += (rx * jy - ry * jx) * b.ii;
        b.va *= 0.98;
      }
      const speed = Math.hypot(b.vx, b.vy), cap = 2200;
      if (speed > cap) { b.vx *= cap / speed; b.vy *= cap / speed; }
      b.va = Math.max(-14, Math.min(14, b.va)) * 0.998;
      b.vx *= 0.999;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
    }
    bodies.forEach((b, i) => {
      for (const other of bodies.slice(i + 1)) {
        if (Math.hypot(b.x - other.x, b.y - other.y) > (b.w + other.w) / 2 + 2) continue;
        for (const p of circles(b)) for (const q of circles(other)) {
          const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy), min = b.rad + other.rad;
          if (d > 0 && d < min) contact(b, other, q.x + (dx / d) * other.rad, q.y + (dy / d) * other.rad, dx / d, dy / d, (min - d) / 3);
        }
      }
      for (const p of circles(b)) {
        const r = b.rad;
        if (p.x - r < 0) contact(b, null, p.x - r, p.y, 1, 0, r - p.x);
        if (p.x + r > width) contact(b, null, p.x + r, p.y, -1, 0, p.x + r - width);
        if (p.y - r < 0) contact(b, null, p.x, p.y - r, 0, 1, r - p.y);
        if (p.y + r > height) contact(b, null, p.x, p.y + r, 0, -1, p.y + r - height);
      }
    });
    bodies.forEach(keepInside);
  }

  function keepInside(b) {
    const half = b.w / 2 - b.rad;
    const ex = Math.abs(Math.cos(b.a)) * half + b.rad, ey = Math.abs(Math.sin(b.a)) * half + b.rad;
    if (b.x < ex) { b.x = ex; b.vx = Math.max(b.vx, 0); }
    if (b.x > width - ex) { b.x = width - ex; b.vx = Math.min(b.vx, 0); }
    if (b.y < ey) { b.y = ey; b.vy = Math.max(b.vy, 0); }
    if (b.y > height - ey) { b.y = height - ey; b.vy = Math.min(b.vy, 0); }
  }

  function draw() {
    for (const b of bodies) b.el.style.transform = `translate(${b.x - b.w / 2}px, ${b.y - b.h / 2}px) rotate(${b.a}rad)`;
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30) || 1 / 60;
    last = now;
    for (let i = 0; i < STEPS; i++) step(dt / STEPS);
    draw();
    const calm = bodies.every((b) => !b.grab && Math.hypot(b.vx, b.vy) < 40 && Math.abs(b.va) < 0.3);
    still = calm ? still + dt : 0;
    frame = still < 1.2 ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    still = 0;
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }

  function start() {
    cancelAnimationFrame(frame); frame = 0;
    list.classList.remove("is-physics");
    items.forEach((el) => (el.style.transform = ""));
    const sizes = items.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
    list.classList.add("is-physics");
    width = list.clientWidth;
    height = list.clientHeight;
    gravity = Math.max(1400, width * 1.5);
    const wide = width > 600;
    bodies = items.map((el, i) => {
      const { w, h } = sizes[i], m = (w * h) / 1000, side = i % 2 ? 1 : -1;
      const body = {
        el, w, h, rad: h / 2, im: 1 / m, ii: 12 / (m * (w * w + h * h)),
        x: wide ? (width * (i + 0.5)) / items.length : width / 2 + side * 20,
        y: wide ? h / 2 + (i % 2) * h * 1.2 : h / 2 + i * (h + 8),
        vx: 0, vy: 0, va: 0, a: side * 0.08, grab: null,
      };
      keepInside(body);
      return body;
    });
    draw();
    wake();
  }

  items.forEach((el, i) => {
    const point = (e) => { const o = list.getBoundingClientRect(); return { x: e.clientX - o.left, y: e.clientY - o.top }; };
    el.addEventListener("pointerdown", (e) => {
      const b = bodies[i];
      if (!b) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const p = point(e), c = Math.cos(b.a), s = Math.sin(b.a), dx = p.x - b.x, dy = p.y - b.y;
      b.grab = { x: c * dx + s * dy, y: -s * dx + c * dy, px: p.x, py: p.y };
      wake();
    });
    el.addEventListener("pointermove", (e) => {
      const g = bodies[i]?.grab;
      if (!g) return;
      const p = point(e);
      g.px = Math.max(0, Math.min(width, p.x)); g.py = Math.max(0, Math.min(height, p.y));
      wake();
    });
    const drop = () => { if (bodies[i]) bodies[i].grab = null; wake(); };
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
    el.addEventListener("lostpointercapture", drop);
  });

  list.classList.add("is-waiting");
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    document.fonts.ready.then(() => { started = true; list.classList.remove("is-waiting"); start(); });
  }, { threshold: 0.6 }).observe(list);

  let timer;
  addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (started && list.clientWidth !== width) start(); }, 200);
  });
})();
