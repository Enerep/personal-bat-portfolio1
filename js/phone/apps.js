// The phone's apps. Each app is mount(win, api) → {pause, resume, back, destroy};
// a shortcut has go (a chapter of this page) or run (an action) instead.
import {h, button, createPager, row, group} from './ui.js';
import {mountCamera} from './camera.js';
import {mountMarkets} from './markets.js';

const EMAIL = 'batcontact.help@gmail.com';
const ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ticks = (r1, r2, n = 12) => Array.from({length: n}, (_, i) => { const a = i / n * Math.PI * 2; return `M${(30 + Math.sin(a) * r1).toFixed(2)} ${(30 - Math.cos(a) * r1).toFixed(2)}L${(30 + Math.sin(a) * r2).toFixed(2)} ${(30 - Math.cos(a) * r2).toFixed(2)}`; }).join('');

const SVG = {
  messages: '<svg viewBox="0 0 60 60"><path d="M30 13c-10.5 0-19 6.9-19 15.4 0 4.9 2.8 9.2 7.2 12-.4 2.6-1.7 5-3.6 6.9 3.7-.2 7-1.6 9.6-3.6 1.9.5 3.8.7 5.8.7 10.5 0 19-6.9 19-15.4S40.5 13 30 13z" fill="#fff"/><text x="29" y="34.5" text-anchor="middle" font-size="15" font-weight="800" fill="#6a4fe0">b.</text></svg>',
  camera: '<svg viewBox="0 0 60 60"><path d="M22.5 18.5 25.5 13h9l3 5.5H44a6 6 0 0 1 6 6V42a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6V24.5a6 6 0 0 1 6-6z" fill="#e4e4ec"/><circle cx="30" cy="33" r="10.5" fill="#16161d"/><circle cx="30" cy="33" r="6.6" fill="#7c6cf0"/><path d="M30 26.4a6.6 6.6 0 0 1 6.6 6.6H30z" fill="#ff8a52"/><path d="M23.4 33A6.6 6.6 0 0 1 30 26.4V33z" fill="#64b8fc"/><circle cx="27.6" cy="30.4" r="1.7" fill="#fff" opacity=".85"/><circle cx="43.5" cy="24.5" r="1.8" fill="#ff8a52"/></svg>',
  photos: '<svg viewBox="0 0 60 60"><rect x="13" y="15" width="30" height="25" rx="4" fill="#fff" opacity=".5" transform="rotate(-9 28 27)"/><rect x="17" y="19" width="30" height="26" rx="4" fill="#fff"/><circle cx="39" cy="26.5" r="3.4" fill="#ff8a52"/><path d="M20.5 42 28.5 31l6 7 3.5-3.6 6.5 7.6z" fill="#fb489b"/></svg>',
  settings: `<svg viewBox="0 0 60 60"><g fill="#eceef3">${[0, 30, 60, 90, 120, 150].map(a => `<rect x="27" y="11" width="6" height="38" rx="2.2" transform="rotate(${a} 30 30)"/>`).join('')}<circle cx="30" cy="30" r="14.5"/></g><circle cx="30" cy="30" r="9" fill="#5b616e"/><circle cx="30" cy="30" r="5" fill="#eceef3"/></svg>`,
  markets: '<svg viewBox="0 0 60 60"><g fill="#78f0c8" opacity=".38"><rect x="14" y="42" width="5" height="8" rx="1.2"/><rect x="22" y="38" width="5" height="12" rx="1.2"/><rect x="30" y="41" width="5" height="9" rx="1.2"/><rect x="38" y="33" width="5" height="17" rx="1.2"/></g><path d="M11 36 21 28l8 5 18-17" fill="none" stroke="#78f0c8" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="47" cy="16" r="3.8" fill="#fff"/></svg>',
  maps: '<svg viewBox="0 0 60 60"><g fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="1.6"><path d="M2 44c10-6 18-2 26-8s14-14 30-12"/><path d="M2 53c12-6 20-1 30-7s14-10 26-8"/><path d="M6 30c8-4 14-2 20-8s12-10 24-10"/></g><path d="M13 49c6-2 9-8 14-10s9 0 12-6 4-9 6-11" fill="none" stroke="#fff" stroke-width="2.8" stroke-dasharray="3.2 3.6" stroke-linecap="round"/><path d="M45 7a7.5 7.5 0 0 1 7.5 7.5C52.5 20 45 27 45 27s-7.5-7-7.5-12.5A7.5 7.5 0 0 1 45 7z" fill="#ff5a6e"/><circle cx="45" cy="14.5" r="2.8" fill="#fff"/></svg>',
  notes: '<svg viewBox="0 0 60 60"><g stroke="#cfc9b8" stroke-width="1.8" stroke-linecap="round"><path d="M11 30h38M11 38h38M11 46h24"/></g><path d="m37.5 47.5 1.2-5 11-11 3.8 3.8-11 11z" fill="#ff8a52"/></svg>',
  clock: `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="23" fill="#fff"/><path d="${ticks(19.5, 21.5)}" stroke="#18181f" stroke-width="1.6" stroke-linecap="round"/><path class="ck-h" d="M30 30V18.5" stroke="#18181f" stroke-width="3.2" stroke-linecap="round"/><path class="ck-m" d="M30 30V12.5" stroke="#18181f" stroke-width="2.2" stroke-linecap="round"/><path class="ck-s" d="M30 34V11" stroke="#ff8a52" stroke-width="1.2" stroke-linecap="round"/><circle cx="30" cy="30" r="2.1" fill="#ff8a52"/></svg>`,
  mail: '<svg viewBox="0 0 60 60"><rect x="10" y="16.5" width="40" height="28" rx="5" fill="#fff"/><path d="m12 19.5 18 14 18-14" fill="none" stroke="#fb489b" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  roamrep: '<svg viewBox="0 0 60 60"><path d="M8 26q22-12 44 0" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/><g><circle cx="13" cy="27.5" r="3.6" fill="#ff8a52"/><circle cx="21.5" cy="23.5" r="3.6" fill="#37d6c8"/><circle cx="30" cy="22" r="3.6" fill="#ff4fa3"/><circle cx="38.5" cy="23.5" r="3.6" fill="#ffc24d"/><circle cx="47" cy="27.5" r="3.6" fill="#cdef6f"/></g><path d="M7 36h46" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/><g opacity=".3"><circle cx="13" cy="44" r="2.6" fill="#ff8a52"/><circle cx="21.5" cy="47" r="2.6" fill="#37d6c8"/><circle cx="30" cy="48" r="2.6" fill="#ff4fa3"/><circle cx="38.5" cy="47" r="2.6" fill="#ffc24d"/><circle cx="47" cy="44" r="2.6" fill="#cdef6f"/></g></svg>',
  intellectgrid: '<svg viewBox="0 0 60 60"><path d="M13 40c5-17 25-23 33-12s-12 21-21 9 6-23 21-15" fill="none" stroke="#ff8a52" stroke-width="5.2" stroke-linecap="round"/><path d="M13 40c5-17 25-23 33-12" fill="none" stroke="#ffd1b5" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></svg>',
  trialtrace: '<svg viewBox="0 0 60 60"><path d="M8 34h10l4-11 6 21 5-15 3 5h15" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="34" r="3.8" fill="#fff"/></svg>',
  galaxy: '<svg viewBox="0 0 60 60"><path d="M18 20 30 30l14-12M30 30l-8 14M30 30l14 10M18 20l-4 16" stroke="#ffd27a" stroke-opacity=".5" stroke-width="1.4"/><g fill="#ffd27a"><circle cx="30" cy="30" r="4.8"/><circle cx="18" cy="20" r="2.8"/><circle cx="44" cy="18" r="3.2"/><circle cx="22" cy="44" r="2.5"/><circle cx="44" cy="40" r="3"/><circle cx="14" cy="36" r="2"/></g><g fill="#fff" opacity=".6"><circle cx="50" cy="28" r="1"/><circle cx="36" cy="10" r="1"/><circle cx="34" cy="50" r="1"/></g></svg>',
  terminal: '<svg viewBox="0 0 60 60"><path d="m15 21.5 9.5 8.5-9.5 8.5" fill="none" stroke="#78f0c8" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M28.5 39.5h16" stroke="#78f0c8" stroke-width="3.8" stroke-linecap="round"/></svg>',
  lightlab: '<svg viewBox="0 0 60 60"><path d="M5 35.5 24 31" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="m29 13 13.5 25h-27z" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><g stroke-width="2.6" stroke-linecap="round"><path d="m36.5 27.5 17-6.5" stroke="#ff5a6e"/><path d="m37.5 29.5 17-2" stroke="#ffc24d"/><path d="m37.5 31.5 17 2.5" stroke="#78f0c8"/><path d="m36.5 33.5 17 7" stroke="#64b8fc"/></g></svg>',
  chess: '<svg viewBox="0 0 60 60"><path d="M21 47h20v-4c0-6-4-9-4-15 3 1 6 3 8 6l3-3c-2-8-8-15-17-16l-2-4-3 5c-3 2-6 6-7 11l-2 6 4 2 4-4c1 3 0 5-2 9-1 2-2 4-2 7z" fill="#2b1608"/><circle cx="31" cy="21" r="1.6" fill="#ffcfb0"/><rect x="18" y="47" width="26" height="4" rx="2" fill="#2b1608"/></svg>'
};

