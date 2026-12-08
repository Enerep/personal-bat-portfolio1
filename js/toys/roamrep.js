// RoamRep, right now: each city's live local time, its sky, and where the
// guide points you at this hour. Scrub the clock to plan later.
const CATS = {
  coffee: {label: 'Coffee', glyph: '◐'},
  eat: {label: 'Eat', glyph: '✦'},
  night: {label: 'Night', glyph: '☾'}
};
// Sky colours through the day: [hour, top, bottom]
const SKY = [
  [0, '#0b0a1f', '#1a1435'], [5, '#1b1838', '#4a3a66'], [6.5, '#5d5aa8', '#ffb38a'], [8, '#6fb6ff', '#ffe2b8'],
  [12, '#3f9cff', '#bfe6ff'], [16, '#4f8fe0', '#ffd59a'], [18.3, '#5b4aa6', '#ff8a57'], [19.5, '#2a2160', '#c95a7a'],
  [21, '#110f2a', '#2b2050'], [24, '#0b0a1f', '#1a1435']
];
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const mixHex = (a, b, t) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map(s => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `rgb(${c.join(' ')})`;
};
function sky(h) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [h0, t0, b0] = SKY[i], [h1, t1, b1] = SKY[i + 1];
    if (h >= h0 && h <= h1) { const t = (h - h0) / (h1 - h0); return [mixHex(t0, t1, t), mixHex(b0, b1, t)]; }
  }
  return [SKY[0][1], SKY[0][2]];
}
function moment(h) {
  if (h >= 5 && h < 11) return {cat: 'coffee', part: 'Morning', line: 'Coffee first.'};
  if (h >= 11 && h < 15) return {cat: 'eat', part: 'Midday', line: 'Lunch is the move.'};
  if (h >= 15 && h < 17.5) return {cat: 'coffee', part: 'Afternoon', line: 'An afternoon coffee.'};
  if (h >= 17.5 && h < 21) return {cat: 'eat', part: 'Evening', line: 'Dinner time.'};
  return {cat: 'night', part: h >= 21 ? 'Night' : 'Late night', line: h >= 21 || h < 2 ? 'The night is young.' : 'Still out? Here’s where.'};
}
const formats = new Map();
function localHour(tz, offsetH) {
  if (!formats.has(tz)) formats.set(tz, new Intl.DateTimeFormat('en-GB', {timeZone: tz, hour: 'numeric', minute: 'numeric', hourCycle: 'h23'}));
  const parts = formats.get(tz).formatToParts(new Date());
  const h = +parts.find(p => p.type === 'hour').value, m = +parts.find(p => p.type === 'minute').value;
  return ((h + m / 60 + offsetH) % 24 + 24) % 24;
}
const clock = h => {
  const hh = Math.floor(h), mm = Math.floor((h % 1) * 60);
  const am = hh < 12, h12 = hh % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${am ? 'am' : 'pm'}`;
};

export default function roamrep(root, ctx) {
  let offset = 0;
  const cities = [...root.querySelectorAll('.roam-city')].map(city => {
    const head = el('div', 'roam-sky');
    head.setAttribute('aria-hidden', 'true');
    const orb = el('span', 'roam-orb');
    const hills = el('span', 'roam-hills');
    head.append(orb, hills);
    const meta = el('div', 'roam-meta');
    const name = city.querySelector('h4');
    const time = el('p', 'roam-time');
    const part = el('p', 'roam-part');
    meta.append(name, time, part);
    const now = el('p', 'roam-now');
    city.prepend(head, meta, now);
    city.querySelectorAll('.roam-spots li').forEach(li => {
      const cat = CATS[li.dataset.cat];
      const g = el('span', 'roam-glyph', cat.glyph);
      g.setAttribute('aria-hidden', 'true');
      li.prepend(g);
      li.title = cat.label;
    });
    return {city, tz: city.dataset.tz, head, orb, time, part, now, name: name.textContent};
  });

  // A shared clock scrubber: "what's good in four hours?"
  const scrub = el('div', 'roam-scrub');
  const label = el('label', 'roam-scrub-label');
  const range = el('input');
  range.type = 'range'; range.min = '-12'; range.max = '12'; range.step = '1'; range.value = '0';
  range.setAttribute('aria-label', 'Shift the time of day');
  const out = el('output', 'roam-scrub-out', 'Now');
  label.append(el('span', '', 'Plan ahead'), range, out);
  const reset = el('button', 'chip', 'Back to now');
  reset.type = 'button';
  reset.hidden = true;
  reset.addEventListener('click', () => { range.value = '0'; update(); });
  scrub.append(label, reset);
  root.querySelector('.roam-cities').after(scrub);
  range.addEventListener('input', () => update());

  function update() {
    offset = +range.value;
    out.textContent = offset === 0 ? 'Now' : `${offset > 0 ? '+' : '−'}${Math.abs(offset)} h`;
    reset.hidden = offset === 0;
    cities.forEach(c => {
      const h = localHour(c.tz, offset);
      const [top, bottom] = sky(h);
      c.head.style.setProperty('--sky-top', top);
      c.head.style.setProperty('--sky-bottom', bottom);
      // Sun by day, moon by night, riding an arc.
      const day = h >= 6 && h < 18.5;
      const t = day ? (h - 6) / 12.5 : ((h - 18.5 + 24) % 24) / 11.5;
      c.orb.classList.toggle('is-moon', !day);
      c.orb.style.setProperty('--ox', `${(8 + t * 84).toFixed(1)}%`);
      c.orb.style.setProperty('--oy', `${(78 - Math.sin(t * Math.PI) * 62).toFixed(1)}%`);
      const m = moment(h);
      c.time.textContent = clock(h);
      c.part.textContent = `${m.part} in ${c.name}`;
      c.now.replaceChildren(el('span', 'roam-now-cat', CATS[m.cat].label), document.createTextNode(` ${m.line}`));
      c.city.dataset.now = m.cat;
      c.city.querySelectorAll('.roam-spots li').forEach(li => li.classList.toggle('is-now', li.dataset.cat === m.cat));
    });
  }
  update();
  setInterval(() => { if (!document.hidden) update(); }, 30000);
}
