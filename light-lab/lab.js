import {createFlatRenderer, createGlassRenderer} from './renderer.js';

const forms = ['ribbon', 'knot', 'strata'];
const lights = {
  violet: {colors: ['#b78cfb', '#64b8fc'], accent: '#dfc6ff'},
  ice: {colors: ['#61cce9', '#9ba5ff'], accent: '#c0f3ff'},
  ember: {colors: ['#ff8a52', '#fb489b'], accent: '#ffc4a9'},
  lime: {colors: ['#b7ef6d', '#73e5ae'], accent: '#d6fa9d'}
};
const defaults = {form: 'ribbon', light: 'violet', bend: 57, spectrum: 62, yaw: -18, pitch: 17};
const bounds = {bend: [0, 100], spectrum: [0, 100], yaw: [-180, 180], pitch: [-44, 44]};
const radians = Math.PI / 180;

function clamp(number, min, max) {
  return Math.min(max, Math.max(min, number));
}

function toColor(hex) {
  const rgb = Number.parseInt(hex.slice(1), 16);
  return [rgb >> 16, (rgb >> 8) & 255, rgb & 255].map(value => value / 255);
}

Object.values(lights).forEach(light => {
  light.primary = toColor(light.colors[0]);
  light.secondary = toColor(light.colors[1]);
});

function readRecipe(query) {
  const state = {...defaults};
  const form = query.get('form');
  const light = query.get('light');
  if (forms.includes(form)) state.form = form;
  if (Object.hasOwn(lights, light)) state.light = light;
  for (const [name, limits] of Object.entries(bounds)) {
    const raw = query.get(name);
    const value = Number(raw);
    if (raw?.trim() && Number.isFinite(value)) state[name] = clamp(Math.round(value), ...limits);
  }
  return state;
}

const state = readRecipe(new URLSearchParams(location.search));
const artboard = document.getElementById('sculpture');
const artworkTitle = document.getElementById('artwork-title');
const help = document.getElementById('artwork-help');
const controls = document.getElementById('lab-controls');
const actions = document.getElementById('lab-actions');
const webgl = document.getElementById('scene-webgl');
const flat = document.getElementById('scene-flat');
const still = artboard.querySelector('img');
const save = document.getElementById('save-print');
const status = document.getElementById('lab-status');
const motions = matchMedia('(prefers-reduced-motion: reduce)');
const ranges = controls.querySelectorAll('input[type="range"]');
let renderer;
let frame;
let addressTimer;
let statusTimer;
let drag;

function recipeURL() {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  for (const [key, value] of Object.entries(state)) {
    if (value !== defaults[key]) url.searchParams.set(key, value);
  }
  return url;
}

function commitRecipe() {
  clearTimeout(addressTimer);
  addressTimer = setTimeout(() => {
    const next = recipeURL();
    if (next.search !== location.search) history.replaceState(null, '', next.pathname + next.search + location.hash);
  }, 180);
}

function announce(message) {
  clearTimeout(statusTimer);
  status.textContent = message;
  statusTimer = setTimeout(() => { status.textContent = ''; }, 5500);
}

function renderState() {
  return {
    form: forms.indexOf(state.form),
    palette: lights[state.light],
    bend: state.bend / 100,
    spectrum: state.spectrum / 100,
    yaw: state.yaw * radians,
    pitch: state.pitch * radians
  };
}

function draw() {
  frame = undefined;
  if (!renderer) return;
  const width = artboard.clientWidth;
  if (!width) return;
  const limit = Math.min(1.28, (devicePixelRatio || 1), 920 / width);
  const resolution = Math.max(4, Math.round(width * limit));
  renderer.draw(resolution, Math.round(resolution * .75), renderState());
}

function scheduleDraw() {
  if (frame === undefined) frame = requestAnimationFrame(draw);
}

function selectRenderer(next) {
  renderer = next;
  if (!renderer) {
    still.hidden = false;
    webgl.hidden = true;
    flat.hidden = true;
    help.hidden = true;
    actions.hidden = true;
    controls.hidden = true;
    artboard.tabIndex = -1;
    artboard.removeAttribute('data-ready');
    status.textContent = 'This browser can show the finished artwork. The studio needs a canvas to edit it.';
    return;
  }
  draw();
  webgl.hidden = renderer.canvas !== webgl;
  flat.hidden = renderer.canvas !== flat;
  still.hidden = true;
  help.hidden = false;
  actions.hidden = false;
  controls.hidden = false;
  artboard.tabIndex = 0;
  artboard.dataset.ready = '';
}

function labelFor(name, value) {
  return controls.querySelector(`input[name="${name}"][value="${value}"]`).nextElementSibling.textContent;
}

