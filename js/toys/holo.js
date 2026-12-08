// Glass trophies: cards tilt toward the pointer and a foil sheen follows it.
// Also counts up any [data-count-to] number when it scrolls into view.
export default function holo(cards, ctx) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  cards.forEach(card => {
    let raf = 0, next = null;
    const apply = () => {
      raf = 0;
      if (!next) return;
      const {px, py} = next;
      card.style.setProperty('--px', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--py', `${(py * 100).toFixed(1)}%`);
      card.style.setProperty('--rx', `${((.5 - py) * 14).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${((px - .5) * 18).toFixed(2)}deg`);
      card.style.setProperty('--hue', `${(px * 140 + py * 80).toFixed(0)}deg`);
    };
    card.addEventListener('pointermove', event => {
      if (ctx.motion.reduced || !fine.matches) return;
      const r = card.getBoundingClientRect();
      next = {px: (event.clientX - r.left) / r.width, py: (event.clientY - r.top) / r.height};
      card.classList.add('is-tilting');
      if (!raf) raf = requestAnimationFrame(apply);
    });
    card.addEventListener('pointerleave', () => {
      next = null;
      card.classList.remove('is-tilting');
      ['--rx', '--ry'].forEach(p => card.style.setProperty(p, '0deg'));
    });
  });

  const counters = [...document.querySelectorAll('[data-count-to]')];
  const io = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    io.unobserve(entry.target);
    const node = entry.target, to = +node.dataset.countTo;
    if (ctx.motion.reduced) { node.textContent = to.toLocaleString(); return; }
    const start = performance.now(), dur = 1800;
    const tick = now => {
      const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 4);
      node.textContent = Math.round(to * e).toLocaleString();
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), {threshold: .6});
  counters.forEach(c => io.observe(c));
}
