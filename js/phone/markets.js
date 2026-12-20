// Markets: practice only. Pick a strategy and drag the price to see what one
// contract on a made-up $100 stock would make or lose at expiry.
import {h, button, clamp} from './ui.js';

const S0 = 100, VOL = .28, DAYS = 30, X0 = 60, X1 = 140;
const STRATS = [
  {name: 'Long call', note: 'The right to buy at $105. The most you can lose is what you paid.', legs: [{type: 'call', side: 1, k: 105}]},
  {name: 'Long put', note: 'The right to sell at $95. It gains as the price falls.', legs: [{type: 'put', side: 1, k: 95}]},
  {name: 'Straddle', note: 'A call and a put at $100. It pays when the price moves a lot, either way.', legs: [{type: 'call', side: 1, k: 100}, {type: 'put', side: 1, k: 100}]},
  {name: 'Bull spread', note: 'Buy the $100 call, sell the $112 call. Cheaper, with a ceiling.', legs: [{type: 'call', side: 1, k: 100}, {type: 'call', side: -1, k: 112}]},
  {name: 'Covered call', note: 'Own 100 shares and sell the $110 call: income now, capped upside.', legs: [{type: 'stock', side: 1}, {type: 'call', side: -1, k: 110}]}
];
function erf(x) { // Abramowitz–Stegun 7.1.26
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + .3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x));
}
const N = x => .5 * (1 + erf(x / Math.SQRT2));
function premium(type, K) {
  const T = DAYS / 365, sd = VOL * Math.sqrt(T);
  const d1 = (Math.log(S0 / K) + .5 * VOL * VOL * T) / sd, d2 = d1 - sd;
  return type === 'call' ? S0 * N(d1) - K * N(d2) : K * N(-d2) - S0 * N(-d1);
}
const legValue = (l, S) => l.type === 'stock' ? S - S0 : (l.type === 'call' ? Math.max(0, S - l.k) : Math.max(0, l.k - S)) - premium(l.type, l.k);
const pnl = (s, S) => s.legs.reduce((sum, l) => sum + l.side * legValue(l, S), 0) * 100;
const cost = s => s.legs.reduce((sum, l) => sum + l.side * (l.type === 'stock' ? S0 : premium(l.type, l.k)), 0) * 100;
const money = v => `${v < -.5 ? '−' : v > .5 ? '+' : ''}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;
const plain = v => `$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

