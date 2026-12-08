// A stack of certificates: flick the top one away, or use the arrow keys.
export default function deck(root, ctx) {
  const cards = [...root.querySelectorAll('.deck-card')];
  const count = document.querySelector('.deck-count');
  const box = document.querySelector('.lightbox');
  const boxImg = box?.querySelector('img');
  let order = cards.map((_, i) => i);
  let drag = null, opener = null;

  function layout() {
    order.forEach((ci, k) => {
      const c = cards[ci];
      c.style.setProperty('--k', k);
      c.style.zIndex = String(cards.length - k);
      c.setAttribute('aria-hidden', String(k !== 0));
      c.classList.toggle('is-top', k === 0);
    });
    const top = cards[order[0]];
    if (count) count.textContent = `${cards.indexOf(top) + 1} of ${cards.length} · ${top.dataset.title}`;
  }
  function next(dir = 1, fling = null) {
    const top = cards[order[0]];
    if (dir > 0) {
      top.classList.add('is-flung');
      top.style.setProperty('--fx', `${fling?.x ?? 140}%`);
      top.style.setProperty('--fy', `${fling?.y ?? -10}%`);
      top.style.setProperty('--fr', `${fling?.r ?? 18}deg`);
      setTimeout(() => {
        top.classList.remove('is-flung');
        order = [...order.slice(1), order[0]];
        layout();
      }, ctx.motion.reduced ? 0 : 280);
    } else {
      order = [order.at(-1), ...order.slice(0, -1)];
      layout();
    }
  }
  function show(card) {
    if (!box) return;
    const img = card.querySelector('img');
    boxImg.src = img.currentSrc || img.src;
    boxImg.alt = img.alt;
    opener = document.activeElement;
    box.hidden = false;
    box.querySelector('.lightbox-close').focus();
  }
  function hide() { if (!box || box.hidden) return; box.hidden = true; opener?.focus?.(); }
  if (box && !box.dataset.ready) {
    box.dataset.ready = '1';
    box.addEventListener('click', event => { if (event.target !== boxImg) hide(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  }

  root.addEventListener('pointerdown', event => {
    const card = event.target.closest('.deck-card.is-top');
    if (!card) return;
    drag = {card, x: event.clientX, y: event.clientY, t: performance.now(), moved: false};
    card.setPointerCapture(event.pointerId);
    card.classList.add('is-dragging');
  });
  root.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    drag.dx = dx; drag.dy = dy;
    drag.card.style.setProperty('--dx', `${dx}px`);
    drag.card.style.setProperty('--dy', `${dy}px`);
    drag.card.style.setProperty('--dr', `${dx * .06}deg`);
  });
  const end = () => {
    if (!drag) return;
    const {card, moved, dx = 0, dy = 0, t} = drag;
    drag = null;
    card.classList.remove('is-dragging');
    card.style.removeProperty('--dx'); card.style.removeProperty('--dy'); card.style.removeProperty('--dr');
    if (!moved) { show(card); return; }
    const v = Math.abs(dx) / Math.max(1, performance.now() - t);
    if (Math.abs(dx) > 90 || v > .6) next(1, {x: Math.sign(dx || 1) * 150, y: dy / 4, r: Math.sign(dx || 1) * 24});
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); next(1); }
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); next(-1); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(cards[order[0]]); }
  });
  cards.forEach(c => c.querySelector('img')?.setAttribute('draggable', 'false'));
  layout();
}