export const WALLS = {
  lilac: {name: 'Aurora'},
  ember: {name: 'Ember'},
  tide: {name: 'Tide'},
  lime: {name: 'Moss'},
  mono: {name: 'Graphite'}
};

// ------------------------------------------------------------ Messages
const INTRO = ['Hey 👋', 'You found my phone.', 'Ask me something. I wrote the answers ahead of time, so they’re quick.'];
const QA = [
  {id: 'who', q: 'Who are you?', keys: 'who name bat yourself about introduce', a: ['I’m Bat-Ochir. Call me Bat.', 'Founder and builder. I grow small ideas into working things.']},
  {id: 'now', q: 'What are you building?', keys: 'building build roamrep now startup company working', a: ['RoamRep: websites that feel like the place, for restaurants, cafés, bars and stays.', 'Every place gets its own address, like roamrep.com/your-place.'], link: {label: 'See it on the waterfront', go: '#roamrep'}},
  {id: 'hire', q: 'Can I hire you?', keys: 'hire job work contract freelance studio cost price team available', a: ['Yes, please.', 'My studio, IntellectGrid, makes launch pages, product stories and WebGL.', 'Or just email me. I read every email.'], link: {label: EMAIL, mail: true}},
  {id: 'made', q: 'What else have you made?', keys: 'made projects portfolio else other worldlayer trialtrace galaxy proofpatch', a: ['WorldLayer: 3D trek maps for tour operators.', 'TrialTrace traces drug × disease questions through trial registries.', 'Discovery Galaxy is a 3D Alzheimer’s evidence map. And ProofPatch runs checks and keeps the evidence.'], link: {label: 'Open Maps', app: 'maps'}},
  {id: 'fun', q: 'What do you do for fun?', keys: 'fun hobby hobbies free time chess sport sports basketball volleyball dance languages', a: ['Chess, basketball, volleyball and hip hop choreography.', 'I speak four languages. And I trade options, mostly QQQ.']},
  {id: 'honors', q: 'Any awards?', keys: 'award awards honors honours prize school graduate degree university grades contest hackathon', a: ['Summa cum laude.', '2nd place in the UNM / CNM app contest in 2023 with DiceDecide, and Top 8 at the .Human hackathon.', 'Plus 40+ certifications. I like rabbit holes.']},
  {id: 'real', q: 'Is this a real phone?', keys: 'real iphone phone apple fake toy how built made code', a: ['Ha, no. It’s a toy: HTML, CSS, a few springs and one WebGL shader.', 'No real apps, accounts or money. The camera does shoot real glass, though.'], link: {label: 'Open the camera', app: 'camera'}}
];
const STOP = new Set('you your are the and for what how can any did does have has with who'.split(' ').filter(w => w !== 'who'));
const HELLO = ['Hi! 👋', 'Pick a question below, or type one.'];
const FALLBACK = ['I’m a toy phone, so I only know a few answers.', 'Try one of these, or email me and the real me will answer.'];

