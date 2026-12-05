(() => {
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.glass-glint').forEach(surface => {
    let bounds;
    surface.addEventListener('pointerenter', () => {
      bounds = finePointer.matches ? surface.getBoundingClientRect() : null;
    });
    surface.addEventListener('pointermove', event => {
      if (!bounds || reduced.matches || document.documentElement.classList.contains('motion-paused')) return;
      surface.style.setProperty('--glint-x', `${event.clientX - bounds.left}px`);
      surface.style.setProperty('--glint-y', `${event.clientY - bounds.top}px`);
    });
    surface.addEventListener('pointerleave', () => {
      bounds = null;
      surface.style.removeProperty('--glint-x');
      surface.style.removeProperty('--glint-y');
    });
  });
})();
