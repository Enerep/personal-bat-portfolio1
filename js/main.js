// BatBranch — page orchestration: the world, scroll, chapters, views and lazy toys.
import {createPalette} from './ui/palette.js';
import {createBat} from './ui/bat.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Old links from the previous version of the site still land somewhere sensible.
const legacy = {'#discovery': '#galaxy', '#highlights': '#honors', '#selected-work': '#roamrep', '#light-lab-feature': '#light-lab'};
if (legacy[location.hash]) history.replaceState(null, '', legacy[location.hash]);

let bat = null;

// ---------------------------------------------------------------- Motion
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
let userPaused = false;
try { userPaused = localStorage.getItem('bb-paused') === '1'; } catch {}
const motion = {
  get reduced() { return reducedQuery.matches; },
  get paused() { return userPaused || reducedQuery.matches; },
  listeners: new Set(),
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
};
const motionButton = $('#motion-toggle');
function applyMotion() {
  root.classList.toggle('reduced', motion.reduced);
  root.classList.toggle('paused', motion.paused);
  motionButton.setAttribute('aria-pressed', String(motion.paused));
  motionButton.setAttribute('aria-label', motion.reduced ? 'Motion is reduced by your device setting' : motion.paused ? 'Resume motion' : 'Pause motion');
  motionButton.title = motionButton.getAttribute('aria-label');
  world?.setPaused(motion.paused);
  world?.setReduced(motion.reduced);
  motion.listeners.forEach(fn => fn(motion));
}
motionButton.addEventListener('click', () => {
  if (motion.reduced) { toast('Your device asks for reduced motion, so the page keeps still.'); return; }
  userPaused = !userPaused;
  try { localStorage.setItem('bb-paused', userPaused ? '1' : '0'); } catch {}
  applyMotion();
  toast(userPaused ? 'Motion paused.' : 'Motion on.');
});
reducedQuery.addEventListener('change', applyMotion);

// ----------------------------------------------------------------- Toast
const toastEl = $('.toast');
let toastTimer;
export function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
}

// ----------------------------------------------------------------- World
const chapters = $$('.chapter');
const worldChapters = chapters.filter(c => +c.dataset.station > 0 && !c.classList.contains('finale')).map(c => ({id: c.id, accent: c.dataset.accent, kind: c.classList.contains('branch') ? 'project' : 'leaf'}));
const worldEl = $('.world');
const canvas = $('#world');
let world = null;
async function startWorld() {
  try {
    const {createWorld} = await import('./world/world.js');
    world = createWorld(canvas, {chapters: worldChapters, mobile: coarse.matches || innerWidth < 760, reducedMotion: motion.reduced});
  } catch (error) { console.warn(error); }
  if (!world) { root.classList.add('no-world'); return; }
  worldEl.classList.add('is-live');
  world.setPaused(motion.paused);
  world.onFrame(onWorldFrame);
  canvas.addEventListener('world-lost', () => { worldEl.classList.remove('is-live'); root.classList.add('no-world'); world = null; });
  updateScroll();
}
startWorld();

// ------------------------------------------------- Scroll → camera station
let tops = [];
let docHeight = 1;
// Layout is read here only (on resize and when content changes size), so
// the scroll handler below does arithmetic and never forces a layout.
function measure() {
  const y = scrollY;
  tops = chapters.map(c => c.getBoundingClientRect().top + y);
  docHeight = Math.max(1, root.scrollHeight - innerHeight);
  dimBoxes = $$('[data-dim]').map(el => { const r = el.getBoundingClientRect(); return {top: r.top + y, bottom: r.bottom + y}; });
  scheduleScroll();
}
let dimBoxes = [];
const progressBar = $('.progress-rail i');
let scrollFrame = 0;
let currentIndex = -1;
function scheduleScroll() { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll); }
function updateScroll() {
  scrollFrame = 0;
  const y = scrollY, vh = innerHeight;
  root.classList.toggle('is-scrolled', y > 40);
  // Set on the bar itself: a custom property on <html> would restyle the whole page.
  if (progressBar) progressBar.style.transform = `scaleX(${clamp(y / docHeight).toFixed(4)})`;
  const focus = y + vh * .4;
  let i = 0;
  while (i < tops.length - 1 && tops[i + 1] <= focus) i++;
  const next = tops[i + 1] ?? (tops[i] + vh);
  const local = clamp((focus - tops[i]) / Math.max(1, next - tops[i]));
  const isLast = i === tops.length - 1;
  const station = isLast ? i : i + smooth(.6, 1, local);
  world?.setStation(station);
  // Dim the world while a toy fills the screen so text stays crisp.
  let cover = 0;
  for (const b of dimBoxes) {
    const top = b.top - y, bottom = b.bottom - y;
    if (bottom <= 0 || top >= vh) continue;
    const visible = Math.min(vh, bottom) - Math.max(0, top);
    cover = Math.max(cover, visible / Math.min(vh, bottom - top || 1));
  }
  world?.setDim(smooth(.15, .85, cover) * .85);
  const active = Math.round(isLast ? i : i + smooth(.75, 1, local));
  if (active !== currentIndex) setChapter(active);
  if (seedOpen && y > vh * .5) setSplit(false);
}
addEventListener('scroll', scheduleScroll, {passive: true});
addEventListener('resize', () => { measure(); world?.resize(); }, {passive: true});
new ResizeObserver(measure).observe($('main'));
document.fonts?.ready.then(measure);

