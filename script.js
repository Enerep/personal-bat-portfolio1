(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const sections = [...document.querySelectorAll('main section[data-world]')];
  const cover = document.getElementById('home');
  const parallaxArt = [...document.querySelectorAll('[data-parallax]')];
  const world = window.PortfolioWorld;
  const canvas = document.getElementById('world-canvas');
  const motionButton = document.getElementById('motion-toggle');
  let userPaused = false;
  let paused = reduced.matches;
  let frame = 0;
  let geometry = [];
  let landscapeVisible = false;
  let landscapeAttempted = false;
  try { userPaused = localStorage.getItem('bat-motion-paused-v2') === 'true'; } catch (_) { /* Optional local preference. */ }

  const measure = () => {
    geometry = sections.map(section => ({element: section, top: section.getBoundingClientRect().top + window.scrollY, progress: Number(section.dataset.world)}));
    schedule();
  };
  const update = () => {
    frame = 0;
    const scrollY = window.scrollY;
    root.classList.toggle('is-scrolled', scrollY > 80);
    const range = Math.max(1, root.scrollHeight - window.innerHeight);
    root.style.setProperty('--progress', Math.min(1, Math.max(0, scrollY / range)).toFixed(5));
    const nearProjects = scrollY + window.innerHeight * .28 >= cover.offsetHeight;
    const landscapeEntering = nearProjects && !landscapeVisible;
    if (nearProjects !== landscapeVisible) {
      landscapeVisible = nearProjects;
      if (landscapeEntering && !landscapeAttempted) {
        landscapeAttempted = true;
        world?.init(canvas);
      }
      world?.setPaused(paused || !landscapeVisible);
    }
    root.classList.toggle('beyond-cover', scrollY >= cover.offsetHeight - 48);

    const focus = scrollY + window.innerHeight * .18;
    const next = geometry.findIndex(section => section.top > focus);
    const current = geometry[next === -1 ? geometry.length - 1 : Math.max(0, next - 1)];
    const following = geometry[next] || current;
    if (current) {
      root.dataset.chapter = current.element.id;
      if (landscapeVisible && (!paused || landscapeEntering)) {
        const blend = Math.min(1, Math.max(0, (focus - current.top) / Math.max(1, following.top - current.top)));
        world?.setProgress(current.progress + (following.progress - current.progress) * blend);
      }
    }
    if (!paused) {
      parallaxArt.forEach(art => {
        const bounds = art.getBoundingClientRect();
        if (bounds.bottom < 0 || bounds.top > window.innerHeight) return;
        const shift = (window.innerHeight * 0.5 - bounds.top - bounds.height * 0.5) * Number(art.dataset.parallax);
        art.style.setProperty('--art-y', `${shift.toFixed(1)}px`);
      });
    }
  };
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  const applyMotion = () => {
    paused = userPaused || reduced.matches;
    root.classList.toggle('motion-paused', paused);
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.disabled = reduced.matches;
    motionButton.setAttribute('aria-label', reduced.matches ? 'Reduced motion follows your device setting' : paused ? 'Resume animation' : 'Pause animation');
    motionButton.querySelector('.motion-label').textContent = reduced.matches ? 'Reduced motion' : paused ? 'Motion off' : 'Motion on';
    motionButton.querySelector('.motion-icon').textContent = paused ? '▷' : 'Ⅱ';
    world?.setPaused(paused || !landscapeVisible);
    document.dispatchEvent(new Event('portfolio-motionchange'));
    if (paused) parallaxArt.forEach(art => { art.style.removeProperty('--art-y'); art.style.removeProperty('--art-x'); });
    schedule();
  };
  motionButton.addEventListener('click', () => {
    userPaused = !userPaused;
    try { localStorage.setItem('bat-motion-paused-v2', String(userPaused)); } catch (_) { /* Storage is optional. */ }
    applyMotion();
  });
  reduced.addEventListener('change', applyMotion);
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', measure, {passive: true});
  window.addEventListener('pointermove', event => {
    if (paused || !fine.matches) return;
    const pointerX = event.clientX / window.innerWidth * 2 - 1;
    const pointerY = event.clientY / window.innerHeight * 2 - 1;
    if (landscapeVisible) world?.setPointer(pointerX, pointerY);
    parallaxArt.forEach(art => {
      const bounds = art.getBoundingClientRect();
      if (bounds.bottom > 0 && bounds.top < window.innerHeight) art.style.setProperty('--art-x', `${(pointerX * 8).toFixed(1)}px`);
    });
  }, {passive: true});
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible'); observer.unobserve(entry.target);
    }), {threshold: 0.09, rootMargin: '0px 0px -25px 0px'});
    document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
    root.classList.add('reveal-ready');
  }
  const indexDialog = document.getElementById('index-dialog');
  document.querySelector('[data-open-index]').addEventListener('click', event => {
    if (!indexDialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    indexDialog.showModal();
  });
  indexDialog.querySelector('[data-close-dialog]').addEventListener('click', () => indexDialog.close());
  indexDialog.addEventListener('click', event => {
    if (event.target.closest('a')) {
      indexDialog.close();
    } else if (event.target === indexDialog) {
      const bounds = indexDialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) indexDialog.close();
    }
  });
  const email = document.getElementById('email-address');
  const copyEmail = document.getElementById('copy-email');
  const copyStatus = document.getElementById('copy-status');
  copyEmail.hidden = false;
  copyEmail.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email.textContent);
      copyStatus.textContent = 'Email copied.';
    } catch {
      const selection = window.getSelection();
      selection?.selectAllChildren(email);
      copyStatus.textContent = 'Select and copy the address above.';
    }
  });
  const geneCopy = {
    APOE: 'Follow a gene to its protein, related findings, and original studies.',
    TREM2: 'Explore source-linked findings with the study context and limitations attached.',
    ABCA1: 'Trace connections across genes, proteins, and pathways in the evidence explorer.'
  };
  document.querySelectorAll('[data-gene]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-gene]').forEach(node => { const selected = node === button; node.classList.toggle('active', selected); node.setAttribute('aria-pressed', String(selected)); });
    const description = document.getElementById('gene-description');
    const strong = document.createElement('strong'); strong.textContent = button.dataset.gene;
    description.replaceChildren(strong, document.createTextNode(` · ${geneCopy[button.dataset.gene]}`));
  }));
  let proofRun = 0;
  document.getElementById('run-proof').addEventListener('click', async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    const id = ++proofRun;
    const lines = [...document.querySelectorAll('[data-check]')];
    const status = document.getElementById('proof-status');
    button.disabled = true;
    button.firstChild.textContent = 'Playing example ';
    lines.forEach(line => { line.classList.remove('passed','running'); line.querySelector('.check-symbol').textContent = '○'; line.querySelector('.check-result').textContent = 'READY'; });
    status.textContent = 'Example verification in progress…';
    for (const line of lines) {
      if (id !== proofRun) return;
      line.classList.add('running'); line.querySelector('.check-symbol').textContent = '◌'; line.querySelector('.check-result').textContent = 'RUN';
      if (!paused) await new Promise(resolve => setTimeout(resolve, 620));
      line.classList.remove('running'); line.classList.add('passed'); line.querySelector('.check-symbol').textContent = '✓'; line.querySelector('.check-result').textContent = 'PASS';
    }
    status.textContent = 'Example complete. Checks, screenshots, and logs—kept together.';
    button.disabled = false;
    button.firstChild.textContent = 'Replay example ';
  });
  applyMotion();
  measure();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    sections.forEach(section => observer.observe(section));
  } else {
    document.querySelector('.record-disclosure').addEventListener('toggle', measure);
  }
  document.fonts?.ready.then(measure);
  window.addEventListener('load', measure, {once:true});
})();
