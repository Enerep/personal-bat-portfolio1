(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const sections = [...document.querySelectorAll('main section[data-world]')];
  const cover = document.getElementById('home');
  const previews = [...cover.querySelectorAll('[data-preview]')].map(link => {
    const section = document.getElementById(link.hash.slice(1));
    return {link, id: section.id, name: link.querySelector('strong').textContent, progress: Number(section.dataset.world)};
  });
  const stage = cover.querySelector('.sculpture-stage');
  const surface = stage.querySelector('.sculpture-surface');
  const dial = document.getElementById('sculpture-dial');
  const bat = cover.querySelector('.signature-bat');
  const parallaxArt = [...document.querySelectorAll('[data-parallax]')];
  const world = window.PortfolioWorld;
  const canvas = document.getElementById('world-canvas');
  const motionButton = document.getElementById('motion-toggle');
  let userPaused = false;
  let paused = reduced.matches;
  let frame = 0;
  let geometry = [];
  let previewProgress = Number(cover.dataset.world);
  let previewIndex = -1;
  try { userPaused = localStorage.getItem('bat-motion-paused-v2') === 'true'; } catch (_) { /* Optional local preference. */ }
  paused = reduced.matches || userPaused;
  if (canvas && world?.init(canvas)) document.querySelector('.world')?.classList.add('has-webgl');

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
    // The cover previews the linked project, then hands the camera back to the scroll position.
    const focus = scrollY + window.innerHeight * 0.18;
    const next = geometry.findIndex(section => section.top > focus);
    const current = geometry[next === -1 ? geometry.length - 1 : Math.max(0, next - 1)];
    const following = geometry[next] || current;
    if (current) {
      root.dataset.chapter = current.element.id;
      const onCover = current.element === cover;
      const start = onCover ? previewProgress : current.progress;
      const position = onCover ? scrollY : focus;
      const end = onCover ? following.top - window.innerHeight * 0.18 : following.top;
      const t = Math.min(1, Math.max(0, (position - current.top) / Math.max(1, end - current.top)));
      // Keep a selected sculpture intact while its controls are still on screen.
      const blend = onCover ? Math.max(0, (t - .64) / .36) : t;
      if (!paused) world?.setProgress(start + (following.progress - start) * blend);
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
  function previewProject(position) {
    const value = Math.max(0, Math.min(previews.length - 1, position));
    const nearest = Math.round(value);
    const lower = Math.floor(value);
    const upper = Math.ceil(value);
    const project = previews[nearest];
    previewProgress = previews[lower].progress + (previews[upper].progress - previews[lower].progress) * (value - lower);
    if (nearest !== previewIndex) {
      previewIndex = nearest;
      root.dataset.preview = project.id;
      previews.forEach(({link}, index) => link.classList.toggle('is-previewed', index === nearest));
      dial.value = String(nearest);
      dial.setAttribute('aria-valuetext', project.name);
      // An explicit choice displays a still frame even when ambient motion is paused.
      if (paused) world?.setProgress(project.progress);
    }
    schedule();
  }
  function releaseBat() {
    if (!paused) bat.classList.add('in-flight');
  }
  bat.addEventListener('animationend', () => bat.classList.remove('in-flight'));
  previews.forEach(({link}, index) => {
    link.addEventListener('pointerenter', () => { if (fine.matches) previewProject(index); });
    link.addEventListener('focus', () => previewProject(index));
  });
  dial.addEventListener('input', () => previewProject(dial.valueAsNumber));
  dial.addEventListener('change', releaseBat);

  let drag = null;
  surface.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, start: previewIndex, width: surface.clientWidth};
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const distance = (event.clientX - drag.x) / Math.max(1, drag.width * .42);
    previewProject(drag.start + distance);
  });
  surface.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (previewIndex !== drag.start) releaseBat();
    drag = null;
    previewProject(previewIndex);
  });
  surface.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    // Vertical touch scrolling cancels the drag and restores the original scene.
    previewProject(drag.start);
    drag = null;
  });
  dial.max = String(previews.length - 1);
  previewProject(0);
  stage.hidden = false;
  dial.closest('label').hidden = false;
  const applyMotion = () => {
    paused = userPaused || reduced.matches;
    if (paused) bat.classList.remove('in-flight');
    root.classList.toggle('motion-paused', paused);
    motionButton.setAttribute('aria-pressed', String(paused));
    motionButton.disabled = reduced.matches;
    motionButton.setAttribute('aria-label', reduced.matches ? 'Reduced motion follows your device setting' : paused ? 'Resume animation' : 'Pause animation');
    motionButton.querySelector('.motion-label').textContent = reduced.matches ? 'Reduced motion' : paused ? 'Motion off' : 'Motion on';
    motionButton.querySelector('.motion-icon').textContent = paused ? '▷' : 'Ⅱ';
    world?.setPaused(paused);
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
    world?.setPointer(pointerX, pointerY);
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