// ------------------------------------------------------ Chapter readout & map
const readoutNo = $('.chapter-no');
const readoutName = $('.chapter-name');
const mapList = $('.branch-map ol');
const mapLinks = chapters.map((c, i) => {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = `#${c.id}`;
  a.style.setProperty('--c', c.dataset.accent);
  a.innerHTML = `<span class="map-label">${String(i).padStart(2, '0')} · ${c.dataset.title}</span><span class="map-dot" aria-hidden="true"></span>`;
  a.setAttribute('aria-label', c.dataset.title);
  li.append(a);
  mapList.append(li);
  return a;
});
function setChapter(index) {
  currentIndex = index;
  const chapter = chapters[index];
  if (!chapter) return;
  readoutNo.textContent = String(index).padStart(2, '0');
  readoutName.textContent = chapter.dataset.title;
  root.style.setProperty('--accent', chapter.dataset.accent);
  mapLinks.forEach((a, i) => {
    a.classList.toggle('is-current', i === index);
    a.classList.toggle('is-past', i < index);
    if (i === index) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
  });
  $('.branch-map').style.setProperty('--map-progress', (index / (chapters.length - 1)).toFixed(3));
  bat?.setChapter(chapter);
}

// ----------------------------------------------------------- Bud labels
const budLabel = $('.bud-label');
let hovered = -1;
let pointer = {x: -1, y: -1, inside: false};
function interactiveAt(target) {
  return !!target?.closest?.('a, button, input, select, textarea, label, .panel, .toy, .holo, .deck, dialog, .topbar, .branch-map, .browser-frame, .hero-copy, .branch-intro > *, .leaf-head > *');
}
addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  pointer = {x: event.clientX, y: event.clientY, inside: true, target: event.target};
  if (world && !motion.paused) world.setPointer(event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1);
  if (world && scrollY < innerHeight) {
    const seed = world.seedScreen();
    world.setSeedLook(clamp((event.clientX - seed.x) / (innerWidth * .4), -1, 1), clamp((event.clientY - seed.y) / (innerHeight * .5), -1, 1));
  }
}, {passive: true});
document.addEventListener('pointerleave', () => { pointer.inside = false; });

function onWorldFrame(w) {
  // Hover picking for buds, label follows the hovered (or current) bud.
  let pick = -1;
  if (pointer.inside && fine.matches && !interactiveAt(pointer.target)) pick = w.pick(pointer.x, pointer.y);
  if (pick !== hovered) {
    hovered = pick;
    w.setHovered(pick);
    document.body.style.cursor = pick >= 0 ? 'pointer' : '';
  }
  if (hovered >= 0) {
    const bud = w.buds[hovered], screen = w.budScreens[hovered];
    const chapter = chapters.find(c => c.id === bud.id);
    budLabel.querySelector('.bud-label-no').textContent = String(bud.index).padStart(2, '0');
    budLabel.querySelector('.bud-label-name').textContent = chapter?.dataset.title || bud.id;
    budLabel.style.setProperty('--accent', chapter?.dataset.accent);
    budLabel.style.transform = `translate3d(${Math.round(screen.x + screen.r + 12)}px, ${Math.round(screen.y - 18)}px, 0)`;
    budLabel.classList.add('is-on');
  } else budLabel.classList.remove('is-on');
  // Split-glass route labels follow their pieces.
  if (seedOpen || w.split > .02) {
    const pieces = w.seedPieceScreens();
    for (const link of routeLinks) {
      const p = pieces[link.dataset.piece];
      if (!p) continue;
      const offset = {stem: [-150, -30], bowl: [-40, 70], dot: [40, 10]}[link.dataset.piece];
      link.style.transform = `translate3d(${Math.round(p.x + offset[0])}px, ${Math.round(p.y + offset[1])}px, 0)`;
    }
  }
  fpsSample();
}
document.addEventListener('click', event => {
  if (hovered < 0 || interactiveAt(event.target)) return;
  const id = world.buds[hovered].id;
  goTo(`#${id}`);
});