function mountMessages(win, api) {
  const box = h('div', 'bp-app-in ms');
  box.innerHTML = `
    <header class="ms-head">
      <span class="ms-avatar" aria-hidden="true">b<i>.</i></span>
      <span class="ms-who"><b>Bat</b><small>Usually replies instantly</small></span>
    </header>
    <div class="ms-thread" role="log" aria-live="polite" aria-label="Conversation with Bat"></div>
    <div class="ms-chips" role="group" aria-label="Questions you can ask"></div>
    <form class="ms-compose"><input type="text" maxlength="140" placeholder="Message Bat" aria-label="Message Bat" enterkeyhint="send" autocomplete="off"><button type="submit" aria-label="Send">${ARROW}</button></form>`;
  win.append(box);
  const thread = box.querySelector('.ms-thread'), chips = box.querySelector('.ms-chips');
  const form = box.querySelector('form'), input = form.querySelector('input');
  const asked = new Set();
  const timers = new Set();
  let busy = false, gone = false;
  const wait = ms => new Promise(resolve => { const t = setTimeout(() => { timers.delete(t); resolve(); }, api.reduced ? Math.min(ms, 90) : ms); timers.add(t); });
  const stamp = h('p', 'ms-stamp');
  stamp.textContent = `Today ${new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit'}).format(new Date())}`;
  thread.append(stamp);

  function bubble(content, who) {
    const prev = thread.lastElementChild;
    if (prev?.classList.contains(`ms-b--${who}`)) prev.classList.add('no-tail');
    const b = h('div', `ms-b ms-b--${who}`);
    if (typeof content === 'string') b.textContent = content; else b.append(content);
    thread.append(b);
    if (!api.reduced) b.animate([{transform: `translate(${who === 'me' ? 10 : -10}px, 16px) scale(.6)`, opacity: 0}, {transform: 'none', opacity: 1}], {...api.spring.BOUNCE, fill: 'backwards'});
    thread.scrollTo({top: thread.scrollHeight, behavior: api.reduced ? 'auto' : 'smooth'});
    return b;
  }
  function typing() {
    const t = h('div', 'ms-typing');
    t.setAttribute('aria-label', 'Bat is typing');
    t.innerHTML = '<i></i><i></i><i></i>';
    thread.append(t);
    if (!api.reduced) t.animate([{transform: 'scale(.4)', opacity: 0}, {transform: 'none', opacity: 1}], {...api.spring.BOUNCE, fill: 'backwards'});
    thread.scrollTo({top: thread.scrollHeight, behavior: api.reduced ? 'auto' : 'smooth'});
    return t;
  }
  function linkButton(link) {
    const b = button('ms-link', null);
    b.innerHTML = `<span>${link.label}</span><span aria-hidden="true">${link.app ? '›' : '↗'}</span>`;
    b.addEventListener('click', () => {
      if (link.go) api.close().then(() => api.actions.goTo(link.go));
      else if (link.mail) api.actions.mail();
      else if (link.app) api.open(link.app);
    });
    return b;
  }
  async function batSays(lines, link) {
    for (const line of lines) {
      if (gone) return;
      const t = typing();
      await wait(420 + Math.min(900, line.length * 13));
      t.remove();
      bubble(line, 'bat');
      await wait(180);
    }
    if (link && !gone) bubble(linkButton(link), 'bat').classList.add('ms-b--link');
  }
  let receipt = null;
  async function say(text, lines, link, id) {
    if (busy) return;
    busy = true;
    renderChips();
    const mine = bubble(text, 'me');
    receipt?.remove();
    receipt = h('p', 'ms-receipt', 'Delivered');
    mine.after(receipt);
    await wait(520);
    receipt.textContent = 'Read just now';
    await wait(260);
    await batSays(lines, link);
    if (id) asked.add(id);
    busy = false;
    renderChips();
  }
  function renderChips() {
    chips.innerHTML = '';
    chips.classList.toggle('is-busy', busy);
    const left = QA.filter(q => !asked.has(q.id));
    const list = left.length ? left : [{q: 'Email Bat', mail: true}, {q: 'Ask again', reset: true}];
    list.forEach((qa, i) => {
      const b = button('ms-chip', qa.q);
      b.disabled = busy;
      b.style.setProperty('--i', i);
      b.addEventListener('click', () => {
        if (qa.mail) { api.actions.mail(); return; }
        if (qa.reset) { asked.clear(); renderChips(); return; }
        say(qa.q, qa.a, qa.link, qa.id);
      });
      chips.append(b);
    });
  }
  function match(text) {
    const t = text.toLowerCase();
    if (/^(hi|hey|hello|yo|sup|hiya|howdy)\b/.test(t) && t.length < 18) return {a: HELLO};
    const words = (t.match(/[a-z]+/g) || []).filter(w => !STOP.has(w));
    let best = null, top = 0;
    for (const qa of QA) {
      const keys = qa.keys.split(' ');
      const score = words.reduce((s, w) => s + (w.length > 2 && keys.some(k => k === w || (w.length > 4 && k.startsWith(w.slice(0, 5)))) ? 1 : 0), 0);
      if (score > top) { top = score; best = qa; }
    }
    return best || {a: FALLBACK, link: {label: EMAIL, mail: true}};
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    input.value = '';
    const m = match(text);
    say(text, m.a, m.link, m.id);
  });
  (async () => {
    busy = true;
    renderChips();
    await wait(380);
    await batSays(INTRO);
    busy = false;
    renderChips();
  })();
  return {destroy() { gone = true; timers.forEach(clearTimeout); }};
}