function updateControls() {
  controls.elements.form.value = state.form;
  controls.elements.light.value = state.light;
  ranges.forEach(range => {
    const value = state[range.name];
    range.value = value;
    const [min, max] = bounds[range.name];
    range.style.setProperty('--fill', `${(value - min) / (max - min) * 100}%`);
    document.getElementById(`${range.id}-value`).value = range.name === 'yaw'
      ? `${String(value).replace('-', '−')}°`
      : `${value}%`;
  });
  artworkTitle.textContent = `${labelFor('form', state.form)} / ${labelFor('light', state.light)}`;
  document.documentElement.style.setProperty('--scene-color', lights[state.light].accent);
  scheduleDraw();
}

controls.addEventListener('input', event => {
  const input = event.target;
  state[input.name] = input.type === 'range' ? input.valueAsNumber : input.value;
  updateControls();
});
controls.addEventListener('change', commitRecipe);
controls.addEventListener('submit', event => event.preventDefault());

function normalizeYaw(value) {
  if (value > 180 || value < -180) return ((value + 540) % 360) - 180;
  return value;
}

artboard.addEventListener('pointerdown', event => {
  if (!renderer || !event.isPrimary || event.button !== 0) return;
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY, yaw: state.yaw, pitch: state.pitch};
  artboard.setPointerCapture(event.pointerId);
  artboard.dataset.dragging = '';
});

artboard.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (event.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) return;
  state.yaw = normalizeYaw(Math.round(drag.yaw + dx * .45));
  state.pitch = clamp(Math.round(drag.pitch + dy * .28), ...bounds.pitch);
  updateControls();
});

artboard.addEventListener('lostpointercapture', event => {
  if (drag?.id !== event.pointerId) return;
  drag = undefined;
  artboard.removeAttribute('data-dragging');
  commitRecipe();
});

artboard.addEventListener('keydown', event => {
  switch (event.key) {
    case 'ArrowLeft': state.yaw = normalizeYaw(state.yaw - 7); break;
    case 'ArrowRight': state.yaw = normalizeYaw(state.yaw + 7); break;
    case 'ArrowUp': state.pitch = clamp(state.pitch - 7, ...bounds.pitch); break;
    case 'ArrowDown': state.pitch = clamp(state.pitch + 7, ...bounds.pitch); break;
    default: return;
  }
  event.preventDefault();
  updateControls();
  commitRecipe();
});

function randomChoice(values, current) {
  const choices = values.filter(value => value !== current);
  return choices[Math.floor(Math.random() * choices.length)];
}

function randomBetween(min, max) {
  return Math.round(min + Math.random() * (max - min));
}

document.getElementById('shuffle').addEventListener('click', () => {
  Object.assign(state, {
    form: randomChoice(forms, state.form),
    light: randomChoice(Object.keys(lights), state.light),
    bend: randomBetween(38, 86),
    spectrum: randomBetween(26, 92),
    yaw: randomBetween(-42, 42),
    pitch: randomBetween(9, 32)
  });
  updateControls();
  commitRecipe();
  announce(artworkTitle.textContent);
});

document.getElementById('reset').addEventListener('click', () => {
  Object.assign(state, defaults);
  updateControls();
  commitRecipe();
  announce('Restored the original sculpture.');
});

document.getElementById('copy-recipe').addEventListener('click', async () => {
  const link = recipeURL().href;
  try {
    await navigator.clipboard.writeText(link);
    announce('Link copied. It opens this sculpture with your settings.');
  } catch {
    const dialog = document.getElementById('share-dialog');
    const field = document.getElementById('share-url');
    field.value = link;
    dialog.showModal();
    field.select();
  }
});

save.addEventListener('click', async () => {
  if (!renderer) return;
  save.disabled = true;
  clearTimeout(statusTimer);
  status.textContent = 'Rendering your print…';
  const {form, light} = state;
  const scene = renderState();
  const active = renderer;
  try {
    active.draw(1600, 1200, scene);
    const blob = await new Promise(resolve => {
      active.canvas.toBlob(resolve, 'image/png');
      draw();
    });
    if (!blob || active !== renderer) throw new Error('Could not capture the print.');
    const url = URL.createObjectURL(blob);
    const download = document.createElement('a');
    download.href = url;
    download.download = `light-lab-${form}-${light}.png`;
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    announce('Saved a 1600 × 1200 PNG.');
  } catch {
    scheduleDraw();
    announce('The print couldn’t be saved. Try again.');
  } finally {
    save.disabled = false;
  }
});

webgl.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  selectRenderer(createFlatRenderer(flat));
});
webgl.addEventListener('webglcontextrestored', () => selectRenderer(createGlassRenderer(webgl) || createFlatRenderer(flat)));

function updateMotionPreference() {
  try {
    document.documentElement.classList.toggle('motion-paused', motions.matches || localStorage.getItem('bat-motion-paused-v2') === 'true');
  } catch {
    document.documentElement.classList.toggle('motion-paused', motions.matches);
  }
}
motions.addEventListener('change', updateMotionPreference);
updateMotionPreference();
updateControls();
selectRenderer(createGlassRenderer(webgl) || createFlatRenderer(flat));
if ('ResizeObserver' in window) new ResizeObserver(scheduleDraw).observe(artboard);
else window.addEventListener('resize', scheduleDraw, {passive: true});