// ------------------------------------------------------- The "b." seed
const splitButton = $('[data-split]');
const routes = $('.seed-routes');
const routeLinks = $$('a', routes);
const seedHint = $('[data-seed-hint]');
let seedOpen = false;
function setSplit(open) {
  if (!world || open === seedOpen) return;
  seedOpen = open;
  world.setSplit(open);
  routes.classList.toggle('is-open', open);
  splitButton.setAttribute('aria-expanded', String(open));
  seedHint.textContent = open ? 'Put it back together' : 'Split the glass';
}
splitButton.addEventListener('click', () => setSplit(!seedOpen));
document.addEventListener('click', event => {
  if (!world || scrollY > innerHeight * .6 || interactiveAt(event.target) || hovered >= 0) return;
  const seed = world.seedScreen();
  if (Math.hypot(event.clientX - seed.x, event.clientY - seed.y) < seed.r) setSplit(!seedOpen);
});

// ------------------------------------------------------------- Navigation
export function goTo(hash) {
  if (hash === '#skim') { setView('skim'); return; }
  const target = document.querySelector(hash);
  if (!target) return;
  if (skim.open) setView('explore');
  target.scrollIntoView({behavior: motion.reduced ? 'auto' : 'smooth', block: 'start'});
  history.pushState(null, '', hash);
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
  const hash = link.getAttribute('href');
  if (hash.length < 2) return;
  event.preventDefault();
  goTo(hash);
});

// ------------------------------------------------------------------ Skim
const skim = $('#skim');
function setView(view) {
  const open = view === 'skim';
  const swap = () => {
    if (open && !skim.open) skim.showModal();
    if (!open && skim.open) skim.close();
    $$('[data-view]').forEach(b => b.matches('.view-switch button') && b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    world?.setPaused(open || motion.paused);
  };
  if (document.startViewTransition && !motion.reduced) document.startViewTransition(swap); else swap();
  const url = open ? '#skim' : (location.hash === '#skim' ? location.pathname : location.pathname + location.hash);
  history.replaceState(null, '', url);
}
$$('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
skim.addEventListener('close', () => {
  $$('.view-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === 'explore')));
  world?.setPaused(motion.paused);
  if (location.hash === '#skim') history.replaceState(null, '', location.pathname);
});
skim.addEventListener('click', event => { if (event.target.closest('a[href^="http"], a[href^="mailto"], a[href^="light-lab"]')) return; });
$('[data-copy-skim]').addEventListener('click', () => copy('https://www.batbranch.com/#skim', 'Skim link copied.'));
if (location.hash === '#skim') setView('skim');

// ------------------------------------------------------------- Copying
async function copy(text, message) {
  try { await navigator.clipboard.writeText(text); toast(message); }
  catch { toast(text); }
}
$('[data-copy-email]').addEventListener('click', () => copy('batcontact.help@gmail.com', 'Email copied. Talk soon.'));

// -------------------------------------------------------------- Reveal
$$('.branch-intro > *, .leaf-head > *, .panel, .holo, .door, .finale > :not(.colophon), .deck-wrap, .audience, .about-copy > *').forEach((el, i, list) => {
  el.dataset.reveal = '';
  const siblings = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
  el.style.setProperty('--i', siblings.indexOf(el));
});
$$('.panel, .holo-grid, .deck-wrap, .doors, .about-grid, .pursuit-grid').forEach(el => el.dataset.dim = '');
const revealer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add('is-in'); revealer.unobserve(entry.target); }
}), {rootMargin: '0px 0px -8% 0px', threshold: .06});
$$('[data-reveal]').forEach(el => revealer.observe(el));

// -------------------------------------------------------- Button glints
document.addEventListener('pointermove', event => {
  const btn = event.target.closest?.('.btn');
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  btn.style.setProperty('--mx', `${event.clientX - r.left}px`);
  btn.style.setProperty('--my', `${event.clientY - r.top}px`);
}, {passive: true});

