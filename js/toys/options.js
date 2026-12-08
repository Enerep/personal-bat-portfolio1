// Payoff at expiry for a few classic option strategies on a made-up $100 stock.
// Premiums come from Black–Scholes, so dragging a strike changes the price too.
const S0 = 100;
const STRATS = [
  {key: 'long-call', name: 'Long call', note: 'Pay a premium for the right to buy. Losses stop at what you paid.', legs: [{type: 'call', side: 1, k: 'k1'}], k: {k1: 105}},
  {key: 'long-put', name: 'Long put', note: 'Pay a premium for the right to sell. It gains as the price falls.', legs: [{type: 'put', side: 1, k: 'k1'}], k: {k1: 95}},
  {key: 'covered-call', name: 'Covered call', note: 'Own the shares, sell a call against them: income now, capped upside.', legs: [{type: 'stock', side: 1}, {type: 'call', side: -1, k: 'k1'}], k: {k1: 110}},
  {key: 'bull-call', name: 'Bull call spread', note: 'Buy one call, sell a higher one. Cheaper, with a ceiling.', legs: [{type: 'call', side: 1, k: 'k1'}, {type: 'call', side: -1, k: 'k2'}], k: {k1: 100, k2: 112}},
  {key: 'straddle', name: 'Straddle', note: 'A call and a put at one strike. It pays when the price moves a lot, either way.', legs: [{type: 'call', side: 1, k: 'k1'}, {type: 'put', side: 1, k: 'k1'}], k: {k1: 100}}
];
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const money = v => `${v < 0 ? '−' : v > 0 ? '+' : ''}$${Math.abs(Math.round(v)).toLocaleString()}`;

function erf(x) { // Abramowitz–Stegun 7.1.26
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + .3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x));
}
const N = x => .5 * (1 + erf(x / Math.SQRT2));
function price(type, K, vol, days) {
  const T = Math.max(1, days) / 365, sd = vol * Math.sqrt(T);
  const d1 = (Math.log(S0 / K) + .5 * vol * vol * T) / sd, d2 = d1 - sd;
  return type === 'call' ? S0 * N(d1) - K * N(d2) : K * N(-d2) - S0 * N(-d1);
}