// ------------------------------------------------------------ Photos
const LIBRARY = [
  {src: 'assets/shots/intellectgrid-hero.jpg', w: 1600, h: 1000, title: 'IntellectGrid', text: 'The studio’s homepage: “Interfaces worth touching.”', album: 'Work'},
  {src: 'assets/shots/intellectgrid-lab.jpg', w: 1600, h: 1000, title: 'IntellectGrid lab', text: 'Studies from the studio’s lab.', album: 'Work'},
  {src: 'assets/shots/worldlayer-everest.jpg', w: 1600, h: 1000, title: 'WorldLayer · Everest Base Camp', text: '12 days and 115.1 km, drawn on 3D terrain.', album: 'Work'},
  {src: 'assets/shots/worldlayer-home.jpg', w: 1600, h: 1000, title: 'WorldLayer', text: '3D trek maps for tour operators.', album: 'Work'},
  {src: 'assets/light-lab-preview.webp', w: 1200, h: 900, title: 'Light Lab', text: 'A browser glass studio with shareable prints.', album: 'Work'},
  {src: 'assets/light-lab-ember.webp', w: 800, h: 600, title: 'Light Lab · ember', text: 'A knot of glass in ember light.', album: 'Work'},
  {src: 'assets/certs/cert-1.jpg', w: 1000, h: 792, title: 'Machine Learning', text: 'Stanford Online via Coursera, 2020', album: 'Certificates'},
  {src: 'assets/certs/cert-2.jpg', w: 1000, h: 792, title: 'Google IT Automation with Python', text: 'Coursera, 2020', album: 'Certificates'},
  {src: 'assets/certs/cert-3.jpg', w: 1000, h: 792, title: 'Google IT Support', text: 'Coursera, 2020', album: 'Certificates'},
  {src: 'assets/certs/cert-4.jpg', w: 1000, h: 792, title: 'Java (Basic)', text: 'HackerRank, 2020', album: 'Certificates'},
  {src: 'assets/certs/cert-5.jpg', w: 1000, h: 792, title: 'Data Science', text: 'Sololearn, 2020', album: 'Certificates'}
];
function mountPhotos(win, api) {
  const box = h('div', 'bp-app-in ph');
  box.innerHTML = `
    <header class="ph-head"><h2 tabindex="-1">Library</h2><p class="ph-count"></p></header>
    <div class="ph-scroll"></div>
    <div class="ph-viewer" hidden>
      <div class="ph-dim"></div>
      <div class="ph-strip" tabindex="0" aria-label="Photo"></div>
      <header class="ph-vbar"><button class="ph-back" type="button"><span aria-hidden="true">‹</span> Library</button><span class="ph-of"></span></header>
      <button class="ph-nav ph-nav--prev" type="button" aria-label="Previous photo">‹</button><button class="ph-nav ph-nav--next" type="button" aria-label="Next photo">›</button>
      <footer class="ph-cap"><b></b><span></span></footer>
    </div>`;
  win.append(box);
  const scroll = box.querySelector('.ph-scroll'), count = box.querySelector('.ph-count');
  const viewer = box.querySelector('.ph-viewer'), strip = box.querySelector('.ph-strip'), dim = box.querySelector('.ph-dim');
  const cap = box.querySelector('.ph-cap'), of = box.querySelector('.ph-of');
  let items = [], index = 0, thumbs = [];
  const all = () => [...api.photos.map(p => ({...p, album: 'Shot on this phone'})), ...LIBRARY];

  function render() {
    items = all();
    thumbs = [];
    scroll.innerHTML = '';
    count.textContent = `${items.length} photos`;
    if (!api.photos.length) {
      const empty = h('div', 'ph-empty');
      empty.append(h('p', null, 'Nothing shot on this phone yet.'));
      const b = button('ph-empty-go', 'Open the camera');
      b.dataset.app = 'camera';
      empty.append(b);
      scroll.append(h('h3', 'ph-album', 'Shot on this phone'), empty);
    }
    [...new Set(items.map(p => p.album))].forEach(name => {
      scroll.append(h('h3', 'ph-album', name));
      const grid = h('div', 'ph-grid');
      items.forEach((p, i) => {
        if (p.album !== name) return;
        const b = button('ph-thumb', null, p.title);
        const img = h('img');
        img.src = p.src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        b.append(img);
        b.addEventListener('click', () => view(i));
        thumbs[i] = b;
        grid.append(b);
      });
      scroll.append(grid);
    });
  }
  function caption(i) {
    index = i;
    cap.querySelector('b').textContent = items[i].title;
    cap.querySelector('span').textContent = items[i].text || '';
    of.textContent = `${i + 1} of ${items.length}`;
  }
  // Where an image of this aspect sits inside a slide (object-fit: contain).
  function fit(p, W, H) { const ar = p.w / p.h; const w = Math.min(W, H * ar); return {w, h: w / ar}; }
  function flight(i) {
    const t = thumbs[i]?.getBoundingClientRect(), s = strip.getBoundingClientRect();
    if (!t || !t.width) return null;
    const f = fit(items[i], s.width, s.height);
    const scale = Math.max(t.width / f.w, t.height / f.h);
    return {x: t.left + t.width / 2 - (s.left + s.width / 2), y: t.top + t.height / 2 - (s.top + s.height / 2), scale};
  }
  function view(i) {
    strip.innerHTML = '';
    items.forEach(p => {
      const f = h('figure', 'ph-slide');
      const img = h('img');
      img.src = p.src; img.alt = p.title; img.decoding = 'async';
      f.append(img);
      strip.append(f);
    });
    viewer.hidden = false;
    strip.scrollLeft = i * strip.clientWidth;
    caption(i);
    const fl = flight(i);
    if (!api.reduced && fl) {
      const img = strip.children[i].querySelector('img');
      img.animate([{transform: `translate(${fl.x}px, ${fl.y}px) scale(${fl.scale})`, borderRadius: '6px'}, {transform: 'none', borderRadius: '0px'}], api.spring.SNAP);
      dim.animate([{opacity: 0}, {opacity: 1}], {duration: 260, fill: 'backwards'});
      viewer.querySelectorAll('.ph-vbar, .ph-cap, .ph-nav').forEach(el => el.animate([{opacity: 0}, {opacity: 1}], {duration: 300, delay: 120, fill: 'backwards'}));
    }
    strip.focus({preventScroll: true});
  }
  async function shut({dy = 0, scale = 1} = {}) {
    const fl = flight(index);
    const img = strip.children[index]?.querySelector('img');
    if (!api.reduced && fl && img) {
      thumbs[index].style.opacity = '0';
      viewer.querySelectorAll('.ph-vbar, .ph-cap, .ph-nav').forEach(el => el.animate([{opacity: 1}, {opacity: 0}], {duration: 160, fill: 'forwards'}));
      dim.animate([{opacity: getComputedStyle(dim).opacity}, {opacity: 0}], {duration: 280, fill: 'forwards'});
      await img.animate([{transform: `translateY(${dy}px) scale(${scale})`}, {transform: `translate(${fl.x}px, ${fl.y}px) scale(${fl.scale})`, borderRadius: '6px'}], {...api.spring.SNAP, duration: Math.min(460, api.spring.SNAP.duration)}).finished;
      thumbs[index].style.opacity = '';
    }
    viewer.getAnimations({subtree: true}).forEach(a => a.cancel());
    viewer.hidden = true;
    dim.style.opacity = '';
    thumbs[index]?.focus({preventScroll: true});
  }
  strip.addEventListener('scroll', () => {
    const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
    if (i !== index && items[i]) caption(i);
  }, {passive: true});
  const go = d => { const i = Math.max(0, Math.min(items.length - 1, index + d)); strip.scrollTo({left: i * strip.clientWidth, behavior: api.reduced ? 'auto' : 'smooth'}); };
  viewer.querySelector('.ph-nav--prev').addEventListener('click', () => go(-1));
  viewer.querySelector('.ph-nav--next').addEventListener('click', () => go(1));
  viewer.querySelector('.ph-back').addEventListener('click', () => shut());
  strip.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // Drag down to put a photo back; with a mouse, drag sideways to flip through.
  let d = null;
  strip.addEventListener('pointerdown', e => { if (!e.button) d = {x: e.clientX, y: e.clientY, id: e.pointerId, axis: null, left: strip.scrollLeft, mouse: e.pointerType === 'mouse'}; });
  strip.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 8) { d.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; if (d.axis === 'y' || d.mouse) strip.setPointerCapture(e.pointerId); if (d.mouse) strip.style.scrollSnapType = 'none'; }
    if (d.axis === 'x' && d.mouse) strip.scrollLeft = d.left - dx;
    if (d.axis === 'y') {
      const img = strip.children[index].querySelector('img');
      const s = Math.max(.6, 1 - Math.abs(dy) / 900);
      img.style.transform = `translate(${dx * .5}px, ${dy}px) scale(${s})`;
      dim.style.opacity = String(Math.max(0, 1 - Math.abs(dy) / 320));
      d.dy = dy; d.scale = s;
    }
  });
  const end = e => {
    if (!d || e.pointerId !== d.id) return;
    const g = d; d = null;
    if (g.axis === 'x' && g.mouse) { strip.style.scrollSnapType = ''; go(0); }
    if (g.axis === 'y') {
      const img = strip.children[index].querySelector('img');
      img.style.transform = '';
      if (Math.abs(g.dy) > 90) shut({dy: g.dy, scale: g.scale});
      else { dim.style.opacity = ''; if (!api.reduced) img.animate([{transform: `translateY(${g.dy}px) scale(${g.scale})`}, {transform: 'none'}], api.spring.SNAP); }
    }
  };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', end);
  render();
  const off = api.on(kind => { if (kind === 'photos') render(); });
  return {
    back() { if (!viewer.hidden) { shut(); return true; } return false; },
    destroy: off
  };
}