// ------------------------------------------------------------ Lazy toys
const ctx = {motion, toast, copy, goTo, get world() { return world; }};
const loaders = {
  roamrep: () => import('./toys/roamrep.js'),
  signal: () => import('./toys/signal.js'),
  worldlayer: () => import('./toys/embed.js'),
  trialtrace: () => import('./toys/trialtrace.js'),
  galaxy: () => import('./toys/galaxy.js'),
  terminal: () => import('./toys/terminal.js'),
  lightlab: () => import('./toys/lightlab.js'),
  deck: () => import('./toys/deck.js'),
  options: () => import('./toys/options.js'),
  chess: () => import('./toys/chess.js')
};
const toyObserver = new IntersectionObserver(entries => entries.forEach(async entry => {
  if (!entry.isIntersecting) return;
  toyObserver.unobserve(entry.target);
  const load = loaders[entry.target.dataset.toy];
  if (!load) return;
  try { (await load()).default(entry.target, ctx); }
  catch (error) { console.warn(`Toy "${entry.target.dataset.toy}" could not start.`, error); }
}), {rootMargin: '900px 0px'});
$$('[data-toy]').forEach(el => toyObserver.observe(el));
// "Name your place" in the RoamRep intro: scroll to the waterfront and focus the name field.
$$('[data-roam-name]').forEach(btn => btn.addEventListener('click', () => {
  const toy = $('[data-toy="roamrep"]');
  if (!toy) return;
  toy.closest('.branch-play')?.scrollIntoView({behavior: motion.reduced ? 'auto' : 'smooth', block: 'center'});
  toy.dataset.wantName = '1';
  toy.dispatchEvent(new Event('roam:name'));
}));
import('./toys/holo.js').then(m => m.default($$('[data-holo]'), ctx)).catch(() => {});

// ------------------------------------------------------------ Palette & bat
const palette = createPalette({chapters, ctx, actions: {
  skim: () => setView('skim'),
  explore: () => setView('explore'),
  motion: () => motionButton.click(),
  split: () => { goTo('#home'); setTimeout(() => setSplit(!seedOpen), 500); },
  catchBat: () => bat?.startGame(),
  shooBat: () => bat?.toggle(),
  swarm: () => bat?.swarm(),
  copyEmail: () => copy('batcontact.help@gmail.com', 'Email copied. Talk soon.'),
  phone: () => openPhone()
}});
$$('[data-open-palette]').forEach(b => b.addEventListener('click', () => palette.open()));
bat = createBat({ctx, chapters});

// ------------------------------------------------------------- The phone
// A toy phone with a few working apps. Its code and styles load on first pick-up.
const phoneActions = {
  goTo,
  isPaused: () => motion.paused,
  motion: () => motionButton.click(),
  batVisible: () => !!bat && !bat.isHidden(),
  bat: () => bat?.toggle(),
  swarm: () => bat?.swarm(),
  skim: () => setView('skim'),
  palette: () => palette.open(),
  copyEmail: () => copy('batcontact.help@gmail.com', 'Email copied. Talk soon.'),
  mail: () => { location.href = 'mailto:batcontact.help@gmail.com'; }
};
let phoneModule = null;
function openPhone(opener) {
  phoneModule ||= import('./phone/phone.js');
  phoneModule.then(m => m.open({ctx, actions: phoneActions, opener})).catch(() => { phoneModule = null; toast('The phone didn’t load. Try again?'); });
}
$$('[data-phone]').forEach(b => b.addEventListener('click', () => openPhone(b)));

// ------------------------------------------------------------- Colophon
const fpsEl = $('[data-fps]');
let fpsFrames = 0, fpsStart = performance.now();
function fpsSample() {
  fpsFrames++;
  const now = performance.now();
  if (now - fpsStart > 1000) { fpsEl.textContent = Math.round(fpsFrames * 1000 / (now - fpsStart)); fpsFrames = 0; fpsStart = now; }
}
// Page weight, recounted whenever the colophon comes into view: toys and
// images load lazily, so the honest number is "transferred so far".
const weightEl = $('[data-weight]');
function countWeight() {
  const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
  const bytes = entries.reduce((sum, e) => sum + (e.transferSize || 0), 0);
  weightEl.textContent = !bytes ? 'all cached' : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
if (weightEl) new IntersectionObserver(entries => entries.some(e => e.isIntersecting) && countWeight()).observe(weightEl);
addEventListener('load', () => {
  setTimeout(countWeight, 1200);
  measure();
});

applyMotion();
measure();