export default function options(root) {
  const stratsEl = root.querySelector('.options-strats');
  const svg = root.querySelector('.options-svg');
  const controls = root.querySelector('.options-controls');
  const readout = root.querySelector('.options-readout');
  const VW = 640, VH = 320, pad = {l: 56, r: 18, t: 18, b: 34};
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const xMin = 60, xMax = 140;
  let strat = STRATS[0], k = {...strat.k}, vol = .28, days = 30, hoverX = null;

  // Strategy picker
  const buttons = STRATS.map((s, i) => {
    const b = el('button', '', s.name);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === 0));
    b.tabIndex = i === 0 ? 0 : -1;
    b.addEventListener('click', () => { strat = s; k = {...s.k}; buttons.forEach(x => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); render(); });
    stratsEl.append(b);
    return b;
  });
  stratsEl.addEventListener('keydown', event => {
    const i = buttons.indexOf(document.activeElement), d = {ArrowRight: 1, ArrowLeft: -1}[event.key];
    if (i < 0 || !d) return;
    event.preventDefault();
    const b = buttons[(i + d + buttons.length) % buttons.length]; b.focus(); b.click();
  });

  // Sliders: volatility and time to expiry change the premiums.
  const note = el('p', 'options-note');
  const slider = (label, min, max, step, value, fmt, set) => {
    const wrap = el('label', 'options-slider');
    const input = el('input');
    input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
    const out = el('output', '', fmt(value));
    input.addEventListener('input', () => { set(+input.value); out.textContent = fmt(+input.value); render(); });
    wrap.append(el('span', '', label), input, out);
    return wrap;
  };
  controls.append(note,
    slider('Volatility', 10, 80, 1, Math.round(vol * 100), v => `${Math.round(v)}%`, v => { vol = v / 100; }),
    slider('Days to expiry', 3, 120, 1, days, v => `${v} d`, v => { days = v; }));

  // Chart scaffolding
  const defs = svgEl('defs');
  const clipUp = svgEl('clipPath', {id: 'opt-up'}), clipDown = svgEl('clipPath', {id: 'opt-down'});
  const rUp = svgEl('rect'), rDown = svgEl('rect');
  clipUp.append(rUp); clipDown.append(rDown); defs.append(clipUp, clipDown);
  const grid = svgEl('g', {class: 'opt-grid'});
  const areaUp = svgEl('path', {class: 'opt-area opt-area--up', 'clip-path': 'url(#opt-up)'});
  const areaDown = svgEl('path', {class: 'opt-area opt-area--down', 'clip-path': 'url(#opt-down)'});
  const lineUp = svgEl('path', {class: 'opt-line opt-line--up', 'clip-path': 'url(#opt-up)'});
  const lineDown = svgEl('path', {class: 'opt-line opt-line--down', 'clip-path': 'url(#opt-down)'});
  const zero = svgEl('line', {class: 'opt-zero'});
  const now = svgEl('g', {class: 'opt-now'});
  const handles = svgEl('g');
  const cross = svgEl('g', {class: 'opt-cross'});
  svg.append(defs, grid, areaUp, areaDown, zero, lineUp, lineDown, now, handles, cross);

  const legs = () => strat.legs.map(l => ({...l, K: l.k ? k[l.k] : S0, prem: l.type === 'stock' ? 0 : price(l.type, l.k ? k[l.k] : S0, vol, days)}));
  const pnl = (S, ls) => 100 * ls.reduce((sum, l) => {
    if (l.type === 'stock') return sum + l.side * (S - S0);
    const intrinsic = l.type === 'call' ? Math.max(0, S - l.K) : Math.max(0, l.K - S);
    return sum + l.side * (intrinsic - l.prem);
  }, 0);

  let X, Y, yMin, yMax;
  function render() {
    const ls = legs();
    note.textContent = strat.note;
    // Ranges
    const samples = [];
    for (let S = xMin; S <= xMax; S += .5) samples.push([S, pnl(S, ls)]);
    const vals = samples.map(s => s[1]);
    const lo = Math.min(...vals, 0), hi = Math.max(...vals, 0), span = Math.max(200, hi - lo);
    yMin = lo - span * .12; yMax = hi + span * .12;
    X = S => pad.l + (S - xMin) / (xMax - xMin) * (VW - pad.l - pad.r);
    Y = v => pad.t + (yMax - v) / (yMax - yMin) * (VH - pad.t - pad.b);
    const y0 = Y(0);
    rUp.setAttribute('x', 0); rUp.setAttribute('y', 0); rUp.setAttribute('width', VW); rUp.setAttribute('height', y0);
    rDown.setAttribute('x', 0); rDown.setAttribute('y', y0); rDown.setAttribute('width', VW); rDown.setAttribute('height', VH - y0);
    // Grid
    grid.replaceChildren();
    for (let S = 60; S <= 140; S += 10) {
      grid.append(svgEl('line', {x1: X(S), x2: X(S), y1: pad.t, y2: VH - pad.b}));
      const t = svgEl('text', {x: X(S), y: VH - 12, 'text-anchor': 'middle'}); t.textContent = `$${S}`; grid.append(t);
    }
    const stepY = niceStep((yMax - yMin) / 5);
    for (let v = Math.ceil(yMin / stepY) * stepY; v <= yMax; v += stepY) {
      grid.append(svgEl('line', {x1: pad.l, x2: VW - pad.r, y1: Y(v), y2: Y(v), class: 'opt-hline'}));
      const t = svgEl('text', {x: pad.l - 8, y: Y(v) + 4, 'text-anchor': 'end'}); t.textContent = money(v).replace('+', ''); grid.append(t);
    }
    // Curve
    const d = samples.map(([S, v], i) => `${i ? 'L' : 'M'}${X(S).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    const area = `${d}L${X(xMax)},${y0}L${X(xMin)},${y0}Z`;
    areaUp.setAttribute('d', area); areaDown.setAttribute('d', area);
    lineUp.setAttribute('d', d); lineDown.setAttribute('d', d);
    zero.setAttribute('x1', pad.l); zero.setAttribute('x2', VW - pad.r); zero.setAttribute('y1', y0); zero.setAttribute('y2', y0);
    // Today's price
    now.replaceChildren(svgEl('line', {x1: X(S0), x2: X(S0), y1: pad.t, y2: VH - pad.b}));
    const nt = svgEl('text', {x: X(S0) + 6, y: pad.t + 12}); nt.textContent = 'price now $100'; now.append(nt);
    // Strike handles
    handles.replaceChildren();
    Object.entries(k).forEach(([key, K]) => {
      const g = svgEl('g', {class: 'opt-handle', tabindex: '0', role: 'slider', 'aria-label': `Strike ${key === 'k2' ? 'two' : ''}`.trim(), 'aria-valuemin': xMin + 5, 'aria-valuemax': xMax - 5, 'aria-valuenow': K, 'aria-valuetext': `Strike $${K}`});
      g.append(svgEl('line', {x1: X(K), x2: X(K), y1: pad.t, y2: VH - pad.b}));
      g.append(svgEl('rect', {x: X(K) - 26, y: VH - pad.b - 26, width: 52, height: 22, rx: 11}));
      const t = svgEl('text', {x: X(K), y: VH - pad.b - 11, 'text-anchor': 'middle'}); t.textContent = `K ${K}`; g.append(t);
      g.append(svgEl('rect', {class: 'opt-hit', x: X(K) - 14, y: pad.t, width: 28, height: VH - pad.t - pad.b}));
      g.addEventListener('pointerdown', event => startDrag(event, key));
      g.addEventListener('keydown', event => {
        const step = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[event.key];
        if (!step) return;
        event.preventDefault();
        setStrike(key, k[key] + step * (event.shiftKey ? 5 : 1));
        handles.querySelectorAll('.opt-handle')[Object.keys(k).indexOf(key)]?.focus();
      });
      handles.append(g);
    });
    drawCross(ls);
    // Readout
    const wide = [];
    for (let S = 0; S <= 400; S += .25) wide.push([S, pnl(S, ls)]);
    const slopeEnd = wide.at(-1)[1] - wide.at(-2)[1];
    const max = slopeEnd > 1e-6 ? null : Math.max(...wide.map(w => w[1]));
    const min = slopeEnd < -1e-6 ? null : Math.min(...wide.map(w => w[1]));
    const bes = [];
    for (let i = 1; i < wide.length; i++) {
      const [s0, v0] = wide[i - 1], [s1, v1] = wide[i];
      if ((v0 < 0 && v1 >= 0) || (v0 > 0 && v1 <= 0)) bes.push(s0 + (s1 - s0) * (-v0 / (v1 - v0)));
    }
    const net = 100 * ls.reduce((s, l) => s + (l.type === 'stock' ? 0 : -l.side * l.prem), 0);
    readout.replaceChildren();
    const add = (dt, dd, cls) => { const d = el('div', cls); d.append(el('dt', '', dt), el('dd', '', dd)); readout.append(d); };
    add(net < 0 ? 'You pay' : 'You collect', `$${Math.abs(Math.round(net)).toLocaleString()}`);
    add(bes.length > 1 ? 'Break-evens' : 'Break-even', bes.length ? bes.map(b => `$${b.toFixed(2)}`).join(' · ') : '—');
    add('Max profit', max === null ? 'Unlimited' : money(max), 'is-up');
    add('Max loss', min === null ? 'Unlimited' : money(min), 'is-down');
  }
  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
  }
  function drawCross(ls = legs()) {
    cross.replaceChildren();
    if (hoverX == null) return;
    const S = Math.max(xMin, Math.min(xMax, hoverX)), v = pnl(S, ls);
    cross.append(svgEl('line', {x1: X(S), x2: X(S), y1: pad.t, y2: VH - pad.b}));
    cross.append(svgEl('circle', {cx: X(S), cy: Y(v), r: 5, class: v >= 0 ? 'is-up' : 'is-down'}));
    const label = `At $${S.toFixed(0)}: ${money(v)}`;
    const w = label.length * 7.2 + 18, x = Math.min(VW - pad.r - w, Math.max(pad.l, X(S) + 10)), y = Math.max(pad.t + 4, Math.min(VH - pad.b - 30, Y(v) - 34));
    cross.append(svgEl('rect', {x, y, width: w, height: 24, rx: 12}));
    const t = svgEl('text', {x: x + w / 2, y: y + 16, 'text-anchor': 'middle'}); t.textContent = label; cross.append(t);
  }
  const toS = event => {
    const pt = svg.createSVGPoint(); pt.x = event.clientX; pt.y = event.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return xMin + (p.x - pad.l) / (VW - pad.l - pad.r) * (xMax - xMin);
  };
  function setStrike(key, value) {
    let K = Math.round(Math.max(xMin + 5, Math.min(xMax - 5, value)));
    if (key === 'k2') K = Math.max(K, k.k1 + 1);
    if (key === 'k1' && k.k2 != null) K = Math.min(K, k.k2 - 1);
    if (k[key] === K) return;
    k[key] = K;
    render();
  }
  let dragging = null;
  function startDrag(event, key) {
    event.preventDefault();
    dragging = key;
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('is-dragging');
  }
  svg.addEventListener('pointermove', event => {
    const S = toS(event);
    if (dragging) { setStrike(dragging, S); return; }
    hoverX = S >= xMin && S <= xMax ? S : null;
    drawCross();
  });
  svg.addEventListener('pointerup', () => { dragging = null; svg.classList.remove('is-dragging'); });
  svg.addEventListener('pointercancel', () => { dragging = null; svg.classList.remove('is-dragging'); });
  svg.addEventListener('pointerleave', () => { if (!dragging) { hoverX = null; drawCross(); } });
  render();
}