export function mountMarkets(win, api) {
  const box = h('div', 'bp-app-in mk');
  const uid = Math.random().toString(36).slice(2, 7);
  box.innerHTML = `
    <header class="mk-head"><p class="mk-kicker"><i></i>Practice · no real money</p><h2 tabindex="-1">Markets</h2></header>
    <div class="mk-strats" role="radiogroup" aria-label="Strategy"></div>
    <section class="mk-card">
      <p class="mk-label">If it ends at <b class="mk-price">$100</b></p>
      <p class="mk-pl" aria-live="polite">$0</p>
      <svg class="mk-chart" viewBox="0 0 340 190" aria-hidden="true">
        <defs>
          <clipPath id="mk-up-${uid}"><rect class="mk-up" x="0" y="0" width="340" height="95"/></clipPath>
          <clipPath id="mk-dn-${uid}"><rect class="mk-dn" x="0" y="95" width="340" height="95"/></clipPath>
        </defs>
        <g class="mk-gridlines"></g>
        <path class="mk-fill mk-fill--up" clip-path="url(#mk-up-${uid})"/>
        <path class="mk-fill mk-fill--dn" clip-path="url(#mk-dn-${uid})"/>
        <line class="mk-zero" x1="0" x2="340"/>
        <path class="mk-line mk-line--up" clip-path="url(#mk-up-${uid})"/>
        <path class="mk-line mk-line--dn" clip-path="url(#mk-dn-${uid})"/>
        <line class="mk-scrub" y1="0" y2="190"/>
        <circle class="mk-dot" r="5.5"/>
        <g class="mk-axis"></g>
      </svg>
      <input class="mk-range" type="range" min="${X0}" max="${X1}" step="0.5" value="${S0}" aria-label="Price at expiry">
    </section>
    <dl class="mk-stats">
      <div><dt>Cost today</dt><dd data-k="cost"></dd></div>
      <div><dt>Max gain</dt><dd data-k="gain"></dd></div>
      <div><dt>Max loss</dt><dd data-k="loss"></dd></div>
      <div><dt>Breakeven</dt><dd data-k="even"></dd></div>
    </dl>
    <p class="mk-note"></p>
    <p class="mk-foot">One contract on a made-up $100 stock, ${DAYS} days to expiry, ${Math.round(VOL * 100)}% volatility. A picture of risk, not advice.</p>`;
  win.append(box);
  const svg = box.querySelector('.mk-chart'), range = box.querySelector('.mk-range');
  const W = 340, H = 190, top = 14, bottom = 26;
  const xs = Array.from({length: 161}, (_, i) => X0 + i * (X1 - X0) / 160);
  const sx = S => (S - X0) / (X1 - X0) * W;
  let strat = STRATS[0], price = S0, ys = xs.map(S => pnl(strat, S)), lo = 0, hi = 0, tween = 0, shown = 0, numRaf = 0;

  function scale(vals) {
    let a = Math.min(0, ...vals), b = Math.max(0, ...vals);
    const pad = (b - a) * .12 || 100;
    return [a - pad, b + pad];
  }
  const sy = v => top + (1 - (v - lo) / (hi - lo)) * (H - top - bottom);
  function paint(vals) {
    const zero = sy(0);
    const line = vals.map((v, i) => `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)} ${sy(v).toFixed(1)}`).join('');
    const fill = `${line}L${W} ${zero.toFixed(1)}L0 ${zero.toFixed(1)}Z`;
    svg.querySelectorAll('.mk-line').forEach(p => p.setAttribute('d', line));
    svg.querySelectorAll('.mk-fill').forEach(p => p.setAttribute('d', fill));
    svg.querySelector('.mk-zero').setAttribute('y1', zero); svg.querySelector('.mk-zero').setAttribute('y2', zero);
    svg.querySelector('.mk-up').setAttribute('height', Math.max(0, zero));
    const dn = svg.querySelector('.mk-dn'); dn.setAttribute('y', zero); dn.setAttribute('height', Math.max(0, H - zero));
    const axis = svg.querySelector('.mk-axis');
    axis.innerHTML = [70, 85, 100, 115, 130].map(S => `<text x="${sx(S)}" y="${H - 6}" text-anchor="middle">$${S}</text>`).join('');
    const gl = svg.querySelector('.mk-gridlines');
    gl.innerHTML = [70, 85, 100, 115, 130].map(S => `<line x1="${sx(S)}" x2="${sx(S)}" y1="${top}" y2="${H - bottom}"/>`).join('');
    marker(vals);
  }
  function marker(vals = ys) {
    const i = Math.round((price - X0) / (X1 - X0) * 160);
    const v = vals[clamp(i, 0, 160)];
    const x = sx(price);
    svg.querySelector('.mk-scrub').setAttribute('x1', x); svg.querySelector('.mk-scrub').setAttribute('x2', x);
    const dot = svg.querySelector('.mk-dot');
    dot.setAttribute('cx', x); dot.setAttribute('cy', sy(v));
    dot.classList.toggle('is-dn', v < 0);
    box.querySelector('.mk-price').textContent = `$${price % 1 ? price.toFixed(1) : price}`;
  }
  function number(target, animate) {
    const el = box.querySelector('.mk-pl');
    cancelAnimationFrame(numRaf);
    const set = v => { el.textContent = money(v); el.classList.toggle('is-up', v > .5); el.classList.toggle('is-dn', v < -.5); };
    if (!animate || api.reduced) { shown = target; set(target); return; }
    const from = shown, t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 520), e = 1 - (1 - k) ** 3; shown = from + (target - from) * e; set(shown); if (k < 1) numRaf = requestAnimationFrame(step); };
    numRaf = requestAnimationFrame(step);
  }
  function stats() {
    const wide = Array.from({length: 601}, (_, i) => i * .5);
    const vals = wide.map(S => pnl(strat, S));
    const max = Math.max(...vals), min = Math.min(...vals);
    const rising = vals[600] - vals[599] > .01;
    const evens = [];
    for (let i = 1; i < vals.length; i++) if ((vals[i - 1] < 0) !== (vals[i] < 0)) evens.push(wide[i - 1] + .5 * (0 - vals[i - 1]) / (vals[i] - vals[i - 1]));
    const c = cost(strat);
    const set = (k, v) => { box.querySelector(`[data-k="${k}"]`).textContent = v; };
    set('cost', `${c >= 0 ? 'Pay' : 'Receive'} ${plain(c)}`);
    set('gain', rising ? 'No ceiling' : plain(max));
    set('loss', plain(min));
    set('even', evens.map(v => `$${v.toFixed(2)}`).join(' or ') || '—');
    box.querySelector('.mk-note').textContent = strat.note;
  }
  function choose(s, animate = true) {
    const from = ys.slice(), [lo0, hi0] = [lo, hi];
    strat = s;
    const to = xs.map(S => pnl(s, S));
    const [lo1, hi1] = scale(to);
    ys = to;
    stats();
    number(pnl(s, price), animate);
    cancelAnimationFrame(tween);
    if (!animate || api.reduced) { lo = lo1; hi = hi1; paint(to); return; }
    const t0 = performance.now(), dur = Math.min(700, api.spring.SNAP.duration);
    const ease = k => 1 - Math.exp(-6 * k) * Math.cos(k * 4.2); // a little overshoot
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = k >= 1 ? 1 : ease(k);
      lo = lo0 + (lo1 - lo0) * e; hi = hi0 + (hi1 - hi0) * e;
      paint(from.map((v, i) => v + (to[i] - v) * e));
      if (k < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }
  const chips = box.querySelector('.mk-strats');
  STRATS.forEach((s, i) => {
    const b = button('mk-chip', s.name);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === 0));
    b.addEventListener('click', () => {
      chips.querySelectorAll('.mk-chip').forEach(x => x.setAttribute('aria-checked', String(x === b)));
      choose(s);
    });
    chips.append(b);
  });
  function setPrice(S) {
    price = clamp(Math.round(S * 2) / 2, X0, X1);
    range.value = String(price);
    marker();
    number(pnl(strat, price), false);
  }
  range.addEventListener('input', () => setPrice(+range.value));
  let drag = null;
  svg.addEventListener('pointerdown', e => {
    if (e.button) return;
    drag = e.pointerId;
    svg.setPointerCapture(e.pointerId);
    const r = svg.getBoundingClientRect();
    setPrice(X0 + (e.clientX - r.left) / r.width * (X1 - X0));
  });
  svg.addEventListener('pointermove', e => {
    if (drag !== e.pointerId) return;
    const r = svg.getBoundingClientRect();
    setPrice(X0 + (e.clientX - r.left) / r.width * (X1 - X0));
  });
  const end = e => { if (drag === e.pointerId) drag = null; };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  [lo, hi] = scale(ys);
  choose(STRATS[0], false);
  return {destroy() { cancelAnimationFrame(tween); cancelAnimationFrame(numRaf); }};
}