// ------------------------------------------------------------ Maps
function mountMaps(win, api) {
  const box = h('div', 'bp-app-in mp');
  box.innerHTML = `
    <div class="mp-map"><img src="assets/shots/worldlayer-everest.jpg" alt="WorldLayer’s Everest Base Camp route drawn on 3D terrain" decoding="async"></div>
    <div class="mp-search" aria-hidden="true"><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m10.8 10.8 3.6 3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Everest Base Camp</span></div>
    <section class="mp-sheet" aria-label="Route details">
      <button class="mp-grab" type="button" aria-label="Show or hide route details"><i></i></button>
      <p class="mp-kicker">WorldLayer · 3D trek map</p>
      <h2 class="mp-title" tabindex="-1">Everest Base Camp</h2>
      <p class="mp-sub">The real embed, as it sits on a tour operator’s page. Drag the terrain, pick a day, or press play.</p>
      <div class="mp-stats"><span><b>12</b>days</span><span><b>115.1</b>km</span><span><b>5,644</b>m high</span></div>
      <div class="mp-actions"><button class="mp-go" type="button"><span class="mp-ring" aria-hidden="true"></span><span>Load the live 3D map</span></button><a class="mp-out" href="https://www.worldlayer.si/" target="_blank" rel="noopener noreferrer">WorldLayer ↗</a></div>
      <p class="mp-credit">Map data from OpenStreetMap, terrain from Mapzen and SRTM.</p>
    </section>`;
  win.append(box);
  const map = box.querySelector('.mp-map'), sheet = box.querySelector('.mp-sheet'), go = box.querySelector('.mp-go');
  const peek = on => sheet.classList.toggle('is-peek', on);
  box.querySelector('.mp-grab').addEventListener('click', () => peek(!sheet.classList.contains('is-peek')));
  let d = null;
  sheet.addEventListener('pointerdown', e => { if (!e.target.closest('a, .mp-go')) d = {y: e.clientY, id: e.pointerId}; });
  sheet.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y;
    if (dy > 36) { peek(true); d = null; } else if (dy < -36) { peek(false); d = null; }
  });
  sheet.addEventListener('pointerup', () => { d = null; });
  go.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = 'https://www.worldlayer.si/treks/everest-base-camp/?embed';
    frame.title = 'WorldLayer: interactive 3D map of the Everest Base Camp trek';
    frame.allow = 'fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    go.disabled = true;
    go.lastElementChild.textContent = 'Loading terrain…';
    map.classList.add('is-loading');
    frame.addEventListener('load', () => {
      map.classList.remove('is-loading');
      map.classList.add('is-live');
      go.lastElementChild.textContent = 'Live';
      api.say('3D map is live', {icon: '<i style="background:#64b8fc"></i>', ms: 1600});
      setTimeout(() => peek(true), 500);
    }, {once: true});
    map.append(frame);
  });
  return {};
}

