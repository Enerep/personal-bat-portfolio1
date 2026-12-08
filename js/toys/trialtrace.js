// TrialTrace, replayed: six real searches saved from trial-trace.vercel.app,
// drawn as a timeline that grows trial by trial.
export const VERDICTS = {
  significant: {label: 'Significant difference', c: '#cdef6f'},
  published: {label: 'Outcome reported', c: '#8fd3ff'},
  null_result: {label: 'Null primary result', c: '#b69cff'},
  efficacy_stop: {label: 'Stopped for futility', c: '#ff6a3d'},
  stopped_unclear: {label: 'Stopped, reason unclear', c: '#ffb38a'},
  lapsed: {label: 'Lapsed', c: '#f3c66b'},
  silent: {label: 'Silent', c: '#a49bba'},
  not_tested: {label: 'Never answered', c: '#6b6480'},
  ongoing: {label: 'Ongoing', c: '#78f0c8'}
};
const ORDER = Object.keys(VERDICTS);
const UNANSWERED = new Set(['lapsed', 'silent', 'not_tested', 'stopped_unclear']);
const NICE = {'Multiple Sclerosis': 'multiple sclerosis', 'Stroke': 'stroke', 'Depression': 'depression', 'Colorectal cancer': 'colorectal cancer', 'Colorectal Cancer': 'colorectal cancer', 'ALS': 'ALS', "Alzheimer's": 'Alzheimer’s'};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TODAY = (() => { const d = new Date(); return d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12; })();

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const when = y => y == null ? 'no date' : `${MONTHS[Math.min(11, Math.floor((y % 1) * 12))]} ${Math.floor(y)}`;
const phase = ph => !ph || ph === 'NA' ? 'No phase' : `Phase ${ph.replace(/Ph/g, '')}`;
const status = s => s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : 'Unknown';
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const ease = t => 1 - Math.pow(1 - t, 3);

