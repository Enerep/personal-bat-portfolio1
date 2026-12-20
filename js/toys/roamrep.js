// RoamRep: "Your place, in lights." Tap a place on the waterfront and its
// website opens on the phone, lit the way the place should feel. Name your
// own place and it gets an address, a sign on the quay and its own light.
import {createWharf, ORDER} from './roamrep-wharf.js';
import {createLight, LIGHTS} from './roamrep-light.js';

const MOODS = {
  ember: {
    tab: 'Kitchen', color: '#ff9a4a',
    caption: ['A kitchen should', 'feel like candlelight.'], sub: 'The glow of a table by the window, just before the first dish arrives.',
    kicker: 'Open tonight from six', name: 'Ember', line: 'Wood fire, candlelight and one long table.',
    items: [['Charred leeks', 'Brown butter, hazelnut'], ['Clay-pot rice', 'Smoked chilli, crispy shallot'], ['Burnt honey cake', 'Cultured cream']],
    hours: ['Tuesday to Sunday', 'Six till late'], cta: 'Book a table'
  },
  tide: {
    tab: 'Villa', color: '#4fdcd4',
    caption: ['A villa should', 'feel like the water.'], sub: 'Pool light moving under every word, the way it moves on the tiles.',
    kicker: 'Four rooms over the water', name: 'Tide', line: 'A pool that holds the sky, and the sea a step beyond it.',
    items: [['Sea room', 'Wakes up to the fishing boats'], ['Pool room', 'Two steps from the water'], ['Garden loft', 'Under the frangipani']],
    hours: ['Check in from two', 'Breakfast on the deck'], cta: 'Check dates'
  },
  luna: {
    tab: 'Bar', color: '#ff4fa3',
    caption: ['A bar should', 'feel like midnight.'], sub: 'Neon humming low over a glossy bar, wherever your guests scroll.',
    kicker: 'Tonight · slow disco', name: 'Luna', line: 'Vinyl, mezcal and the late tide.',
    items: [['Mezcal sour', 'Smoke, lime, salt'], ['Yuzu highball', 'Bright and very cold'], ['Pineapple, burnt', 'Rum, clove, a little fire']],
    hours: ['Thursday to Sunday', 'Nine till late'], cta: 'Find us'
  },
  morning: {
    tab: 'Café', color: '#ffbf4d',
    caption: ['A café should', 'feel like morning.'], sub: 'Sun through the leaves on a warm wall, before the first coffee.',
    kicker: 'Coffee from seven', name: 'Morning', line: 'Bread out of the oven at eight. A seat in the sun all day.',
    items: [['Flat white', 'House blend, oat if you like'], ['Banana bread', 'Brown butter, sea salt'], ['Cold brew tonic', 'Orange peel, ice']],
    hours: ['Every day', 'Seven till three'], cta: 'Order ahead'
  },
  yours: {
    tab: 'Yours', color: '#cdef6f',
    caption: ['Yours should', 'feel like yours.'], sub: 'Name your place and watch it light up. Every name finds its own light.',
    kicker: 'Opening soon', name: 'Your Place', line: 'Its own light, its own words and the way in.',
    items: [['Its own light', 'A living world drawn for your place'], ['What guests ask first', 'Hours, the menu and the way there'], ['One tap to come', 'Book, call or find the way']],
    hours: ['roamrep.com/', 'Opening soon'], cta: 'Make it real'
  }
};
const DEMO_NAMES = ['Bat’s Noodle Bar', 'Casa Ondas', 'Night Owl Records'];
const REAL = 'https://www.roamrep.com/#main-cta';

const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const slugify = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/, '') || 'your-place';
// Every name finds its own light: a base mood and a hue, both from its hash.
function lightFor(name) {
  const h = hash(name.trim().toLowerCase() || 'your place');
  return {base: LIGHTS[h % 4], deg: (h >>> 8) % 300 + 30};
}
// The same hue turn the shader makes, so the sign on the quay matches the phone.
function turn(color, deg) {
  const n = parseInt(color.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255);
  const a = deg * Math.PI / 180, k = 1 / Math.sqrt(3), ca = Math.cos(a), sa = Math.sin(a), d = (c[0] + c[1] + c[2]) * k * (1 - ca) * k;
  const out = [c[0] * ca + (k * c[2] - k * c[1]) * sa + d, c[1] * ca + (k * c[0] - k * c[2]) * sa + d, c[2] * ca + (k * c[1] - k * c[0]) * sa + d];
  return '#' + out.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
}
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