// ------------------------------------------------------------ Notes
const NOTES = [
  {id: 'now', title: 'Now', when: 'Today', pinned: true, body: [
    {p: 'Building RoamRep: websites that feel like the place.'},
    {check: 'Ember, a kitchen in candlelight', done: true},
    {check: 'Tide, a villa by the pool', done: true},
    {check: 'Luna, a bar in neon', done: true},
    {check: 'Morning, a café in the sun', done: true},
    {check: 'Yours', done: false}
  ]},
  {id: 'away', title: 'Away from the screen', when: 'Yesterday', body: [
    {li: 'Chess. Try the mate in two on this page.'}, {li: 'Basketball and volleyball'}, {li: 'Hip hop choreography'}, {li: 'Four languages'}, {li: 'Options, mostly QQQ'}
  ]},
  {id: 'oneday', title: 'One day', when: 'Sunday', body: [
    {p: 'Live in Southeast Asia.'}, {p: 'RoamRep’s Bali and Bangkok guides are a start.'}
  ]},
  {id: 'proud', title: 'Proud of', when: 'Friday', body: [
    {li: 'Summa cum laude'}, {li: '2nd place, UNM / CNM app contest, 2023, with DiceDecide'}, {li: 'Top 8, .Human university hackathon'}, {li: '40+ certifications, including Stanford ML'}
  ]},
  {id: 'phone', title: 'How this phone works', when: 'Dec 2026', body: [
    {p: 'No frameworks. Every spring is solved once and sampled into a CSS linear() curve.'},
    {p: 'Apps grow out of their icons with clip-path. The bar at the bottom is a real gesture: flick it up to go home, hold it halfway for open apps.'},
    {p: 'The camera runs Light Lab’s ray-traced glass shader, so every photo is rendered when you press the shutter.'}
  ]}
];
const PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m13.5 6.5 4 4" stroke="currentColor" stroke-width="2"/></svg>';
function mountNotes(win, api) {
  const box = h('div', 'bp-app-in nt');
  win.append(box);
  const pager = createPager(box, api);
  let draft = '';
  try { draft = localStorage.getItem('bb-phone-note') || ''; } catch {}
  const state = Object.fromEntries(NOTES.map(n => [n.id, n.body.map(b => b.done)]));
  const preview = n => n.body.map(b => b.p || b.li || b.check).join(' · ');

  function list() {
    const p = pager.page({title: 'Notes', large: true});
    const sections = [['Pinned', NOTES.filter(n => n.pinned)], ['Notes', NOTES.filter(n => !n.pinned)]];
    const render = () => {
      p.body.querySelectorAll('.ls-wrap, .nt-count').forEach(el => el.remove());
      if (draft.trim()) sections[1][1] = [{id: 'draft', title: draft.trim().split('\n')[0].slice(0, 40), when: 'Just now', body: [{p: draft}]}, ...NOTES.filter(n => !n.pinned)];
      sections.forEach(([title, notes]) => {
        p.body.append(group(notes.map(n => {
          const r = row({label: n.title, chevron: true, onClick: () => n.id === 'draft' ? compose() : open(n)});
          r.classList.add('nt-row');
          r.querySelector('.ls-label').append(h('small', null, `${n.when}  ${preview(n)}`));
          return r;
        }), {title}));
      });
      p.body.append(h('p', 'nt-count', `${NOTES.length + (draft.trim() ? 1 : 0)} notes`));
    };
    render();
    p.onShow = render;
    const fab = button('nt-new', null, 'New note');
    fab.innerHTML = PENCIL;
    fab.addEventListener('click', compose);
    p.el.append(fab);
    return p;
  }
  function open(n) {
    const p = pager.page({title: '', back: 'Notes'});
    const art = h('article', 'nt-note');
    art.append(h('p', 'nt-when', n.when), Object.assign(h('h3', 'nt-title', n.title)));
    const ul = h('ul', 'nt-list');
    n.body.forEach((b, i) => {
      if (b.p) art.append(h('p', 'nt-p', b.p));
      if (b.li) { ul.append(h('li', null, b.li)); art.append(ul); }
      if (b.check) {
        const c = button('nt-check', null);
        c.setAttribute('role', 'checkbox');
        const set = v => { state[n.id][i] = v; c.setAttribute('aria-checked', String(v)); };
        set(!!state[n.id][i]);
        c.innerHTML = `<span class="nt-box" aria-hidden="true"></span><span class="nt-text"></span>`;
        c.querySelector('.nt-text').textContent = b.check;
        c.addEventListener('click', () => {
          set(!state[n.id][i]);
          if (!api.reduced) c.querySelector('.nt-box').animate([{transform: 'scale(.6)'}, {transform: 'none'}], api.spring.BOUNCE);
          if (n.id === 'now' && i === 5 && state[n.id][i]) api.say('Yours, in lights', {icon: '<i style="background:#cdef6f"></i>', ms: 1800});
        });
        art.append(c);
      }
    });
    p.body.append(art);
    pager.push(p);
  }
  function compose() {
    const p = pager.page({title: '', back: 'Notes'});
    const area = h('textarea', 'nt-area');
    area.placeholder = 'Leave Bat a note…';
    area.setAttribute('aria-label', 'Your note');
    area.maxLength = 1200;
    area.value = draft;
    area.addEventListener('input', () => { draft = area.value; try { localStorage.setItem('bb-phone-note', draft); } catch {} });
    const send = button('nt-send', 'Send to Bat ↗');
    send.addEventListener('click', () => {
      const body = encodeURIComponent(area.value.trim() || 'Hi Bat!');
      location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('A note from your phone')}&body=${body}`;
    });
    const foot = h('p', 'nt-hint', 'It stays on this device until you send it.');
    p.body.append(area, send, foot);
    pager.push(p);
    setTimeout(() => area.focus({preventScroll: true}), api.reduced ? 0 : 320);
  }
  pager.push(list(), {instant: true});
  return {back: () => pager.pop()};
}

// ------------------------------------------------------------ Clock
const CITIES = [
  {name: 'Bali', tz: 'Asia/Makassar', note: 'A RoamRep guide'},
  {name: 'Bangkok', tz: 'Asia/Bangkok', note: 'A RoamRep guide'},
  {name: 'Kathmandu', tz: 'Asia/Kathmandu', note: 'Gateway to the Everest trek'},
  {name: 'Albuquerque', tz: 'America/Denver', note: 'The app contest, 2023'}
];
function zoned(tz, now) {
  const o = {};
  new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'}).formatToParts(now).forEach(p => { o[p.type] = +p.value; });
  const local = Date.UTC(o.year, o.month - 1, o.day, o.hour % 24, o.minute, o.second);
  return {secs: (o.hour % 12) * 3600 + o.minute * 60 + o.second + now.getMilliseconds() / 1000, offset: Math.round((local - (now.getTime() - now.getMilliseconds())) / 60000 / 15) * 15, day: o.day};
}
const face = (cls = '') => `<svg class="ck-face ${cls}" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="29" class="ck-dial"/><path d="${ticks(25, 27.5, 60)}" class="ck-min"/><path d="${ticks(22.5, 27.5)}" class="ck-hour"/><path class="ck-h" d="M30 31.5V16"/><path class="ck-m" d="M30 31.5V7.5"/><path class="ck-s" d="M30 36V5"/><circle cx="30" cy="30" r="1.8" class="ck-pin"/></svg>`;
function setHands(el, secs, reduced) {
  const hands = [['.ck-h', 43200, secs], ['.ck-m', 3600, secs % 3600], ['.ck-s', 60, secs % 60]];
  hands.forEach(([sel, period, t]) => {
    const hand = el.querySelector(sel);
    if (!hand) return;
    if (reduced) { hand.style.animation = 'none'; hand.style.transform = `rotate(${(t / period * 360).toFixed(2)}deg)`; }
    else { hand.style.transform = ''; hand.style.animation = `bp-turn ${period}s linear ${-t}s infinite`; }
  });
}
function mountClock(win, api) {
  const box = h('div', 'bp-app-in ck');
  box.innerHTML = `
    <div class="ck-tabs" role="tablist" aria-label="Clock"><button type="button" role="tab" aria-selected="true" data-tab="world">World clock</button><button type="button" role="tab" aria-selected="false" data-tab="watch">Stopwatch</button></div>
    <section class="ck-world" role="tabpanel" aria-label="World clock"></section>
    <section class="ck-watch" role="tabpanel" aria-label="Stopwatch" hidden>
      <div class="ck-ring">${face('ck-face--watch')}<p class="ck-digits" aria-live="off">00:00<small>.00</small></p></div>
      <div class="ck-buttons"><button type="button" class="ck-lap" disabled>Lap</button><button type="button" class="ck-start">Start</button></div>
      <ol class="ck-laps" aria-label="Laps"></ol>
    </section>`;
  win.append(box);
  const world = box.querySelector('.ck-world'), watch = box.querySelector('.ck-watch');
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const fmt = tz => new Intl.DateTimeFormat(undefined, {timeZone: tz, hour: 'numeric', minute: '2-digit'});
  let timer = 0;

  function renderWorld() {
    const now = new Date();
    const me = zoned(here, now);
    world.innerHTML = '';
    const big = h('div', 'ck-big');
    big.innerHTML = face('ck-face--big');
    setHands(big, me.secs, api.reduced);
    const city = here.split('/').pop().replace(/_/g, ' ');
    big.append(Object.assign(h('p', 'ck-here'), {innerHTML: `<b>${fmt(here).format(now)}</b><span>Here · ${city}</span>`}));
    world.append(big);
    const ul = h('ul', 'ck-cities');
    CITIES.forEach((c, i) => {
      const z = zoned(c.tz, now);
      const diff = (z.offset - me.offset) / 60;
      const dayWord = z.day === me.day ? 'Today' : (z.offset > me.offset ? 'Tomorrow' : 'Yesterday');
      const hrs = diff === 0 ? 'same time' : `${diff > 0 ? '+' : '−'}${Math.abs(diff) % 1 ? Math.abs(diff).toFixed(2).replace(/\.?0+$/, '').replace('.75', ':45').replace('.5', ':30').replace('.25', ':15') : Math.abs(diff)} h`;
      const li = h('li', 'ck-city');
      li.style.setProperty('--i', i);
      li.innerHTML = `${face()}<span class="ck-name"><small>${dayWord}, ${hrs}</small><b>${c.name}</b><small>${c.note}</small></span><span class="ck-time">${fmt(c.tz).format(now)}</span>`;
      setHands(li, z.secs, api.reduced);
      ul.append(li);
    });
    world.append(ul);
  }
  // Stopwatch.
  const digits = box.querySelector('.ck-digits'), startB = box.querySelector('.ck-start'), lapB = box.querySelector('.ck-lap'), laps = box.querySelector('.ck-laps');
  const watchFace = box.querySelector('.ck-face--watch');
  let running = false, t0 = 0, acc = 0, raf = 0, lapAt = 0;
  const lapTimes = [];
  const elapsed = () => acc + (running ? performance.now() - t0 : 0);
  const show = ms => { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, c = Math.floor(ms / 10) % 100; return [`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, `.${String(c).padStart(2, '0')}`]; };
  function paint() {
    raf = 0;
    const ms = elapsed();
    const [a, b] = show(ms);
    digits.firstChild.textContent = a;
    digits.lastChild.textContent = b;
    watchFace.querySelector('.ck-s').style.transform = `rotate(${(ms / 60000 * 360 % 360).toFixed(2)}deg)`;
    watchFace.querySelector('.ck-m').style.transform = `rotate(${(ms / 3600000 * 360 % 360).toFixed(2)}deg)`;
    if (running && !watch.hidden) raf = requestAnimationFrame(paint);
  }
  startB.addEventListener('click', () => {
    running = !running;
    if (running) { t0 = performance.now(); paint(); } else { acc += performance.now() - t0; cancelAnimationFrame(raf); raf = 0; paint(); }
    startB.textContent = running ? 'Stop' : 'Start';
    startB.classList.toggle('is-on', running);
    lapB.textContent = running || !elapsed() ? 'Lap' : 'Reset';
    lapB.disabled = !running && !elapsed();
  });
  lapB.addEventListener('click', () => {
    if (!running) { acc = 0; lapAt = 0; lapTimes.length = 0; laps.innerHTML = ''; lapB.textContent = 'Lap'; lapB.disabled = true; paint(); return; }
    const now = elapsed();
    lapTimes.unshift(now - lapAt);
    lapAt = now;
    laps.innerHTML = '';
    const best = Math.min(...lapTimes), worst = Math.max(...lapTimes);
    lapTimes.forEach((t, i) => {
      const li = h('li', lapTimes.length > 2 && t === best ? 'is-best' : lapTimes.length > 2 && t === worst ? 'is-worst' : '');
      li.append(h('span', null, `Lap ${lapTimes.length - i}`), h('span', null, show(t).join('')));
      laps.append(li);
    });
    if (!api.reduced) laps.firstChild.animate([{transform: 'translateY(-10px)', opacity: 0}, {transform: 'none', opacity: 1}], api.spring.SOFT);
  });
  box.querySelectorAll('[role=tab]').forEach(t => t.addEventListener('click', () => {
    box.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    world.hidden = t.dataset.tab !== 'world';
    watch.hidden = t.dataset.tab !== 'watch';
    if (!world.hidden) renderWorld(); else paint();
  }));
  const start = () => { renderWorld(); clearInterval(timer); timer = setInterval(() => { if (!world.hidden) renderWorld(); }, api.reduced ? 15000 : 30000); };
  start();
  return {
    pause() { clearInterval(timer); cancelAnimationFrame(raf); raf = 0; },
    resume() { start(); if (running) paint(); },
    destroy() { clearInterval(timer); cancelAnimationFrame(raf); }
  };
}

