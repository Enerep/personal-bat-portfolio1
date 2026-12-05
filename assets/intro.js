import {createGlassRenderer} from '../light-lab/renderer.js?v=glassmark';

const figure = document.querySelector('.glassmark');
const art = figure.querySelector('.glassmark-art');
const canvas = figure.querySelector('.glassmark-canvas');
const toggle = figure.querySelector('.glassmark-toggle');
const label = toggle.querySelector('[data-glassmark-label]');
const hint = figure.querySelector('.glassmark-hint');
const routes = document.getElementById(toggle.getAttribute('aria-controls'));
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const restingYaw = -.16;
const restingPitch = .047;
// The two WebP stills use these same optics and resting angles.
const scene = {
  form: 0,
  palette: {primary: [.72, .57, .98], secondary: [.70, .76, .98]},
  bend: .69,
  spectrum: .83,
  yaw: restingYaw,
  pitch: restingPitch,
  split: 0,
  sweep: 3.4,
  focus: 0
};

let isOpen = false;
let drag = null;
let targetSplit = 0;
let targetYaw = restingYaw;
let targetPitch = restingPitch;
let hoveredPiece = 0;
let focusedPiece = 0;
let renderer = null;
let attempted = false;
let visible = false;
let introduced = false;
let interacted = false;
let sweeping = false;
let sweepStart = 0;
let frame = 0;
let lastFrame = 0;

const motionOff = () => reduced.matches || root.classList.contains('motion-paused');
const clamp = value => Math.max(0, Math.min(1, value));

function requestDraw() {
  if (!frame && visible && !document.hidden && !motionOff() && (!attempted || renderer)) {
    frame = requestAnimationFrame(draw);
  }
}

function draw(now) {
  frame = 0;
  if (!visible || document.hidden || motionOff()) return;
  if (!attempted) {
    attempted = true;
    renderer = createGlassRenderer(canvas, {mark: true});
  }
  if (!renderer) return;

  const elapsed = now - lastFrame;
  if (elapsed < 31) {
    requestDraw();
    return;
  }
  lastFrame = now;
  const ease = 1 - Math.exp(-Math.min(elapsed, 64) / 90);
  const follow = (value, target) => Math.abs(value - target) < .003 ? target : value + (target - value) * ease;
  scene.split = follow(scene.split, targetSplit);
  scene.yaw = follow(scene.yaw, targetYaw);
  scene.pitch = follow(scene.pitch, targetPitch);
  scene.focus = hoveredPiece || focusedPiece;

  if (sweeping && !sweepStart) sweepStart = now;
  const progress = sweeping ? clamp((now - sweepStart) / 920) : 1;
  sweeping = progress < 1;
  scene.sweep = -3.4 + progress * 6.8;
  const settling = sweeping || scene.split !== targetSplit || scene.yaw !== targetYaw || scene.pitch !== targetPitch;
  const atRest = !settling && !drag && !scene.focus && scene.yaw === restingYaw && scene.pitch === restingPitch;
  if (atRest) {
    figure.classList.remove('is-live');
    return;
  }

  const width = Math.round(Math.min(480, art.clientWidth * 1.13) / 5) * 5;
  if (!width) return;
  const bow = Math.sin(progress * Math.PI) * .15;
  renderer.draw(width, width * .8, {...scene, yaw: scene.yaw + bow});
  figure.classList.add('is-live');
  if (settling) requestDraw();
}

function markInteracted() {
  interacted = true;
  sweeping = false;
}

function setOpen(open) {
  markInteracted();
  isOpen = open;
  targetSplit = Number(open);
  if (!open && routes.contains(document.activeElement)) toggle.focus({preventScroll: true});
  routes.inert = !open;
  figure.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  label.textContent = open ? 'Reassemble' : 'Split the glass';
  hint.textContent = open ? 'Pick a project' : 'Drag the mark';
  requestDraw();
}

function clearDrag() {
  drag = null;
  figure.classList.remove('is-dragging');
  targetSplit = Number(isOpen);
  requestDraw();
}

art.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  markInteracted();
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY, active: false};
});
art.addEventListener('pointermove', event => {
  if (drag?.id === event.pointerId) {
    const distance = Math.abs(event.clientX - drag.x);
    if (!drag.active) {
      const vertical = Math.abs(event.clientY - drag.y);
      if (vertical > 9 && vertical > distance) {
        clearDrag();
        return;
      }
      if (distance < 7 || distance < vertical) return;
      drag.active = true;
      art.setPointerCapture(event.pointerId);
      figure.classList.add('is-dragging');
    }
    const separation = clamp(distance / (art.clientWidth * .31));
    targetSplit = isOpen ? 1 - separation : separation;
    requestDraw();
    return;
  }
  if (event.pointerType !== 'mouse' || motionOff()) return;
  markInteracted();
  const bounds = art.getBoundingClientRect();
  targetYaw = restingYaw + ((event.clientX - bounds.left) / bounds.width - .5) * .52;
  targetPitch = restingPitch + ((event.clientY - bounds.top) / bounds.height - .5) * .32;
  requestDraw();
});
art.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  const changed = !drag.active || Math.abs(targetSplit - Number(isOpen)) > .36;
  clearDrag();
  if (changed) setOpen(!isOpen);
});
art.addEventListener('pointerleave', () => {
  if (drag && !drag.active) clearDrag();
  targetYaw = restingYaw;
  targetPitch = restingPitch;
  requestDraw();
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  art.addEventListener(type, event => { if (drag?.id === event.pointerId) clearDrag(); });
}

toggle.addEventListener('click', () => {
  clearDrag();
  setOpen(!isOpen);
});
routes.querySelectorAll('a').forEach((link, index) => {
  link.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') hoveredPiece = index + 1;
    requestDraw();
  });
  link.addEventListener('pointerleave', () => {
    hoveredPiece = 0;
    requestDraw();
  });
  link.addEventListener('focus', () => {
    focusedPiece = index + 1;
    requestDraw();
  });
  link.addEventListener('blur', () => {
    focusedPiece = 0;
    requestDraw();
  });
});

function releaseFrame() {
  cancelAnimationFrame(frame);
  frame = 0;
  sweeping = false;
  figure.classList.remove('is-live');
  scene.split = Number(isOpen);
  scene.yaw = targetYaw = restingYaw;
  scene.pitch = targetPitch = restingPitch;
}

document.addEventListener('portfolio-motionchange', () => {
  if (motionOff()) releaseFrame();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseFrame();
});
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  renderer = null;
  releaseFrame();
});
canvas.addEventListener('webglcontextrestored', () => { attempted = false; });

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) {
      releaseFrame();
      return;
    }
    if (introduced) return;
    introduced = true;
    const lightUp = () => {
      if (!interacted && visible && !motionOff() && !document.hidden) {
        sweeping = true;
        requestDraw();
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(lightUp, {timeout: 500});
    else setTimeout(lightUp, 140);
  }).observe(art);
} else {
  visible = true;
}

hint.textContent = 'Drag the mark';
toggle.hidden = false;
figure.classList.add('is-interactive');
