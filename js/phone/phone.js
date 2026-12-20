// Bat's phone: a toy phone you can pick up and use. Swipe up to unlock, open
// apps that zoom out of their icons, drag the bar to go home (hold halfway for
// the app switcher), pull down at the top right for controls. Nothing here is a
// real phone or a real account: every app is a small piece of this site.
import {APPS, HOME, DOCK, WALLS} from './apps.js';

const SUPPORTS_LINEAR = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
// A damped spring, sampled into a CSS linear() easing.
function spring(stiffness = 210, damping = 24) {
  const w0 = Math.sqrt(stiffness), z = damping / (2 * Math.sqrt(stiffness));
  const x = t => z < 1
    ? 1 - Math.exp(-z * w0 * t) * (Math.cos(w0 * Math.sqrt(1 - z * z) * t) + z / Math.sqrt(1 - z * z) * Math.sin(w0 * Math.sqrt(1 - z * z) * t))
    : 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  let dur = 0;
  for (let t = 0; t < 3; t += 1 / 120) if (Math.abs(1 - x(t)) > .003) dur = t;
  dur += 1 / 60;
  const v = Array.from({length: 41}, (_, i) => +x(dur * i / 40).toFixed(4));
  v[40] = 1;
  return {duration: Math.round(dur * 1000), easing: SUPPORTS_LINEAR ? `linear(${v.join(', ')})` : 'cubic-bezier(.2, .9, .25, 1)'};
}
const SNAP = spring(260, 26), SOFT = spring(170, 22), BOUNCE = spring(320, 20);
const OUT = {duration: 260, easing: 'cubic-bezier(.4, 0, .9, .4)'};
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ICONS = {
  signal: '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>',
  wifi: '<svg viewBox="0 0 16 12"><path d="M8 11.6 5.6 9.2a3.4 3.4 0 0 1 4.8 0zM3.4 7a6.5 6.5 0 0 1 9.2 0l1.6-1.6a8.8 8.8 0 0 0-12.4 0zM1.1 4.7a9.8 9.8 0 0 1 13.8 0L16 3.6a11.4 11.4 0 0 0-16 0z"/></svg>',
  battery: '<svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="23" height="11" rx="3.4" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="20" height="8" rx="2"/><path d="M25 4v4c.8-.3 1.4-1.1 1.4-2S25.8 4.3 25 4z" opacity=".45"/></svg>',
  lock: '<svg viewBox="0 0 20 24"><path class="shackle" d="M5 11V7.5a5 5 0 0 1 10 0V11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><rect x="2" y="10.5" width="16" height="12" rx="3.2"/></svg>',
  torch: '<svg viewBox="0 0 24 24"><path d="M8 2h8l-1 6H9zM9.5 9h5l-.8 12a1.7 1.7 0 0 1-3.4 0z"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M8.5 5 10 3h4l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><circle cx="12" cy="12" r="3.6" fill="#000" opacity=".55"/></svg>',
  search: '<svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m10.8 10.8 3.6 3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
};

const TEMPLATE = `
<div class="bp-backdrop" data-close></div>
<div class="bp-stage">
  <div class="bp-device">
    <i class="bp-key bp-key--action"></i><i class="bp-key bp-key--up"></i><i class="bp-key bp-key--down"></i><i class="bp-key bp-key--power"></i><i class="bp-key bp-key--cam"></i>
    <div class="bp-bezel">
      <div class="bp-screen" data-mode="lock">
        <div class="bp-wall" aria-hidden="true"><i></i><i></i><i></i><b>b<span>.</span></b></div>
        <section class="bp-home" aria-label="Home screen">
          <button class="bp-widget" type="button" data-app="roamrep">
            <span class="bp-widget-kicker"><i></i>Now building</span>
            <span class="bp-widget-title">RoamRep</span>
            <span class="bp-widget-text">Websites that feel like the place.</span>
            <span class="bp-widget-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          </button>
          <div class="bp-grid"></div>
          <button class="bp-search" type="button" data-search>${ICONS.search}<span>Search</span></button>
          <div class="bp-dock"></div>
        </section>
        <div class="bp-windows"></div>
        <div class="bp-switcher" aria-label="Open apps"><p class="bp-switcher-empty">No apps open</p></div>
        <section class="bp-lock" aria-label="Lock screen">
          <p class="bp-lock-date"></p>
          <p class="bp-lock-clock"></p>
          <div class="bp-notes" role="list"></div>
          <div class="bp-lock-foot">
            <button class="bp-round" type="button" data-torch aria-label="Flashlight" aria-pressed="false">${ICONS.torch}</button>
            <button class="bp-unlock" type="button"><span class="bp-chev" aria-hidden="true"><svg viewBox="0 0 24 12"><path d="M3 10 12 3l9 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>Swipe up to open</span></button>
            <button class="bp-round" type="button" data-app="camera" aria-label="Camera">${ICONS.camera}</button>
          </div>
        </section>
        <section class="bp-cc" aria-label="Controls"></section>
        <header class="bp-status">
          <span class="bp-time" aria-hidden="true"></span>
          <button class="bp-icons" type="button" aria-label="Open controls">${ICONS.signal}${ICONS.wifi}${ICONS.battery}</button>
        </header>
        <div class="bp-island" role="status"><span class="bp-island-icon" aria-hidden="true"></span><span class="bp-island-text"></span></div>
        <button class="bp-exit" type="button" data-close aria-label="Put the phone down">✕</button>
        <button class="bp-bar" type="button" aria-label="Go home"><i></i></button>
      </div>
    </div>
    <div class="bp-glare" aria-hidden="true"></div>
  </div>
  <div class="bp-aside">
    <p class="bp-aside-title">Bat’s phone <span>a toy, not a real phone</span></p>
    <p class="bp-tip">Swipe up to unlock. Drag the bar up to go home, or hold halfway for open apps. Pull down at the top right for controls.</p>
    <button class="bp-close" type="button" data-close>Put it down <kbd>Esc</kbd></button>
  </div>
</div>`;