// ------------------------------------------------------------ Settings
const GLYPH = {
  motion: '<svg viewBox="0 0 20 20"><path d="M6 4.5v11l9-5.5z" fill="#fff"/></svg>',
  bat: '<svg viewBox="0 0 20 20"><path d="M10 13c-1-1.6-3-2.4-5-1.6.4-1.7-.3-3.3-2-4.4 2.7-.2 4.6.6 5.6 2.2l.5-1.7.9 1 .9-1 .5 1.7c1-1.6 2.9-2.4 5.6-2.2-1.7 1.1-2.4 2.7-2 4.4-2-.8-4 0-5 1.6z" fill="#fff"/></svg>',
  torch: '<svg viewBox="0 0 20 20"><path d="M6.5 2h7l-1 5h-5zM7.8 8h4.4l-.7 9.2a1.5 1.5 0 0 1-3 0z" fill="#fff"/></svg>',
  wall: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#fff" stroke-width="2"/><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" fill="#fff"/></svg>',
  skim: '<svg viewBox="0 0 20 20"><path d="M11 2 4 11h5l-1 7 7-9h-5z" fill="#fff"/></svg>',
  search: '<svg viewBox="0 0 20 20"><circle cx="9" cy="9" r="5" fill="none" stroke="#fff" stroke-width="2"/><path d="m13 13 4 4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 20 20"><path d="M6.5 9V7a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="#fff" stroke-width="2"/><rect x="4.5" y="8.5" width="11" height="8.5" rx="2" fill="#fff"/></svg>',
  info: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M10 9v5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="6.3" r="1.2" fill="#fff"/></svg>',
  mail: '<svg viewBox="0 0 20 20"><rect x="3" y="5" width="14" height="10" rx="2" fill="#fff"/><path d="m4 6 6 5 6-5" fill="none" stroke="#e8578f" stroke-width="1.6"/></svg>',
  link: '<svg viewBox="0 0 20 20"><path d="M8.5 11.5 11.5 8.5M7 9.5 5.5 11a2.5 2.5 0 0 0 3.5 3.5l1.5-1.5M13 10.5l1.5-1.5A2.5 2.5 0 0 0 11 5.5L9.5 7" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>'
};
function mountSettings(win, api) {
  const box = h('div', 'bp-app-in st');
  win.append(box);
  const pager = createPager(box, api);
  const a = api.actions;
  function root() {
    const p = pager.page({title: 'Settings', large: true});
    const render = () => {
      p.body.querySelectorAll('.ls-wrap, .st-me').forEach(el => el.remove());
      const me = button('st-me', null, 'Bat-Ochir: contact');
      me.innerHTML = '<span class="st-avatar" aria-hidden="true">b<i>.</i></span><span class="st-me-text"><b>Bat-Ochir</b><small>Founder of RoamRep. This is my phone (a toy one).</small></span><span class="ls-chev" aria-hidden="true">›</span>';
      me.addEventListener('click', contact);
      p.body.append(me);
      p.body.append(group([
        row({icon: GLYPH.motion, tint: '#7b5cf0', label: 'Motion', toggle: {get: () => !a.isPaused(), set: () => a.motion()}}),
        row({icon: GLYPH.bat, tint: '#3a3346', label: 'The bat', toggle: {get: () => a.batVisible(), set: () => a.bat()}}),
        row({icon: GLYPH.torch, tint: '#e3a23b', label: 'Flashlight', toggle: {get: () => api.torch(), set: v => api.torch(v)}})
      ], {title: 'This page', foot: 'These change the real site behind the phone.'}));
      p.body.append(group([
        row({icon: GLYPH.wall, tint: '#3f7fd8', label: 'Wallpaper', value: WALLS[api.wall]?.name, chevron: true, onClick: wallpaper})
      ]));
      p.body.append(group([
        row({icon: GLYPH.skim, tint: '#7fb33c', label: 'Skim the site in 30 seconds', chevron: true, onClick: () => api.close().then(() => a.skim())}),
        row({icon: GLYPH.search, tint: '#5b616e', label: 'Jump anywhere', value: '⌘K', chevron: true, onClick: () => api.close().then(() => a.palette())}),
        row({icon: GLYPH.lock, tint: '#2c2c34', label: 'Lock the phone', onClick: () => api.lock()})
      ]));
      p.body.append(group([
        row({icon: GLYPH.info, tint: '#5b616e', label: 'About this phone', chevron: true, onClick: about})
      ]));
    };
    render();
    p.onShow = render;
    return p;
  }
  function contact() {
    const p = pager.page({title: 'Bat-Ochir', back: 'Settings'});
    const card = h('div', 'st-card');
    card.innerHTML = '<span class="st-avatar st-avatar--big" aria-hidden="true">b<i>.</i></span><b>Bat-Ochir</b><small>Call me Bat. Founder and builder.</small>';
    p.body.append(card, group([
      row({icon: GLYPH.mail, tint: '#e8578f', label: 'Email', value: 'Copy', onClick: () => { a.copyEmail(); api.say('Email copied', {icon: '<i style="background:#e8578f"></i>', ms: 1400}); }}),
      row({icon: GLYPH.link, tint: '#2c6fd1', label: 'LinkedIn', href: 'https://www.linkedin.com/in/bat-art/'}),
      row({icon: GLYPH.link, tint: '#3a3346', label: 'GitHub', href: 'https://github.com/Enerep'}),
      row({icon: GLYPH.link, tint: '#c2551f', label: 'Hire the studio', href: 'https://www.intellectgrid.si/#contact'})
    ], {foot: EMAIL}));
    pager.push(p);
  }
  function wallpaper() {
    const p = pager.page({title: 'Wallpaper', back: 'Settings'});
    const grid = h('div', 'st-walls');
    grid.setAttribute('role', 'radiogroup');
    grid.setAttribute('aria-label', 'Wallpaper');
    Object.entries(WALLS).forEach(([key, w]) => {
      const b = button('st-wall');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(api.wall === key));
      b.dataset.wall = key;
      b.innerHTML = `<span class="st-wall-art bp-wall" aria-hidden="true"><i></i><i></i><i></i><em class="st-wall-time">9:41</em></span><span class="st-wall-name">${w.name}</span>`;
      b.addEventListener('click', () => {
        api.setWall(key);
        grid.querySelectorAll('.st-wall').forEach(x => x.setAttribute('aria-checked', String(x === b)));
        if (!api.reduced) b.animate([{transform: 'scale(.94)'}, {transform: 'none'}], api.spring.BOUNCE);
        api.say(`${w.name} wallpaper`, {icon: '<i class="bp-dot"></i>', ms: 1200});
      });
      grid.append(b);
    });
    p.body.append(grid, h('p', 'ls-foot', 'It shows on the lock screen and behind your apps. It stays on this device.'));
    pager.push(p);
  }
  function about() {
    const p = pager.page({title: 'About', back: 'Settings'});
    const appCount = Object.keys(APPS).length;
    p.body.append(group([
      row({label: 'Name', value: 'Bat’s phone'}),
      row({label: 'Model', value: 'b. Pro Max (toy)'}),
      row({label: 'Made of', value: 'HTML, CSS, JavaScript'}),
      row({label: 'Frameworks', value: 'None'}),
      row({label: 'Apps', value: String(appCount)}),
      row({label: 'Photos', value: String(api.photos.length + LIBRARY.length)}),
      row({label: 'Version', value: 'BatBranch · Dec 2026'})
    ], {foot: 'Not a real phone. No real apps, accounts or money. Every app is a small piece of this website.'}));
    p.body.querySelectorAll('.ls-row').forEach(r => { r.disabled = true; r.classList.add('is-static'); });
    pager.push(p);
  }
  pager.push(root(), {instant: true});
  return {back: () => pager.pop()};
}

