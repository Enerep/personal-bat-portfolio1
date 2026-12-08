// Light Lab, inline: the studio's own ray-traced glass shader, drawn on demand.
import {createGlassRenderer} from '../../light-lab/renderer.js';

const LIGHTS = {
  violet: ['#b78cfb', '#64b8fc'],
  ice: ['#61cce9', '#9ba5ff'],
  ember: ['#ff8a52', '#fb489b'],
  lime: ['#b7ef6d', '#73e5ae']
};
const FORMS = ['ribbon', 'knot', 'strata'];
const toColor = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(v => v / 255); };
const R = Math.PI / 180;

export default function lightlab(root, ctx) {
  const stage = root.querySelector('.lab-stage');
  const canvas = root.querySelector('.lab-canvas');
  const open = root.querySelector('[data-lab-open]');
  const state = {form: 'knot', light: 'ember', yaw: -18, pitch: 17, bend: 57, spectrum: 62};
  root.querySelectorAll('[data-form]').forEach(b => { if (b.getAttribute('aria-checked') === 'true') state.form = b.dataset.form; });
  root.querySelectorAll('[data-light]').forEach(b => { if (b.getAttribute('aria-checked') === 'true') state.light = b.dataset.light; });

  const renderer = createGlassRenderer(canvas);
  let raf = 0, shown = false, intro = null;

  function link() {
    const p = new URLSearchParams({form: state.form, light: state.light, yaw: Math.round(state.yaw), pitch: Math.round(state.pitch)});
    open.href = `light-lab/?${p}`;
    const recipe = root.querySelector('[data-lab-recipe]');
    const deg = v => `${Math.round(v) < 0 ? '−' : ''}${Math.abs(Math.round(v))}°`;
    if (recipe) recipe.textContent = `${state.form[0].toUpperCase() + state.form.slice(1)} · ${state.light} · turned ${deg(state.yaw)} · tilted ${deg(state.pitch)}`;
  }
  function draw() {
    raf = 0;
    if (!renderer) return;
    const w = stage.clientWidth;
    if (!w) return;
    const res = Math.max(4, Math.round(w * Math.min(1.25, devicePixelRatio || 1, 760 / w)));
    const [a, b] = LIGHTS[state.light];
    let yaw = state.yaw;
    if (intro) {
      const t = Math.min(1, (performance.now() - intro) / 1600);
      yaw -= (1 - t) ** 3 * 70;
      if (t < 1) schedule(); else intro = null;
    }
    renderer.draw(res, Math.round(res * .75), {form: FORMS.indexOf(state.form), palette: {primary: toColor(a), secondary: toColor(b), colors: [a, b]}, bend: state.bend / 100, spectrum: state.spectrum / 100, yaw: yaw * R, pitch: state.pitch * R});
    if (!shown) { shown = true; stage.classList.add('is-live'); }
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };

  function group(attr) {
    const buttons = [...root.querySelectorAll(`[data-${attr}]`)];
    buttons.forEach(b => b.addEventListener('click', () => {
      buttons.forEach(x => x.setAttribute('aria-checked', String(x === b)));
      state[attr] = b.dataset[attr];
      link();
      schedule();
    }));
  }
  group('form');
  group('light');

  // Drag to turn the sculpture.
  let drag = null;
  stage.addEventListener('pointerdown', event => {
    if (!renderer) return;
    drag = {x: event.clientX, y: event.clientY, yaw: state.yaw, pitch: state.pitch};
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
  });
  stage.addEventListener('pointermove', event => {
    if (!drag) return;
    state.yaw = ((drag.yaw + (event.clientX - drag.x) * .45 + 540) % 360) - 180;
    state.pitch = Math.max(-44, Math.min(44, drag.pitch + (event.clientY - drag.y) * .3));
    link();
    schedule();
  });
  const end = () => { if (!drag) return; drag = null; stage.classList.remove('is-dragging'); link(); };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('keydown', event => {
    const d = {ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -6], ArrowDown: [0, 6]}[event.key];
    if (!d || !renderer) return;
    event.preventDefault();
    state.yaw = ((state.yaw + d[0] + 540) % 360) - 180;
    state.pitch = Math.max(-44, Math.min(44, state.pitch + d[1]));
    link();
    schedule();
  });
  if (renderer) {
    stage.tabIndex = 0;
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', 'A glass sculpture. Drag, or use the arrow keys, to turn it.');
    if (!ctx.motion.reduced) intro = performance.now();
  } else root.classList.add('no-gl');
  new ResizeObserver(schedule).observe(stage);
  link();
  schedule();
}
