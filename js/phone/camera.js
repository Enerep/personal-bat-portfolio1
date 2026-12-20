// Camera: the viewfinder is Light Lab's ray-traced glass, live. Drag to turn
// it, pick a form and a light, press the shutter and the frame lands in Photos.
import {h, button, clamp} from './ui.js';

const LIGHTS = {
  ember: ['#ff8a52', '#fb489b'],
  violet: ['#b78cfb', '#64b8fc'],
  ice: ['#61cce9', '#9ba5ff'],
  lime: ['#b7ef6d', '#73e5ae']
};
const FORMS = ['ribbon', 'knot', 'strata'];
const toColor = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255); };
const cap = s => s[0].toUpperCase() + s.slice(1);
const R = Math.PI / 180;

export function mountCamera(win, api) {
  const box = h('div', 'bp-app-in cm');
  box.innerHTML = `
    <div class="cm-top"><span class="cm-live"><i></i>Live glass</span><span class="cm-res"></span></div>
    <div class="cm-view">
      <div class="cm-glow" aria-hidden="true"></div>
      <canvas class="cm-canvas" role="img" aria-label="Viewfinder: a glass form. Drag to turn it."></canvas>
      <div class="cm-grid" aria-hidden="true"></div>
      <p class="cm-hint" aria-hidden="true">Drag to turn the glass</p>
      <p class="cm-none" hidden>This browser can’t run WebGL, so the glass can’t render here.</p>
    </div>
    <div class="cm-modes" role="radiogroup" aria-label="Form">${FORMS.map(f => `<button type="button" role="radio" data-form="${f}" aria-checked="${f === 'knot'}">${f}</button>`).join('')}</div>
    <div class="cm-bar">
      <button class="cm-thumb" type="button" aria-label="Open Photos" data-app="photos"></button>
      <button class="cm-shutter" type="button" aria-label="Take a photo"><i></i></button>
      <button class="cm-light" type="button"><i></i></button>
    </div>
    <div class="cm-flash" aria-hidden="true"></div>`;
  win.append(box);
  const view = box.querySelector('.cm-view'), canvas = box.querySelector('.cm-canvas');
  const modes = box.querySelector('.cm-modes'), shutter = box.querySelector('.cm-shutter');
  const thumb = box.querySelector('.cm-thumb'), lightB = box.querySelector('.cm-light');
  const state = {form: 'knot', light: 'ember', yaw: -18, pitch: 17};
  let renderer = null, raf = 0, active = true, last = 0, dragging = null, idleAt = 0, intro = performance.now(), gone = false;
  let low = false, dirty = true;

  function setLight() {
    const [a, b] = LIGHTS[state.light];
    box.style.setProperty('--c1', a);
    box.style.setProperty('--c2', b);
    lightB.setAttribute('aria-label', `Change the light (now ${state.light})`);
  }
  setLight();
  function setForm(f) {
    state.form = f;
    modes.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.form === f)));
    const i = FORMS.indexOf(f);
    modes.style.setProperty('--x', String(1 - i));
    schedule(true);
  }
  modes.addEventListener('click', e => { const b = e.target.closest('[data-form]'); if (b) setForm(b.dataset.form); });
  modes.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const f = FORMS[(FORMS.indexOf(state.form) + d + FORMS.length) % FORMS.length];
    setForm(f);
    modes.querySelector(`[data-form="${f}"]`).focus();
  });
  setForm('knot');
  lightB.addEventListener('click', () => {
    const keys = Object.keys(LIGHTS);
    state.light = keys[(keys.indexOf(state.light) + 1) % keys.length];
    setLight();
    if (!api.reduced) lightB.animate([{transform: 'rotate(-90deg) scale(.8)'}, {transform: 'none'}], api.spring.BOUNCE);
    schedule(true);
  });

  function draw(scale = 1) {
    if (!renderer) return 0;
    const w = canvas.clientWidth;
    if (!w) return 0;
    const res = Math.max(64, Math.round(Math.min(w * Math.min(devicePixelRatio || 1, 1.5) * scale, scale < 1 ? 420 : 900)));
    const [a, b] = LIGHTS[state.light];
    let yaw = state.yaw;
    if (intro) {
      const t = Math.min(1, (performance.now() - intro) / 1500);
      yaw -= (1 - t) ** 3 * 80;
      if (t >= 1) intro = 0;
    }
    renderer.draw(res, res, {form: FORMS.indexOf(state.form), palette: {primary: toColor(a), secondary: toColor(b), colors: [a, b]}, bend: .57, spectrum: .62, yaw: yaw * R, pitch: state.pitch * R});
    box.querySelector('.cm-res').textContent = `${res} × ${res}`;
    return res;
  }
  // While idle the glass drifts slowly, at 30 frames a second and a lighter
  // resolution; dragging renders every frame; when still, it renders full size.
  const drifting = () => active && !api.reduced && !api.actions.isPaused();
  function loop(t) {
    raf = 0;
    if (!active || gone) return;
    const next = () => { raf = requestAnimationFrame(loop); };
    if (dragging || intro) { draw(.62); low = true; next(); return; }
    const waiting = performance.now() - idleAt < 2600;
    if (drifting() && !waiting) {
      if (t - last > 33) { state.yaw += Math.min(100, t - last) * .006; last = t; draw(.7); low = true; }
      next();
      return;
    }
    if (low || dirty) { draw(1); low = false; dirty = false; }
    last = t;
    if (drifting()) next();
  }
  function schedule(full) {
    if (full) { idleAt = performance.now(); dirty = true; }
    if (!raf && active) raf = requestAnimationFrame(loop);
  }

  // Drag to turn.
  canvas.addEventListener('pointerdown', e => {
    if (e.button || !renderer) return;
    dragging = {x: e.clientX, y: e.clientY, id: e.pointerId};
    canvas.setPointerCapture(e.pointerId);
    view.classList.add('is-touched');
    schedule();
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== dragging.id) return;
    state.yaw += (e.clientX - dragging.x) * .45;
    state.pitch = clamp(state.pitch + (e.clientY - dragging.y) * .35, -35, 50);
    dragging.x = e.clientX; dragging.y = e.clientY;
    schedule();
  });
  const end = e => { if (dragging && e.pointerId === dragging.id) { dragging = null; idleAt = performance.now(); schedule(true); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', e => {
    const k = {ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -6], ArrowDown: [0, 6]}[e.key];
    if (!k) return;
    e.preventDefault();
    state.yaw += k[0]; state.pitch = clamp(state.pitch + k[1], -35, 50);
    schedule(true);
  });
  canvas.tabIndex = 0;

  // The shutter: render a full frame, keep it, fly it into the thumbnail.
  shutter.addEventListener('click', () => {
    if (!renderer) return;
    const res = draw(1.25);
    let src = '';
    try { src = canvas.toDataURL('image/jpeg', .9); } catch { return; }
    const flash = box.querySelector('.cm-flash');
    if (!api.reduced) {
      flash.animate([{opacity: .9}, {opacity: 0}], {duration: 420, easing: 'ease-out'});
      shutter.animate([{transform: 'scale(.86)'}, {transform: 'none'}], api.spring.BOUNCE);
      const from = canvas.getBoundingClientRect(), to = thumb.getBoundingClientRect(), base = box.getBoundingClientRect();
      const fly = h('img', 'cm-fly');
      fly.src = src; fly.alt = '';
      Object.assign(fly.style, {left: `${from.left - base.left}px`, top: `${from.top - base.top}px`, width: `${from.width}px`, height: `${from.height}px`});
      box.append(fly);
      const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
      fly.animate([{transform: 'none', borderRadius: '4px'}, {transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})`, borderRadius: `${from.width * .4}px`}], {...api.spring.SNAP, delay: 120, fill: 'both'}).finished.then(() => fly.remove());
    }
    setTimeout(() => { thumb.style.backgroundImage = `url(${src})`; thumb.classList.add('has-photo'); }, api.reduced ? 0 : 420);
    api.addPhoto({src, w: res, h: res, title: `${cap(state.form)} in ${state.light} light`, text: 'Shot on this phone. Rendered when you pressed the shutter.'});
    api.say('Saved to Photos', {icon: `<i style="background:${LIGHTS[state.light][0]}"></i>`, ms: 1400});
  });

  import('../../light-lab/renderer.js').then(m => {
    if (gone) return;
    renderer = m.createGlassRenderer(canvas);
    if (!renderer) { box.querySelector('.cm-none').hidden = false; shutter.disabled = true; view.classList.add('is-none'); return; }
    view.classList.add('is-live');
    intro = performance.now();
    schedule(true);
  }).catch(() => { box.querySelector('.cm-none').hidden = false; shutter.disabled = true; });

  return {
    pause() { active = false; cancelAnimationFrame(raf); raf = 0; },
    resume() { active = true; schedule(true); },
    destroy() {
      gone = true; active = false; cancelAnimationFrame(raf);
      canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