// ------------------------------------------------------------ Registry
export const APPS = {
  messages: {name: 'Messages', bg: 'linear-gradient(160deg, #c9b0ff, #6a4fe0)', svg: SVG.messages, card: '#100e18', blurb: 'Ask Bat anything', mount: mountMessages},
  camera: {name: 'Camera', bg: 'linear-gradient(160deg, #4a4a55, #17171d)', svg: SVG.camera, card: '#000', blurb: 'Shoots ray-traced glass', mount: mountCamera},
  photos: {name: 'Photos', bg: 'linear-gradient(160deg, #ffd88a, #ff7a59)', svg: SVG.photos, card: '#0b0a10', blurb: 'Work, glass and certificates', mount: mountPhotos},
  settings: {name: 'Settings', bg: 'linear-gradient(160deg, #a3a9b6, #4f5562)', svg: SVG.settings, card: '#0d0d12', blurb: 'Change the real site', mount: mountSettings},
  markets: {name: 'Markets', bg: 'linear-gradient(160deg, #123534, #070f14)', svg: SVG.markets, card: '#070d10', blurb: 'Practice, no real money', mount: mountMarkets},
  maps: {name: 'Maps', bg: 'linear-gradient(160deg, #8ad8ff, #2f6fd0)', svg: SVG.maps, card: '#0a1220', blurb: 'Everest Base Camp in 3D', mount: mountMaps},
  notes: {name: 'Notes', bg: 'linear-gradient(180deg, #ffd66b 0 30%, #fbf8ef 30%)', svg: SVG.notes, card: '#100f0b', blurb: 'Now, one day, proud of', mount: mountNotes},
  clock: {name: 'Clock', bg: '#0d0d11', svg: SVG.clock, card: '#060608', blurb: 'Bali, Bangkok, Kathmandu', mount: mountClock},
  mail: {name: 'Mail', bg: 'linear-gradient(160deg, #ffa071, #f0438f)', svg: SVG.mail, run: a => a.mail()},
  roamrep: {name: 'RoamRep', bg: 'linear-gradient(160deg, #241c40, #0b0a18)', svg: SVG.roamrep, go: '#roamrep'},
  intellectgrid: {name: 'Studio', label: 'IntellectGrid', bg: 'linear-gradient(160deg, #2d2823, #0f0d0c)', svg: SVG.intellectgrid, go: '#intellectgrid'},
  trialtrace: {name: 'TrialTrace', bg: 'linear-gradient(160deg, #c4b2ff, #5b49c4)', svg: SVG.trialtrace, go: '#trialtrace'},
  galaxy: {name: 'Galaxy', label: 'Discovery Galaxy', bg: 'linear-gradient(160deg, #221c0b, #070604)', svg: SVG.galaxy, go: '#galaxy'},
  terminal: {name: 'ProofPatch', bg: '#0a100d', svg: SVG.terminal, go: '#proofpatch'},
  lightlab: {name: 'Light Lab', bg: 'linear-gradient(160deg, #24203a, #0c0b14)', svg: SVG.lightlab, go: '#light-lab'},
  chess: {name: 'Chess', bg: 'linear-gradient(160deg, #ffd6bb, #f0915f)', svg: SVG.chess, go: '#about'}
};
export const HOME = ['markets', 'maps', 'notes', 'clock', 'mail', 'roamrep', 'intellectgrid', 'trialtrace', 'galaxy', 'terminal', 'lightlab', 'chess'];
export const DOCK = ['messages', 'camera', 'photos', 'settings'];