function answer(p) {
  const c = {};
  p.trials.forEach(t => { c[t.v] = (c[t.v] || 0) + 1; });
  const unanswered = p.trials.filter(t => UNANSWERED.has(t.v)).length;
  const parts = [];
  if (c.significant) parts.push(`${c.significant} showed a significant difference`);
  const reported = (c.published || 0) + (c.null_result || 0);
  if (reported) parts.push(`${reported} reported an outcome`);
  if (c.efficacy_stop) parts.push(`${c.efficacy_stop} stopped for futility`);
  if (c.ongoing) parts.push(`${c.ongoing} ${c.ongoing === 1 ? 'is' : 'are'} still running`);
  if (unanswered) parts.push(`${unanswered} never answered the question`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `${p.drug} has been tested in ${NICE[p.condition] || p.condition} in ${plural(p.trials.length, 'registered trial')}: ${list}.`;
}

export default async function trialtrace(root, ctx) {
  const data = await fetch('data/trialtrace.json').then(r => r.json());
  const presetsEl = root.querySelector('.trace-presets');
  const logEl = root.querySelector('.trace-log');
  const answerEl = root.querySelector('.trace-answer');
  const barEl = root.querySelector('.trace-bar');
  const chartEl = root.querySelector('.trace-chart');
  const canvas = root.querySelector('.trace-canvas');
  const tip = root.querySelector('.trace-tip');
  const detail = root.querySelector('.trace-detail');
  const openLink = root.querySelector('.trace-open');
  const source = root.querySelector('.trace-source');
  const g = canvas.getContext('2d');
  canvas.tabIndex = 0;

  let preset = null, trials = [], layout = null, filter = null, hover = null, selected = null;
  let born = 0, raf = 0, runId = 0;

  // ---- Presets
  const buttons = data.presets.map((p, i) => {
    const b = el('button', 'chip trace-chip');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', 'false');
    b.tabIndex = i === 0 ? 0 : -1;
    b.append(el('span', '', p.drug), el('i', '', '×'), el('span', '', p.condition));
    b.addEventListener('click', () => choose(p));
    presetsEl.append(b);
    return b;
  });
  presetsEl.addEventListener('keydown', event => {
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
    if (!step) return;
    event.preventDefault();
    const next = buttons[(i + step + buttons.length) % buttons.length];
    next.focus();
    next.click();
  });

  // ---- Choosing a question replays the search.
  async function choose(p) {
    if (preset === p) return;
    preset = p;
    const id = ++runId;
    buttons.forEach((b, i) => { const on = data.presets[i] === p; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    trials = p.trials.map((t, i) => ({...t, i})).sort((a, b) => (a.a ?? 0) - (b.a ?? 0));
    filter = null; hover = null; selected = null;
    const params = new URLSearchParams({drug: p.query.drug, condition: p.query.condition});
    openLink.href = `https://trial-trace.vercel.app/search?${params}`;
    const d = new Date(p.registry + 'T12:00:00');
    source.textContent = `Snapshot from TrialTrace, using ClinicalTrials.gov registry data of ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}.`;
    renderBar();
    layout = computeLayout();
    resize();
    root.classList.add('is-running');
    answerEl.textContent = '';
    detail.replaceChildren();
    // The progress log, like the real app shows while it works.
    logEl.replaceChildren();
    const quick = ctx.motion.reduced;
    for (const step of p.steps) {
      const li = el('li', 'is-working');
      li.append(el('span', 'trace-log-mark'), el('span', '', step));
      logEl.append(li);
      if (!quick) await new Promise(r => setTimeout(r, 230));
      if (id !== runId) return;
      li.className = 'is-done';
    }
    root.classList.remove('is-running');
    answerEl.textContent = answer(p);
    canvas.setAttribute('aria-label', `Timeline of ${trials.length} trials for ${p.drug} in ${p.condition}, from ${Math.floor(layout.x0)} to ${Math.ceil(layout.x1)}. Use the arrow keys to read each trial.`);
    born = quick ? -1e6 : performance.now();
    const pick = trials.find(t => t.v === 'significant') || trials.find(t => t.v === 'efficacy_stop' && t.why) || trials.find(t => t.v === 'null_result') || trials.find(t => t.v === 'published') || trials[0];
    select(pick, false);
    draw();
  }

  // ---- Outcome bar: a stacked strip plus a legend that filters the chart.
  function renderBar() {
    const counts = {};
    preset.trials.forEach(t => { counts[t.v] = (counts[t.v] || 0) + 1; });
    const present = ORDER.filter(v => counts[v]);
    const stack = el('div', 'trace-stack');
    stack.setAttribute('aria-hidden', 'true');
    const legend = el('div', 'trace-legend');
    present.forEach(v => {
      const seg = el('span', 'trace-seg');
      seg.style.flexGrow = counts[v];
      seg.style.setProperty('--c', VERDICTS[v].c);
      seg.dataset.v = v;
      seg.title = `${VERDICTS[v].label}: ${counts[v]}`;
      seg.addEventListener('click', () => setFilter(v));
      stack.append(seg);
      const b = el('button', 'trace-key');
      b.type = 'button';
      b.dataset.v = v;
      b.style.setProperty('--c', VERDICTS[v].c);
      b.setAttribute('aria-pressed', 'false');
      b.append(el('i'), el('span', '', VERDICTS[v].label), el('b', '', counts[v]));
      b.addEventListener('click', () => setFilter(v));
      legend.append(b);
    });
    barEl.replaceChildren(stack, legend);
  }
  function setFilter(v) {
    filter = filter === v ? null : v;
    barEl.querySelectorAll('[data-v]').forEach(n => {
      n.classList.toggle('is-dim', !!filter && n.dataset.v !== filter);
      if (n.matches('button')) n.setAttribute('aria-pressed', String(n.dataset.v === filter));
    });
    if (filter && selected?.v !== filter) select(trials.find(t => t.v === filter), false);
    draw();
  }

  // ---- Layout: one row per trial when there are few, packed lanes when there are many.
  function computeLayout() {
    const starts = trials.map(t => t.a ?? TODAY), ends = trials.map(t => t.b ?? (t.a ?? TODAY) + 1);
    let x0 = Math.floor(Math.min(...starts)) - .2, x1 = Math.ceil(Math.max(...ends, TODAY + .6)) + .2;
    const dense = trials.length > 40;
    const lanes = [];
    trials.forEach(t => {
      const a = t.a ?? TODAY, b = t.b ?? a + 1;
      t._a = a; t._b = b; t.open = t.b == null;
      if (!dense) { t.lane = lanes.length; lanes.push(b); return; }
      const gap = (x1 - x0) * .006;
      let lane = lanes.findIndex(end => end + gap < a);
      if (lane < 0) { lane = lanes.length; lanes.push(b); } else lanes[lane] = b;
      t.lane = lane;
    });
    return {x0, x1, dense, lanes: lanes.length};
  }
  let W = 0, H = 0, dpr = 1, rowH = 20;
  const pad = {l: 14, r: 14, t: 16, b: 34};
  function resize() {
    if (!layout) return;
    W = chartEl.clientWidth;
    rowH = layout.dense ? Math.max(3, Math.min(11, 380 / layout.lanes)) : Math.max(10, Math.min(26, 360 / layout.lanes));
    H = Math.round(Math.max(200, layout.lanes * rowH + pad.t + pad.b));
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = `${H}px`;
    draw();
  }
  const X = y => pad.l + (y - layout.x0) / (layout.x1 - layout.x0) * (W - pad.l - pad.r);
  const Y = lane => pad.t + lane * rowH + rowH / 2;

  // ---- Drawing
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (!layout || !W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const span = layout.x1 - layout.x0;
    const perYear = (W - pad.l - pad.r) / span;
    const step = [1, 2, 5, 10].find(n => n * perYear >= 46) || 10;
    // Year grid
    g.font = '11px "DM Mono", ui-monospace, monospace';
    g.textAlign = 'center';
    for (let y = Math.ceil(layout.x0 / step) * step; y <= layout.x1; y += step) {
      const x = X(y);
      g.strokeStyle = 'rgba(236,230,255,.07)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + .5, pad.t - 6); g.lineTo(x + .5, H - pad.b + 6); g.stroke();
      g.fillStyle = 'rgba(189,182,207,.7)';
      g.fillText(String(y), x, H - 12);
    }
    // Today
    const tx = X(TODAY);
    g.setLineDash([3, 4]);
    g.strokeStyle = 'rgba(244,241,251,.45)';
    g.beginPath(); g.moveTo(tx + .5, pad.t - 10); g.lineTo(tx + .5, H - pad.b + 6); g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(244,241,251,.85)';
    g.textAlign = 'left';
    g.fillText('today', Math.min(tx + 6, W - 44), pad.t - 2);

    const elapsed = now - born;
    let animating = false;
    const width = layout.dense ? Math.max(1.6, rowH * .62) : Math.max(3, rowH * .36);
    trials.forEach((t, k) => {
      const delay = (k / trials.length) * (layout.dense ? 1100 : 900);
      const p = ease(Math.min(1, Math.max(0, (elapsed - delay) / 650)));
      if (p < 1) animating = true;
      if (p <= 0) return;
      const v = VERDICTS[t.v] || VERDICTS.silent;
      const xa = X(t._a), xb = X(t._a + (t._b - t._a) * p), y = Y(t.lane);
      const faded = (filter && t.v !== filter) || (hover && hover !== t && !filter);
      g.globalAlpha = filter && t.v !== filter ? .1 : hover && hover !== t ? .45 : 1;
      g.lineCap = 'round';
      g.lineWidth = width;
      const live = t.v === 'ongoing' || t.open;
      if (live && xb > tx) {
        g.strokeStyle = v.c;
        g.beginPath(); g.moveTo(xa, y); g.lineTo(Math.max(xa, tx), y); g.stroke();
        const grad = g.createLinearGradient(tx, 0, xb, 0);
        grad.addColorStop(0, v.c); grad.addColorStop(1, 'rgba(120,240,200,0)');
        g.strokeStyle = grad;
        g.setLineDash([width * 1.2, width * 1.6]);
        g.beginPath(); g.moveTo(Math.max(xa, tx), y); g.lineTo(xb, y); g.stroke();
        g.setLineDash([]);
      } else {
        g.strokeStyle = v.c;
        g.beginPath(); g.moveTo(xa, y); g.lineTo(Math.max(xa + .01, xb), y); g.stroke();
      }
      // Enrolment as a bead at the end of the line.
      if (!layout.dense && p === 1 && t.n) {
        const r = Math.max(2.2, Math.min(rowH * .42, Math.sqrt(t.n) / 5));
        g.fillStyle = live ? 'rgba(12,10,19,1)' : v.c;
        g.strokeStyle = v.c;
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(live ? xa : X(t._b), y, r, 0, Math.PI * 2);
        if (live) { g.fill(); g.stroke(); } else g.fill();
      }
      if (t === selected || t === hover) {
        g.globalAlpha = faded ? .5 : 1;
        g.strokeStyle = '#fff';
        g.lineWidth = 1.2;
        const h = Math.max(width + 6, 10);
        roundRect(g, xa - h / 2, y - h / 2, Math.max(h, X(t._b) - xa + h), h, h / 2);
        g.stroke();
      }
    });
    g.globalAlpha = 1;
    if (animating) draw();
  }
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---- Reading a trial
  function hit(x, y) {
    if (!layout) return null;
    const lane = Math.floor((y - pad.t) / rowH);
    if (lane < 0 || lane >= layout.lanes) return null;
    const row = trials.filter(t => t.lane === lane && (!filter || t.v === filter));
    if (!layout.dense) return row[0] || null;
    return row.find(t => x >= X(t._a) - 5 && x <= X(t._b) + 5) || null;
  }
  function showTip(t, x, y) {
    if (!t) { tip.classList.remove('is-on'); return; }
    const v = VERDICTS[t.v] || VERDICTS.silent;
    tip.replaceChildren();
    const head = el('p', 'trace-tip-v');
    head.style.setProperty('--c', v.c);
    head.append(el('i'), el('span', '', v.label));
    tip.append(head, el('p', 'trace-tip-title', t.title), el('p', 'trace-tip-meta', `${when(t.a)} – ${t.b ? when(t.b) : 'open'} · ${phase(t.ph)}${t.n ? ` · ${t.n.toLocaleString()} ${t.nt === 'A' ? 'enrolled' : 'planned'}` : ''}`));
    tip.classList.add('is-on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${Math.max(4, Math.min(W - w - 4, x - w / 2))}px, ${y - h - 16 < 0 ? y + 18 : y - h - 16}px)`;
  }
  function select(t, focusDetail = true) {
    selected = t || null;
    detail.replaceChildren();
    if (!t) return draw();
    const v = VERDICTS[t.v] || VERDICTS.silent;
    const card = el('article', 'trace-card');
    card.style.setProperty('--c', v.c);
    const top = el('p', 'trace-card-top');
    const pill = el('span', 'trace-pill', v.label);
    const link = el('a', 'trace-nct', `${t.id} ↗`);
    link.href = `https://clinicaltrials.gov/study/${t.id}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    top.append(pill, link);
    card.append(top, el('h4', 'trace-card-title', t.title));
    const facts = el('dl', 'trace-card-facts');
    const add = (k, val) => { if (val == null || val === '') return; const d = el('div'); d.append(el('dt', '', k), el('dd', '', val)); facts.append(d); };
    add('Sponsor', t.sp);
    add('Phase', phase(t.ph));
    add(t.nt === 'A' ? 'Enrolled' : 'Planned', t.n ? t.n.toLocaleString() : null);
    add('Registry status', status(t.st));
    add('Ran', `${when(t.a)} – ${t.b ? when(t.b) : 'open'}`);
    if (t.p) add('Primary p-value', t.p);
    if (t.pubs) add('Linked papers', String(t.pubs));
    card.append(facts);
    if (t.why) { const q = el('blockquote', 'trace-why'); q.append(el('span', '', 'Why it stopped'), el('p', '', `“${t.why}”`)); card.append(q); }
    detail.append(card);
    if (focusDetail) detail.classList.remove('is-new'), void detail.offsetWidth, detail.classList.add('is-new');
    draw();
  }

  canvas.addEventListener('pointermove', event => {
    const r = canvas.getBoundingClientRect();
    const x = event.clientX - r.left, y = event.clientY - r.top;
    const t = hit(x, y);
    if (t !== hover) { hover = t; draw(); }
    canvas.style.cursor = t ? 'pointer' : 'default';
    if (event.pointerType === 'mouse') showTip(t, x, Y(t?.lane ?? 0));
  });
  canvas.addEventListener('pointerleave', () => { hover = null; showTip(null); draw(); });
  canvas.addEventListener('click', event => {
    const r = canvas.getBoundingClientRect();
    const t = hit(event.clientX - r.left, event.clientY - r.top);
    if (t) select(t);
  });
  canvas.addEventListener('keydown', event => {
    const list = filter ? trials.filter(t => t.v === filter) : trials;
    if (!list.length) return;
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
    if (!step) return;
    event.preventDefault();
    const i = list.indexOf(selected);
    select(list[(i + step + list.length) % list.length]);
  });

  new ResizeObserver(() => resize()).observe(chartEl);
  choose(data.presets[0]);
}