let phone = null;
export async function open(options) {
  await loadCSS();
  if (!phone) phone = createPhone(options);
  phone.open(options.opener);
}
function loadCSS() {
  if (document.querySelector('link[data-phone-css]')) return Promise.resolve();
  return new Promise(resolve => {
    const link = Object.assign(document.createElement('link'), {rel: 'stylesheet', href: new URL('../../styles/phone.css?v=1', import.meta.url).href});
    link.dataset.phoneCss = '';
    link.onload = link.onerror = () => resolve();
    document.head.append(link);
  });
}

function createPhone({ctx, actions}) {
  const root = h('div', 'bp');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Bat’s phone, a toy');
  root.hidden = true;
  root.innerHTML = TEMPLATE;
  root.style.setProperty('--bp-spring', SOFT.easing);
  root.style.setProperty('--bp-spring-ms', `${SOFT.duration}ms`);
  document.body.append(root);
  const $ = s => root.querySelector(s);
  const device = $('.bp-device'), screen = $('.bp-screen'), stage = $('.bp-stage');
  const home = $('.bp-home'), lock = $('.bp-lock'), windows = $('.bp-windows'), switcher = $('.bp-switcher'), cc = $('.bp-cc');
  const island = $('.bp-island'), islandText = $('.bp-island-text'), islandIcon = $('.bp-island-icon');
  const glare = $('.bp-glare');
  const reduced = () => ctx.motion.reduced;
  const anim = (el, frames, opts) => reduced() ? {finished: Promise.resolve(), cancel() {}} : el.animate(frames, {fill: 'both', ...opts});

  let isOpen = false, opener = null, mode = 'lock', current = null, pushed = false;
  const open = new Map(); // app id → {win, inst}
  const photos = [];
  const listeners = new Set();
  let wall = 'lilac';
  try { wall = localStorage.getItem('bb-phone-wall') || 'lilac'; } catch {}
  screen.dataset.wall = WALLS[wall] ? wall : 'lilac';

  // ---- Status bar and lock screen clock: the visitor's own time.
  const timeFmt = new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit'});
  const dateFmt = new Intl.DateTimeFormat(undefined, {weekday: 'long', day: 'numeric', month: 'long'});
  function tick() {
    const now = new Date();
    const parts = timeFmt.formatToParts(now);
    const t = parts.filter(p => p.type === 'hour' || p.type === 'minute' || p.type === 'literal' && p.value.includes(':')).map(p => p.value).join('');
    $('.bp-time').textContent = t;
    $('.bp-lock-clock').textContent = t;
    $('.bp-lock-date').textContent = dateFmt.format(now);
    const m = now.getMinutes() + now.getSeconds() / 60;
    screen.style.setProperty('--ck-h', `${((now.getHours() % 12) + m / 60) * 30}deg`);
    screen.style.setProperty('--ck-m', `${m * 6}deg`);
    screen.style.setProperty('--ck-s', `${-now.getSeconds() - now.getMilliseconds() / 1000}s`);
  }
  let clock = 0;

  // ---- The island: a pill that grows to say what just happened.
  let islandTimer = 0;
  function say(text, {icon = '', tone = '', ms = 2200} = {}) {
    clearTimeout(islandTimer);
    islandIcon.innerHTML = icon;
    islandText.textContent = text;
    island.dataset.tone = tone;
    island.classList.add('is-wide');
    islandTimer = setTimeout(() => island.classList.remove('is-wide'), ms);
  }

  // ---- Home screen.
  function icon(id) {
    const app = APPS[id];
    const b = h('button', 'bp-icon');
    b.type = 'button';
    b.dataset.app = id;
    b.setAttribute('aria-label', app.label || app.name);
    const g = h('span', 'bp-glyph');
    g.style.background = app.bg;
    g.innerHTML = app.svg;
    b.append(g, h('span', 'bp-label', app.name));
    return b;
  }
  HOME.forEach(id => $('.bp-grid').append(icon(id)));
  DOCK.forEach(id => $('.bp-dock').append(icon(id)));
  [...root.querySelectorAll('.bp-icon')].forEach((b, i) => b.style.setProperty('--i', i));

  // ---- Lock screen notifications.
  const NOTES = [
    {app: 'messages', title: 'Bat', text: 'Hey 👋 swipe up, I left you a message.', when: 'now'},
    {app: 'camera', title: 'Camera', text: 'The camera shoots Light Lab’s glass now. Try it.', when: '2m ago'},
    {app: 'roamrep', title: 'RoamRep', text: 'Your place, in lights: name a place on the waterfront.', when: '9m ago'}
  ];
  NOTES.forEach((n, i) => {
    const app = APPS[n.app];
    const b = h('button', 'bp-note');
    b.type = 'button'; b.dataset.app = n.app; b.style.setProperty('--i', i);
    b.setAttribute('role', 'listitem');
    const g = h('span', 'bp-note-icon'); g.style.background = app.bg; g.innerHTML = app.svg;
    const body = h('span', 'bp-note-body');
    const top = h('span', 'bp-note-top'); top.append(h('b', null, n.title), h('small', null, n.when));
    body.append(top, h('span', 'bp-note-text', n.text));
    b.append(g, body);
    $('.bp-notes').append(b);
  });

  // ---- Which layer is live. Everything else is inert to keys and readers.
  function setMode(m) {
    mode = m;
    screen.dataset.mode = m;
    lock.inert = m !== 'lock';
    home.inert = m !== 'home';
    switcher.inert = m !== 'switcher';
    cc.inert = !screen.classList.contains('cc-open');
    for (const [id, o] of open) o.win.inert = !(m === 'app' && current === id);
    $('.bp-bar').setAttribute('aria-label', m === 'lock' ? 'Unlock' : m === 'app' ? 'Go home' : 'Open apps');
  }
  // Apps that are not in front stay laid out (so they keep their scroll), just unseen.
  function away(o, on) {
    o.win.classList.toggle('is-away', on);
    o.win.inert = on;
    if (on) o.inst.pause?.(); else o.inst.resume?.();
  }

  // ---- Unlock.
  function unlock({toApp} = {}) {
    if (mode !== 'lock') return;
    island.classList.add('is-unlocking');
    setTimeout(() => island.classList.remove('is-unlocking'), 900);
    anim(lock, [{transform: lock.style.transform || 'none', opacity: getComputedStyle(lock).opacity}, {transform: 'translateY(-105%)', opacity: 0}], {...SOFT, duration: Math.min(560, SOFT.duration)});
    lock.style.transform = '';
    screen.classList.add('is-unlocked');
    setMode('home');
    if (!reduced()) {
      anim(home, [{transform: 'scale(.9)', opacity: .2, filter: 'blur(8px)'}, {transform: 'none', opacity: 1, filter: 'blur(0)'}], SOFT);
      root.querySelectorAll('.bp-home .bp-icon, .bp-widget, .bp-search').forEach((el, i) => {
        el.animate([{transform: 'translateY(22px) scale(.86)', opacity: 0}, {transform: 'none', opacity: 1}], {...BOUNCE, delay: 60 + i * 16, fill: 'backwards'});
      });
    }
    if (toApp) setTimeout(() => launch(toApp, root.querySelector(`.bp-home [data-app="${toApp}"]`)), reduced() ? 0 : 260);
    else setTimeout(() => (root.querySelector('.bp-dock .bp-icon') || home).focus({preventScroll: true}), 30);
  }
  function relock({animate = false} = {}) {
    screen.classList.remove('is-unlocked', 'cc-open');
    for (const [, o] of open) { o.win.getAnimations().forEach(a => a.cancel()); o.win.style.transform = ''; o.win.style.clipPath = ''; away(o, true); }
    current = null;
    lock.getAnimations().forEach(a => a.cancel());
    home.getAnimations().forEach(a => a.cancel());
    lock.style.transform = ''; lock.style.opacity = '';
    setMode('lock');
    if (animate && !reduced()) {
      lock.animate([{transform: 'translateY(-100%)', opacity: 0}, {transform: 'none', opacity: 1}], SNAP);
      root.querySelectorAll('.bp-note').forEach((n, i) => n.animate([{transform: 'translateY(24px)', opacity: 0}, {transform: 'none', opacity: 1}], {...BOUNCE, delay: 200 + i * 70, fill: 'backwards'}));
    }
  }

  // Lock screen: drag up to open; the home screen comes up from behind.
  let lockDrag = null;
  lock.addEventListener('pointerdown', e => {
    if (mode !== 'lock' || e.button) return;
    lockDrag = {y: e.clientY, t: performance.now(), id: e.pointerId, dy: 0, moved: false, target: e.target};
  });
  lock.addEventListener('pointermove', e => {
    if (!lockDrag || e.pointerId !== lockDrag.id) return;
    const dy = Math.min(0, e.clientY - lockDrag.y);
    if (!lockDrag.moved && dy < -6) { lockDrag.moved = true; lock.setPointerCapture(e.pointerId); }
    if (!lockDrag.moved) return;
    lockDrag.v = (dy - lockDrag.dy) / Math.max(1, performance.now() - lockDrag.t);
    lockDrag.dy = dy; lockDrag.t = performance.now();
    const p = clamp(-dy / screen.clientHeight, 0, 1);
    lock.style.transform = `translateY(${dy}px)`;
    lock.style.opacity = String(1 - p * 1.4);
    screen.style.setProperty('--reveal', p.toFixed(3));
  });
  const endLock = e => {
    if (!lockDrag || e.pointerId !== lockDrag.id) return;
    const d = lockDrag; lockDrag = null;
    screen.style.removeProperty('--reveal');
    if (!d.moved) return;
    if (-d.dy > screen.clientHeight * .18 || (d.v || 0) < -.6) unlock();
    else { anim(lock, [{transform: lock.style.transform, opacity: lock.style.opacity}, {transform: 'none', opacity: 1}], SNAP); lock.style.transform = ''; lock.style.opacity = ''; }
  };
  lock.addEventListener('pointerup', endLock);
  lock.addEventListener('pointercancel', endLock);
  lock.addEventListener('click', e => {
    if (e.target.closest('.bp-unlock')) unlock();
  });

  // ---- Apps: zoom out of the icon, and back into it.
  const api = {
    ctx, actions, say, photos,
    addPhoto(p) { photos.unshift(p); listeners.forEach(fn => fn('photos')); },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    open: id => launch(id, root.querySelector(`.bp-home [data-app="${id}"]`)),
    home: () => goHome(),
    close: () => close(),
    setWall(name) { wall = name; screen.dataset.wall = name; try { localStorage.setItem('bb-phone-wall', name); } catch {} },
    get wall() { return wall; },
    torch(v) { if (v === undefined) return root.classList.contains('torch'); setTorch(!!v); },
    lock() { relock({animate: true}); say('Locked', {icon: ICONS.lock, ms: 1100}); setTimeout(() => root.querySelector('.bp-unlock').focus({preventScroll: true}), 60); },
    get reduced() { return reduced(); },
    spring: {SNAP, SOFT, BOUNCE}
  };
  function rectIn(el) {
    const s = screen.getBoundingClientRect(), r = el.getBoundingClientRect();
    return {top: r.top - s.top, left: r.left - s.left, right: s.right - r.right, bottom: s.bottom - r.bottom, w: s.width, h: s.height};
  }
  const inset = (r, rad) => `inset(${r.top.toFixed(1)}px ${r.right.toFixed(1)}px ${r.bottom.toFixed(1)}px ${r.left.toFixed(1)}px round ${rad}px)`;
  const screenRadius = () => parseFloat(getComputedStyle(screen).borderTopLeftRadius) || 0;

  function launch(id, from) {
    const app = APPS[id];
    if (!app) return;
    if (app.go || app.run) {
      say(`Opening ${app.name}`, {icon: `<i style="background:${app.bg}"></i>`, ms: 900});
      from?.classList.add('is-pressed');
      setTimeout(() => from?.classList.remove('is-pressed'), 300);
      setTimeout(async () => { await close(); if (app.go) actions.goTo(app.go); else app.run(actions); }, reduced() ? 0 : 380);
      return;
    }
    if (mode === 'lock') { unlock({toApp: id}); return; }
    screen.classList.remove('cc-open');
    let o = open.get(id);
    if (!o) {
      const win = h('section', `bp-app bp-app--${id}`);
      win.setAttribute('aria-label', app.name);
      win.dataset.app = id;
      windows.append(win);
      o = {win, inst: {}};
      try { o.inst = app.mount(win, api) || {}; } catch (error) {
        console.error(error);
        win.remove();
        say(`${app.name} hit a snag`, {ms: 1600});
        return;
      }
      open.set(id, o);
    }
    const was = current;
    current = id;
    windows.append(o.win); // on top
    o.win.getAnimations().forEach(a => a.cancel());
    o.win.style.transform = ''; o.win.style.clipPath = '';
    setMode('app');
    for (const [k, other] of open) if (k !== id && !other.win.classList.contains('is-away')) away(other, true);
    away(o, false);
    if (!reduced()) {
      const source = from && from.isConnected && from.offsetParent ? from.querySelector('.bp-glyph') || from : null;
      const r = source ? rectIn(source) : null;
      const R = screenRadius();
      if (r) {
        o.win.animate([{clipPath: inset(r, r.w * .05), filter: 'brightness(1.6)'}, {clipPath: inset({top: 0, left: 0, right: 0, bottom: 0}, R), filter: 'brightness(1)'}], SNAP);
        o.win.firstElementChild?.animate([{transform: 'scale(.72)', opacity: 0}, {transform: 'none', opacity: 1}], {...SNAP, fill: 'backwards'});
      } else if (!was) {
        o.win.animate([{transform: 'scale(.9)', opacity: 0}, {transform: 'none', opacity: 1}], SNAP);
      }
      home.animate([{transform: 'none', opacity: 1}, {transform: 'scale(1.08)', opacity: 0}], {...SNAP, fill: 'forwards'});
    }
    setTimeout(() => o.win.querySelector('[autofocus], h2, button, input')?.focus({preventScroll: true}), 60);
  }

  function goHome({fromDrag = null} = {}) {
    if (mode === 'switcher') { closeSwitcher(); return; }
    if (mode !== 'app' || !current) return;
    const o = open.get(current);
    const target = root.querySelector(`.bp-home [data-app="${current}"] .bp-glyph`);
    const id = current;
    current = null;
    setMode('home');
    home.getAnimations().forEach(a => a.cancel());
    if (!reduced()) {
      home.animate([{transform: `scale(${fromDrag ? 1.04 : 1.08})`, opacity: fromDrag ? .5 : 0}, {transform: 'none', opacity: 1}], SOFT);
      const R = screenRadius();
      const startClip = fromDrag?.clip || inset({top: 0, left: 0, right: 0, bottom: 0}, R);
      const r = target ? rectIn(target) : {top: screen.clientHeight * .4, bottom: screen.clientHeight * .4, left: screen.clientWidth * .4, right: screen.clientWidth * .4, w: screen.clientWidth};
      o.win.style.transform = '';
      const a = o.win.animate([{clipPath: startClip, opacity: 1, transform: fromDrag?.transform || 'none'}, {clipPath: inset(r, r.w * .05), opacity: .2, transform: 'none'}], {...SNAP, duration: Math.min(520, SNAP.duration)});
      a.finished.then(() => { if (current !== id) { away(o, true); a.cancel(); } });
    } else away(o, true);
    o.win.style.clipPath = ''; o.win.style.transform = '';
    setTimeout(() => root.querySelector(`.bp-home [data-app="${id}"]`)?.focus({preventScroll: true}), 40);
  }
  function closeApp(id, instant) {
    const o = open.get(id);
    if (!o) return;
    o.inst.destroy?.();
    o.win.remove();
    open.delete(id);
    if (current === id) current = null;
    if (!instant) renderSwitcher();
  }

  // The bar: drag up to go home; hold halfway for the app switcher.
  let barDrag = null;
  const bar = $('.bp-bar');
  bar.addEventListener('pointerdown', e => {
    if (e.button) return;
    barDrag = {y: e.clientY, x: e.clientX, t: performance.now(), id: e.pointerId, dy: 0, v: 0, moved: false, held: 0};
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', e => {
    if (!barDrag || e.pointerId !== barDrag.id) return;
    const dy = Math.min(0, e.clientY - barDrag.y), dx = e.clientX - barDrag.x;
    const now = performance.now();
    barDrag.v = (dy - barDrag.dy) / Math.max(1, now - barDrag.t);
    if (Math.abs(barDrag.v) < .08) barDrag.held += now - barDrag.t; else barDrag.held = 0;
    barDrag.dy = dy; barDrag.t = now;
    if (!barDrag.moved && dy < -4) barDrag.moved = true;
    if (!barDrag.moved || mode !== 'app') return;
    const o = open.get(current);
    const p = clamp(-dy / (screen.clientHeight * .6), 0, 1);
    const s = 1 - p * .5;
    barDrag.transform = `translate(${dx * .4}px, ${dy * .55}px) scale(${s.toFixed(3)})`;
    barDrag.clip = inset({top: 0, left: 0, right: 0, bottom: 0}, screenRadius() + p * 30);
    o.win.style.transform = barDrag.transform;
    o.win.style.clipPath = barDrag.clip;
    home.getAnimations().forEach(a => a.cancel());
    home.style.opacity = String(p * .9);
    home.style.transform = `scale(${(1.08 - p * .08).toFixed(3)})`;
  });
  const endBar = e => {
    if (!barDrag || e.pointerId !== barDrag.id) return;
    const d = barDrag; barDrag = null;
    home.style.opacity = ''; home.style.transform = '';
    if (mode === 'lock') { if (!d.moved || -d.dy > 24) unlock(); return; }
    if (!d.moved) { if (mode === 'app') goHome(); else if (mode === 'switcher') closeSwitcher(); return; }
    if (mode !== 'app') { if (mode === 'home' && -d.dy > 40) openSwitcher(); return; }
    const p = -d.dy / (screen.clientHeight * .6);
    if (p > .12 && p < .55 && d.held > 160 && d.v > -.35) { openSwitcher({from: d}); return; }
    if (p > .22 || d.v < -.5) { goHome({fromDrag: d}); return; }
    const o = open.get(current);
    anim(o.win, [{transform: d.transform, clipPath: d.clip}, {transform: 'none', clipPath: inset({top: 0, left: 0, right: 0, bottom: 0}, screenRadius())}], SNAP);
    o.win.style.transform = ''; o.win.style.clipPath = '';
    if (!reduced()) home.animate([{opacity: .5}, {opacity: 0}], {duration: 200, fill: 'forwards'});
  };
  bar.addEventListener('pointerup', endBar);
  bar.addEventListener('pointercancel', endBar);

  // ---- App switcher: the open apps as cards, side by side.
  function renderSwitcher() {
    switcher.querySelectorAll('.bp-card').forEach(c => c.remove());
    switcher.classList.toggle('is-empty', !open.size);
    [...open.keys()].reverse().forEach((id, i) => {
      const app = APPS[id];
      const card = h('div', 'bp-card');
      card.dataset.app = id;
      card.style.setProperty('--i', i);
      const label = h('p', 'bp-card-label');
      const g = h('span', 'bp-card-icon'); g.style.background = app.bg; g.innerHTML = app.svg;
      label.append(g, h('span', null, app.name));
      const shot = h('button', 'bp-card-shot');
      shot.type = 'button';
      shot.setAttribute('aria-label', `Open ${app.name}`);
      shot.style.background = app.card || '#111';
      shot.append(preview(open.get(id).win), h('span', 'bp-card-title', app.name), h('span', 'bp-card-sub', app.blurb || ''));
      const x = h('button', 'bp-card-close', '✕');
      x.type = 'button';
      x.setAttribute('aria-label', `Close ${app.name}`);
      card.append(label, shot, x);
      switcher.append(card);
      shot.addEventListener('click', () => { if (card.dataset.dragged) return; closeSwitcher(id); });
      x.addEventListener('click', () => dismissCard(card, id));
      // Swipe a card up to close its app.
      let d = null;
      shot.addEventListener('pointerdown', e => { d = {y: e.clientY, id: e.pointerId, dy: 0}; delete card.dataset.dragged; });
      shot.addEventListener('pointermove', e => {
        if (!d || e.pointerId !== d.id) return;
        d.dy = Math.min(0, e.clientY - d.y);
        if (d.dy < -8) { card.dataset.dragged = '1'; shot.setPointerCapture(e.pointerId); }
        card.style.transform = `translateY(${d.dy}px)`;
        card.style.opacity = String(1 + d.dy / 300);
      });
      const end = e => {
        if (!d || e.pointerId !== d.id) return;
        const dy = d.dy; d = null;
        if (dy < -90) dismissCard(card, id);
        else { anim(card, [{transform: card.style.transform}, {transform: 'none'}], SNAP); card.style.transform = ''; card.style.opacity = ''; }
        setTimeout(() => delete card.dataset.dragged, 0);
      };
      shot.addEventListener('pointerup', end);
      shot.addEventListener('pointercancel', end);
    });
    if (mode === 'switcher') fitCards();
  }
  // A card shows a copy of the app as it was left, scaled down, scroll and all.
  function preview(win) {
    const wrap = h('span', 'bp-card-clone');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.inert = true;
    const copy = win.cloneNode(true);
    copy.classList.remove('is-away');
    copy.style.transform = ''; copy.style.clipPath = '';
    copy.removeAttribute('inert');
    copy.querySelectorAll('[id]').forEach(el => {
      const old = el.id;
      el.id = `${old}-card`;
      copy.querySelectorAll(`[clip-path="url(#${old})"]`).forEach(x => x.setAttribute('clip-path', `url(#${old}-card)`));
    });
    copy.querySelectorAll('canvas').forEach((c, i) => {
      const src = win.querySelectorAll('canvas')[i];
      const img = h('span', 'bp-card-canvas');
      img.style.cssText = `width:${src.clientWidth}px;height:${src.clientHeight}px`;
      c.replaceWith(img);
    });
    copy.querySelectorAll('iframe').forEach(f => f.remove());
    wrap.style.setProperty('--sw', `${screen.clientWidth}px`);
    wrap.style.setProperty('--sh', `${screen.clientHeight}px`);
    wrap.append(copy);
    const from = win.querySelectorAll('*'), to = copy.querySelectorAll('*');
    requestAnimationFrame(() => from.forEach((el, i) => { if (el.scrollTop && to[i]) to[i].scrollTop = el.scrollTop; if (el.scrollLeft && to[i]) to[i].scrollLeft = el.scrollLeft; }));
    return wrap;
  }
  function fitCards() {
    switcher.querySelectorAll('.bp-card-shot').forEach(shot => shot.firstElementChild?.style.setProperty('--k', String(shot.clientWidth / screen.clientWidth)));
  }
  function dismissCard(card, id) {
    anim(card, [{transform: card.style.transform || 'none', opacity: 1}, {transform: 'translateY(-120%)', opacity: 0}], OUT).finished.then(() => {
      closeApp(id);
      if (!open.size) setTimeout(() => closeSwitcher(), 200);
    });
  }
  function openSwitcher({from} = {}) {
    renderSwitcher();
    if (current) { const o = open.get(current); o.win.style.transform = ''; o.win.style.clipPath = ''; away(o, true); }
    current = null;
    setMode('switcher');
    fitCards();
    home.getAnimations().forEach(a => a.cancel());
    if (!reduced()) {
      switcher.animate([{opacity: 0}, {opacity: 1}], {duration: 220, fill: 'backwards'});
      switcher.querySelectorAll('.bp-card').forEach((c, i) => c.animate([{transform: `translateY(${from ? 40 : 80}px) scale(.9)`, opacity: 0}, {transform: 'none', opacity: 1}], {...SOFT, delay: i * 40, fill: 'backwards'}));
    }
    switcher.querySelector('.bp-card-shot')?.focus({preventScroll: true});
  }
  function closeSwitcher(id) {
    if (id) { setMode('home'); launch(id, switcher.querySelector(`.bp-card[data-app="${id}"] .bp-card-shot`)); return; }
    setMode('home');
    if (!reduced()) home.animate([{opacity: 0, transform: 'scale(1.05)'}, {opacity: 1, transform: 'none'}], SOFT);
  }
  switcher.addEventListener('click', e => { if (e.target === switcher) closeSwitcher(); });

  // ---- Controls: pull down from the top right.
  function renderCC() {
    const paused = actions.isPaused(), batOn = actions.batVisible();
    const torchOn = root.classList.contains('torch');
    cc.innerHTML = '';
    const grid = h('div', 'bp-cc-grid');
    const tile = (label, sub, on, glyph, run, cls = '') => {
      const b = h('button', `bp-tile ${cls}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(!!on));
      b.innerHTML = `<span class="bp-tile-glyph" aria-hidden="true">${glyph}</span>`;
      b.append(h('span', 'bp-tile-label', label), h('span', 'bp-tile-sub', sub));
      b.addEventListener('click', () => { run(); setTimeout(renderCC, 60); });
      return b;
    };
    grid.append(
      tile('Motion', paused ? 'Paused' : 'On', !paused, paused ? 'Ⅱ' : '▶', () => actions.motion()),
      tile('The bat', batOn ? 'Flying' : 'Gone home', batOn, '🦇', () => actions.bat()),
      tile('Flashlight', torchOn ? 'On' : 'Off', torchOn, ICONS.torch, () => setTorch(!root.classList.contains('torch'))),
      tile('Colony', 'Release it', false, '⁂', async () => { await close(); actions.swarm(); }),
      tile('Skim', '30 seconds', false, '⚡', async () => { await close(); actions.skim(); }),
      tile('Wallpaper', WALLS[wall].name, true, '◐', () => { const keys = Object.keys(WALLS); api.setWall(keys[(keys.indexOf(wall) + 1) % keys.length]); })
    );
    const bright = h('label', 'bp-cc-slider');
    bright.append(h('span', null, 'Brightness'));
    const range = Object.assign(h('input'), {type: 'range', min: '30', max: '100', value: String(Math.round(100 - (parseFloat(screen.style.getPropertyValue('--dim')) || 0) * 100))});
    range.setAttribute('aria-label', 'Brightness');
    range.addEventListener('input', () => screen.style.setProperty('--dim', String(1 - range.value / 100)));
    bright.append(range);
    const now = h('button', 'bp-cc-now');
    now.type = 'button';
    now.innerHTML = '<span class="bp-cc-now-art" aria-hidden="true"></span>';
    const txt = h('span', 'bp-cc-now-text'); txt.append(h('b', null, 'Now building'), h('span', null, 'RoamRep · websites that feel like the place'));
    now.append(txt);
    now.addEventListener('click', () => launch('roamrep'));
    cc.append(grid, bright, now);
  }
  function setCC(on) {
    if (on) renderCC();
    screen.classList.toggle('cc-open', on);
    cc.inert = !on;
    if (on) cc.querySelector('button')?.focus({preventScroll: true});
  }
  $('.bp-icons').addEventListener('click', () => setCC(!screen.classList.contains('cc-open')));
  cc.addEventListener('click', e => { if (e.target === cc) setCC(false); });
  let ccDrag = null;
  screen.addEventListener('pointerdown', e => {
    const r = screen.getBoundingClientRect();
    if (e.clientY - r.top < r.height * .07 && e.clientX - r.left > r.width * .55 && !screen.classList.contains('cc-open')) ccDrag = {y: e.clientY, id: e.pointerId};
    else if (screen.classList.contains('cc-open') && e.target === cc) ccDrag = {y: e.clientY, id: e.pointerId, closing: true};
  });
  screen.addEventListener('pointermove', e => {
    if (!ccDrag || e.pointerId !== ccDrag.id) return;
    const dy = e.clientY - ccDrag.y;
    if (!ccDrag.closing && dy > 30) { setCC(true); ccDrag = null; }
    if (ccDrag?.closing && dy < -30) { setCC(false); ccDrag = null; }
  });
  screen.addEventListener('pointerup', () => { ccDrag = null; });

  function setTorch(on) {
    root.classList.toggle('torch', on);
    $('[data-torch]').setAttribute('aria-pressed', String(on));
    say(on ? 'Flashlight on' : 'Flashlight off', {icon: ICONS.torch, ms: 1200});
  }
  $('[data-torch]').addEventListener('click', () => setTorch(!root.classList.contains('torch')));
  root.addEventListener('pointermove', e => {
    root.style.setProperty('--tx', `${e.clientX}px`);
    root.style.setProperty('--ty', `${e.clientY}px`);
  }, {passive: true});

  // ---- Taps on anything that names an app.
  root.addEventListener('click', e => {
    const t = e.target.closest('[data-app]');
    if (t && !t.closest('.bp-card') && root.contains(t) && !t.classList.contains('bp-app')) { e.preventDefault(); launch(t.dataset.app, t); return; }
    if (e.target.closest('[data-search]')) { close().then(() => actions.palette()); return; }
    if (e.target.closest('[data-close]')) close();
  });

  // ---- Tilt toward the pointer, with glare across the glass.
  let tiltRaf = 0, tilt = {x: 0, y: 0};
  stage.addEventListener('pointermove', e => {
    if (reduced() || root.classList.contains('is-full') || barDrag || lockDrag) return;
    const r = device.getBoundingClientRect();
    const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    const k = inside ? .3 : 1;
    tilt = {x: clamp((e.clientX - (r.left + r.width / 2)) / r.width, -1, 1) * k, y: clamp((e.clientY - (r.top + r.height / 2)) / r.height, -1, 1) * k};
    if (!tiltRaf) tiltRaf = requestAnimationFrame(() => {
      tiltRaf = 0;
      device.style.setProperty('--rx', `${(-tilt.y * 7).toFixed(2)}deg`);
      device.style.setProperty('--ry', `${(tilt.x * 9).toFixed(2)}deg`);
      glare.style.setProperty('--gx', `${(50 + tilt.x * 40).toFixed(1)}%`);
      glare.style.setProperty('--gy', `${(30 + tilt.y * 30).toFixed(1)}%`);
    });
  });

  // ---- Keys: Esc steps back one layer at a time; Tab stays inside the phone.
  // Keys go to the phone while it is up, even when a tap left focus on the page.
  document.addEventListener('keydown', e => {
    if (!isOpen || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (root.querySelector('.bp-sheet.is-open')) { root.querySelector('.bp-sheet.is-open .bp-sheet-close')?.click(); return; }
      if (screen.classList.contains('cc-open')) setCC(false);
      else if (mode === 'app' && open.get(current)?.inst.back?.()) return;
      else if (mode === 'app') goHome();
      else if (mode === 'switcher') closeSwitcher();
      else close();
      return;
    }
    if (mode === 'lock' && ['Enter', ' ', 'ArrowUp'].includes(e.key) && (e.target === lock || e.target.closest('.bp-unlock'))) { e.preventDefault(); unlock(); return; }
    if (e.key === 'Tab') {
      const items = [...root.querySelectorAll('button, input, textarea, select, a[href], iframe, [tabindex]:not([tabindex="-1"])')].filter(el => !el.closest('[inert]') && !el.hidden && el.offsetParent !== null && !el.disabled);
      if (!items.length) return;
      const i = items.indexOf(document.activeElement);
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i === -1 || i === items.length - 1 ? 0 : i + 1);
      e.preventDefault();
      items[next].focus();
    }
  });
  lock.tabIndex = -1;

  // ---- Open and close: the phone flies in from below and settles.
  addEventListener('popstate', () => { if (isOpen && pushed) { pushed = false; close({fromHistory: true}); } });
  function openPhone(from) {
    if (isOpen) return;
    isOpen = true;
    opener = from || document.activeElement;
    root.hidden = false;
    root.classList.toggle('is-full', matchMedia('(max-width: 600px), (max-height: 520px)').matches);
    document.documentElement.classList.add('bp-noscroll');
    ctx.world?.setPaused?.(true);
    relock();
    tick(); clock = setInterval(tick, 10000);
    try { history.pushState({...history.state, phone: true}, ''); pushed = true; } catch {}
    if (!reduced()) {
      $('.bp-backdrop').animate([{opacity: 0}, {opacity: 1}], {duration: 380, easing: 'ease-out', fill: 'backwards'});
      device.animate([
        {transform: 'translate3d(0, 70vh, 0) rotateX(42deg) rotateZ(-6deg) scale(.84)', opacity: 0},
        {transform: 'translate3d(0, 0, 0) rotateX(0) rotateZ(0) scale(1)', opacity: 1}
      ], {...SOFT, duration: Math.max(700, SOFT.duration), fill: 'backwards'});
      $('.bp-aside').animate([{opacity: 0, transform: 'translateY(16px)'}, {opacity: 1, transform: 'none'}], {duration: 500, delay: 250, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'});
      root.querySelectorAll('.bp-note').forEach((n, i) => n.animate([{transform: 'translateY(30px) scale(.95)', opacity: 0}, {transform: 'none', opacity: 1}], {...BOUNCE, delay: 420 + i * 90, fill: 'backwards'}));
      setTimeout(() => say('Hi, I’m Bat’s phone', {icon: '<i class="bp-dot"></i>', ms: 1800}), 650);
    }
    setTimeout(() => (root.querySelector('.bp-unlock')).focus({preventScroll: true}), 50);
  }
  async function close({fromHistory = false} = {}) {
    if (!isOpen) return;
    isOpen = false;
    clearInterval(clock);
    if (!reduced()) {
      $('.bp-backdrop').animate([{opacity: 1}, {opacity: 0}], {duration: 300, fill: 'forwards'});
      $('.bp-aside').animate([{opacity: 1}, {opacity: 0}], {duration: 200, fill: 'forwards'});
      await device.animate([{transform: 'none', opacity: 1}, {transform: 'translate3d(0, 60vh, 0) rotateX(30deg) scale(.9)', opacity: 0}], {...OUT, duration: 340, fill: 'forwards'}).finished;
    }
    root.getAnimations({subtree: true}).forEach(a => a.cancel());
    root.hidden = true;
    root.classList.remove('torch');
    document.documentElement.classList.remove('bp-noscroll');
    ctx.world?.setPaused?.(ctx.motion.paused);
    for (const [, o] of open) away(o, true);
    if (pushed && !fromHistory) {
      pushed = false;
      await new Promise(resolve => { addEventListener('popstate', resolve, {once: true}); history.back(); setTimeout(resolve, 400); });
    }
    if (opener?.isConnected) opener.focus({preventScroll: true});
  }
  setMode('lock');
  return {open: openPhone, close};
}