export default function roamrep(root, ctx) {
  const stage = root.querySelector('.wharf-stage');
  const canvas = root.querySelector('.wharf-canvas');
  const capTitle = root.querySelector('.wharf-cap-title'), capSub = root.querySelector('.wharf-cap-sub');
  const pin = root.querySelector('.wharf-pin'), pinSlug = pin.querySelector('b');
  const hint = root.querySelector('.wharf-hint');
  const phone = root.querySelector('.phone'), screen = root.querySelector('.phone-screen');
  const slugEl = root.querySelector('[data-slug]');
  const panel = root.querySelector('.wharf-phone');
  const tabs = [...root.querySelectorAll('.wharf-tabs [role="tab"]')];
  const input = root.querySelector('.wharf-name input');
  const lightCanvas = root.querySelector('.phone-light');

  let mood = 'ember', name = '', light = lightFor('');
  let time = 0, last = performance.now(), raf = 0, visible = false, settle = 0;
  const weights = [1, 0, 0, 0], target = [1, 0, 0, 0];
  let hue = 0, hueTarget = 0;
  let touched = false, tour = 0, typing = 0, demo = 0;

  const wharf = createWharf(canvas, {
    onPick: key => { interact(); select(key, true); },
    onHover: (key, dragging) => { if (dragging) interact(); wake(); }
  });
  let gpu = null;
  try { gpu = createLight(lightCanvas); } catch (error) { console.warn('RoamRep light is off.', error); }
  phone.classList.toggle('has-light', !!gpu);
  lightCanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gpu = null; phone.classList.remove('has-light'); });

  // ---- The phone's website.
  function renderSite(m, key) {
    const site = el('div', 'phone-site');
    site.dataset.base = key === 'yours' ? light.base : key;
    site.classList.toggle('is-yours', key === 'yours');
    site.style.setProperty('--hue', `${key === 'yours' ? light.deg : 0}deg`);
    const d = (node, i) => { node.style.setProperty('--d', i); node.classList.add('ps-in'); return node; };
    const isYours = key === 'yours';
    const title = isYours ? (name.trim() || m.name) : m.name;
    site.append(el('div', 'ps-hero'));
    site.append(d(el('p', 'ps-kicker', m.kicker), 0));
    const h = d(el('p', 'ps-name'), 1);
    h.setAttribute('role', 'heading'); h.setAttribute('aria-level', '4');
    h.style.setProperty('--len', [...title].length);
    [...title].forEach((ch, i) => { const s = el('span', null, ch === ' ' ? '\u00a0' : ch); s.style.setProperty('--i', i); h.append(s); });
    site.append(h);
    site.append(d(el('p', 'ps-line', m.line), 2));
    const menu = d(el('ul', 'ps-menu'), 3);
    m.items.forEach(([a, b]) => { const li = el('li'); li.append(el('b', null, a), el('span', null, b)); menu.append(li); });
    site.append(menu);
    const foot = d(el('div', 'ps-foot'), 4);
    const hours = el('p');
    hours.append(isYours ? `roamrep.com/${slugify(name || m.name)}` : m.hours[0], el('br'), m.hours[1]);
    let cta;
    if (isYours) {
      cta = el('a', 'ps-cta', `${m.cta} ↗`);
      Object.assign(cta, {href: REAL, target: '_blank', rel: 'noopener noreferrer'});
    } else {
      cta = el('button', 'ps-cta', m.cta);
      cta.type = 'button';
      cta.addEventListener('click', () => ctx.toast(`${m.name} is one of RoamRep’s showcase places. Yours can be real.`));
    }
    foot.append(hours, cta);
    site.append(foot);
    return site;
  }
  function swapSite(instant) {
    const m = MOODS[mood];
    const next = renderSite(m, mood);
    screen.querySelectorAll('.phone-site').forEach(old => {
      if (instant || ctx.motion.paused) { old.remove(); return; }
      old.classList.add('is-out'); old.setAttribute('aria-hidden', 'true');
      setTimeout(() => old.remove(), 420);
    });
    screen.append(next);
  }
  // Retitle in place while typing, so the letters light up one by one.
  function retitle() {
    const site = screen.querySelector('.phone-site:not(.is-out)');
    const h = site?.querySelector('.ps-name');
    if (!h) return swapSite(true);
    const title = name.trim() || MOODS.yours.name;
    const old = [...h.children].map(s => s.textContent).join('').replace(/\u00a0/g, ' ');
    let same = 0;
    while (same < old.length && same < title.length && old[same] === title[same]) same++;
    [...h.children].slice(same).forEach(s => s.remove());
    [...title].slice(same).forEach((ch, i) => { const s = el('span', 'is-new', ch === ' ' ? '\u00a0' : ch); s.style.setProperty('--i', i); h.append(s); });
    h.style.setProperty('--len', [...title].length);
    const p = site.querySelector('.ps-foot p');
    if (p) p.firstChild.textContent = `roamrep.com/${slugify(name)}`;
  }

  function applyLight() {
    const base = mood === 'yours' ? light.base : mood;
    LIGHTS.forEach((k, i) => { target[i] = k === base ? 1 : 0; });
    hueTarget = mood === 'yours' ? light.deg * Math.PI / 180 : 0;
    phone.dataset.mood = mood;
    phone.dataset.base = base;
    phone.style.setProperty('--hue', `${mood === 'yours' ? light.deg : 0}deg`);
    const live = screen.querySelector('.phone-site:not(.is-out)');
    if (live && mood === 'yours') { live.dataset.base = base; live.style.setProperty('--hue', `${light.deg}deg`); }
    const tint = turn(MOODS[light.base].color, light.deg);
    root.style.setProperty('--mood', mood === 'yours' ? tint : MOODS[mood].color);
    root.style.setProperty('--yours', tint);
    wharf.setYours(name, tint);
    if (ctx.motion.paused) { target.forEach((v, i) => { weights[i] = v; }); hue = hueTarget; }
  }

  function select(key, fromUser = false) {
    if (!MOODS[key]) return;
    const changed = key !== mood;
    mood = key;
    const m = MOODS[key];
    tabs.forEach(t => { const on = t.dataset.mood === key; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    panel.setAttribute('aria-labelledby', `wharf-tab-${key}`);
    slugEl.textContent = key === 'yours' ? slugify(name) : key;
    pinSlug.textContent = slugEl.textContent;
    capTitle.replaceChildren(`${m.caption[0]} `, el('em', null, m.caption[1]));
    capSub.textContent = m.sub;
    if (changed && !ctx.motion.paused) {
      for (const n of [capTitle, capSub]) { n.classList.remove('is-in'); void n.offsetWidth; n.classList.add('is-in'); }
    }
    wharf.select(key);
    applyLight();
    if (changed) swapSite(false);
    if (fromUser && key === 'yours' && matchMedia('(pointer: fine)').matches) input.focus({preventScroll: true});
    settle = 1.4;
    wake();
  }

  function setName(value) {
    name = value.slice(0, 28);
    light = lightFor(name);
    if (mood !== 'yours') { select('yours'); return; }
    slugEl.textContent = pinSlug.textContent = slugify(name);
    applyLight();
    retitle();
    settle = 1.4;
    wake();
  }

  // ---- A short tour until the visitor touches anything.
  function interact() {
    if (touched) return;
    touched = true;
    clearTimeout(tour); clearInterval(typing);
    hint.classList.add('is-gone');
  }
  function scheduleTour() {
    clearTimeout(tour);
    if (touched || ctx.motion.paused || !visible) return;
    tour = setTimeout(() => {
      if (touched || !visible) return;
      const next = ORDER[(ORDER.indexOf(mood) + 1) % ORDER.length];
      if (next === 'yours') {
        select('yours');
        const target = DEMO_NAMES[demo++ % DEMO_NAMES.length];
        let n = 0;
        input.value = ''; setName('');
        clearInterval(typing);
        typing = setInterval(() => {
          if (touched) { clearInterval(typing); return; }
          input.value = target.slice(0, ++n); setName(input.value);
          if (n >= target.length) { clearInterval(typing); scheduleTour(); }
        }, 85);
      } else { select(next); scheduleTour(); }
    }, mood === 'yours' ? 3200 : 4600);
  }

  // ---- Events.
  tabs.forEach(t => t.addEventListener('click', () => { interact(); select(t.dataset.mood, true); }));
  root.querySelector('.wharf-tabs').addEventListener('keydown', event => {
    const i = tabs.findIndex(t => t.dataset.mood === mood);
    const n = {ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1}[event.key];
    if (n == null) return;
    event.preventDefault(); interact();
    const t = tabs[(n + tabs.length) % tabs.length];
    select(t.dataset.mood); t.focus();
  });
  input.addEventListener('focus', interact);
  input.addEventListener('input', () => { interact(); setName(input.value); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); select('yours'); } });
  root.addEventListener('pointerdown', interact, {passive: true});
  root.addEventListener('roam:name', () => { delete root.dataset.wantName; interact(); select('yours'); input.focus({preventScroll: true}); });

  // ---- Frame loop: both canvases, only while on screen.
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const still = ctx.motion.paused;
    if (!still) time += dt;
    let moving = false;
    for (let i = 0; i < 4; i++) {
      weights[i] += (target[i] - weights[i]) * (still ? 1 : 1 - Math.exp(-dt * 4.2));
      if (Math.abs(weights[i] - target[i]) > .002) moving = true;
    }
    hue += (hueTarget - hue) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    const busy = wharf.frame(time, still ? 1 : dt);
    gpu?.draw(time, weights.map(w => w / sum), hue);
    const p = wharf.pin(mood);
    if (p) { pin.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`; pin.classList.toggle('is-hidden', !p.visible); }
    settle = Math.max(0, settle - dt);
    if (visible && (!still || busy || moving || settle > 0)) raf = requestAnimationFrame(frame);
  }

  const reserve = () => {
    const wide = stage.clientWidth >= 700;
    wharf.reserveRight(wide ? panel.offsetWidth + 44 : 0);
    wharf.build();
    wake();
  };
  new ResizeObserver(reserve).observe(stage);
  document.fonts?.ready.then(() => { wharf.build(); wake(); });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { wake(); scheduleTour(); } else clearTimeout(tour);
  }, {threshold: .25}).observe(root);
  ctx.motion.on(() => { if (ctx.motion.paused) { clearTimeout(tour); target.forEach((v, i) => { weights[i] = v; }); hue = hueTarget; } else scheduleTour(); wake(); });

  select('ember');
  swapSite(true);
  if (root.dataset.wantName) root.dispatchEvent(new Event('roam:name'));
}
