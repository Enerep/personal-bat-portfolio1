// Signal Field: needles on springs that turn to face you. A pulse ripples out
// from a click and kicks every needle it passes.
export default function signal(root, ctx) {
  const canvas = root.querySelector('.signal-canvas');
  const countEl = root.querySelector('.signal-count');
  const pulseBtn = root.querySelector('[data-signal-pulse]');
  const g = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, needles = [], pulses = [], pointer = null, raf = 0, last = 0, visible = false, time = 0;

  function build() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const gap = W < 520 ? 20 : 24;
    const cols = Math.floor(W / gap), rows = Math.floor(H / gap);
    const ox = (W - (cols - 1) * gap) / 2, oy = (H - (rows - 1) * gap) / 2;
    const old = needles;
    needles = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = ox + i * gap, y = oy + j * gap;
      const prev = old[needles.length];
      needles.push({x, y, a: prev?.a ?? Math.atan2(H / 2 - y, W / 2 - x), v: 0, e: 0, len: gap * .36});
    }
    countEl.textContent = `Needles: ${needles.length.toLocaleString()}`;
    wake();
  }
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.04, (now - last) / 1000);
    last = now;
    const reduced = ctx.motion.paused;
    if (!reduced) time += dt;
    // Idle: a slow orbiting "ghost" pointer keeps the field alive.
    const target = pointer || {x: W / 2 + Math.cos(time * .5) * W * .3, y: H / 2 + Math.sin(time * .7) * H * .3};
    pulses = pulses.filter(p => p.r < Math.hypot(W, H));
    pulses.forEach(p => { p.r += dt * 520; });
    let energy = 0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    for (const n of needles) {
      const dx = target.x - n.x, dy = target.y - n.y;
      const want = Math.atan2(dy, dx);
      let diff = want - n.a;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      for (const p of pulses) {
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        if (Math.abs(d - p.r) < 14) { n.v += (Math.random() - .5) * 40 * p.k; n.e = 1; }
      }
      if (reduced) { n.a = want; n.v = 0; }
      else {
        n.v += (diff * 60 - n.v * 9) * dt;
        n.a += n.v * dt;
      }
      n.e = Math.max(0, n.e - dt * 1.6);
      energy += Math.abs(n.v) + n.e;
      const dist = Math.hypot(dx, dy);
      const near = Math.max(0, 1 - dist / (Math.min(W, H) * .7));
      const len = n.len * (1 + near * .5 + n.e * .6);
      const c = Math.cos(n.a) * len, s = Math.sin(n.a) * len;
      // Ember near you, cooling to lilac-grey further away.
      const r = Math.round(150 + 105 * near + 100 * n.e), gg = Math.round(130 - 20 * near + 80 * n.e), b = Math.round(190 - 130 * near + 40 * n.e);
      g.strokeStyle = `rgba(${Math.min(255, r)},${Math.min(255, gg)},${Math.min(255, b)},${.35 + near * .6 + n.e * .4})`;
      g.lineWidth = 1.4 + near * 1.2;
      g.beginPath(); g.moveTo(n.x - c * .5, n.y - s * .5); g.lineTo(n.x + c * .5, n.y + s * .5); g.stroke();
    }
    pulses.forEach(p => {
      g.strokeStyle = `rgba(255,138,87,${Math.max(0, .5 - p.r / Math.hypot(W, H) * .5)})`;
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.stroke();
    });
    if (visible && (!reduced || pulses.length || energy > 1)) raf = requestAnimationFrame(frame);
  }
  function pulse(x = W / 2, y = H / 2, k = 1) {
    pulses.push({x, y, r: 0, k});
    wake();
  }
  canvas.addEventListener('pointermove', event => {
    const r = canvas.getBoundingClientRect();
    pointer = {x: event.clientX - r.left, y: event.clientY - r.top};
    wake();
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; wake(); });
  canvas.addEventListener('pointerdown', event => {
    const r = canvas.getBoundingClientRect();
    pulse(event.clientX - r.left, event.clientY - r.top);
  });
  pulseBtn.addEventListener('click', () => pulse(W / 2, H / 2, 1.4));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);
  new ResizeObserver(build).observe(canvas);
  ctx.motion.on(wake);
}
