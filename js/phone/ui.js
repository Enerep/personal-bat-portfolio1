// Small helpers shared by the phone's apps.
export const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const button = (cls, text, label) => {
  const b = h('button', cls, text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  return b;
};

// A stack of pages that slide in from the right, with a back button and an
// edge swipe to go back. Used by Notes and Settings.
export function createPager(box, api) {
  const stack = [];
  const shift = '-28%';
  function page({title, back, large = false} = {}) {
    const el = h('div', 'pg');
    const bar = h('header', 'pg-bar');
    if (back) {
      const b = button('pg-back', null, `Back to ${back}`);
      b.innerHTML = `<span aria-hidden="true">‹</span><span>${back}</span>`;
      b.addEventListener('click', () => pop());
      bar.append(b);
    }
    const t = h('h2', large ? 'pg-title pg-title--large' : 'pg-title', title);
    t.tabIndex = -1;
    if (!large) bar.append(t);
    el.append(bar);
    const body = h('div', 'pg-body');
    if (large) body.append(t);
    el.append(body);
    return {el, body, bar, title: t};
  }
  function push(p, {instant = false} = {}) {
    const prev = stack[stack.length - 1];
    stack.push(p);
    box.append(p.el);
    if (prev) prev.el.inert = true;
    if (!api.reduced && !instant && prev) {
      p.el.animate([{transform: 'translateX(100%)'}, {transform: 'none'}], {...api.spring.SNAP});
      prev.el.animate([{transform: 'none', filter: 'brightness(1)'}, {transform: `translateX(${shift})`, filter: 'brightness(.6)'}], {...api.spring.SNAP, fill: 'forwards'});
    } else if (prev) prev.el.style.visibility = 'hidden';
    if (prev) setTimeout(() => p.title.focus({preventScroll: true}), 40);
    return p;
  }
  function pop({from = null} = {}) {
    if (stack.length < 2) return false;
    const p = stack.pop(), prev = stack[stack.length - 1];
    prev.el.inert = false;
    prev.el.style.visibility = '';
    if (!api.reduced) {
      prev.el.getAnimations().forEach(a => a.cancel());
      prev.el.animate([{transform: `translateX(${from ? from.prev : shift})`, filter: 'brightness(.6)'}, {transform: 'none', filter: 'brightness(1)'}], api.spring.SNAP);
      p.el.animate([{transform: `translateX(${from ? from.cur : '0px'})`}, {transform: 'translateX(100%)'}], {...api.spring.SNAP, fill: 'forwards'}).finished.then(() => p.el.remove());
    } else p.el.remove();
    prev.onShow?.();
    prev.el.querySelector('.pg-back, .pg-title')?.focus({preventScroll: true});
    return true;
  }
  // Swipe right from the left edge to go back.
  let d = null;
  box.addEventListener('pointerdown', e => {
    if (stack.length < 2 || e.button) return;
    const r = box.getBoundingClientRect();
    if (e.clientX - r.left > 26) return;
    d = {x: e.clientX, id: e.pointerId, dx: 0, w: r.width, t: performance.now(), v: 0};
  });
  box.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const dx = Math.max(0, e.clientX - d.x);
    if (!d.on && dx > 8) { d.on = true; box.setPointerCapture(e.pointerId); }
    if (!d.on) return;
    const now = performance.now();
    d.v = (dx - d.dx) / Math.max(1, now - d.t); d.t = now; d.dx = dx;
    const p = stack[stack.length - 1], prev = stack[stack.length - 2];
    p.el.style.transform = `translateX(${dx}px)`;
    prev.el.getAnimations().forEach(a => a.cancel());
    prev.el.style.transform = `translateX(${(-28 + dx / d.w * 28).toFixed(2)}%)`;
  });
  const end = e => {
    if (!d || e.pointerId !== d.id) return;
    const g = d; d = null;
    if (!g.on) return;
    const p = stack[stack.length - 1], prev = stack[stack.length - 2];
    const cur = p.el.style.transform.replace(/translateX\(|\)/g, ''), pv = prev.el.style.transform.replace(/translateX\(|\)/g, '');
    p.el.style.transform = ''; prev.el.style.transform = '';
    if (g.dx > g.w * .33 || g.v > .5) pop({from: {cur, prev: pv}});
    else if (!api.reduced) {
      p.el.animate([{transform: `translateX(${cur})`}, {transform: 'none'}], api.spring.SNAP);
      prev.el.animate([{transform: `translateX(${pv})`}, {transform: `translateX(${shift})`}], {...api.spring.SNAP, fill: 'forwards'});
    }
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  return {page, push, pop, get depth() { return stack.length; }, get top() { return stack[stack.length - 1]; }};
}

// A row in a grouped list: icon, label, value, and a switch or a chevron.
export function row({icon, tint, label, value, chevron, toggle, href, onClick}) {
  const el = h(href ? 'a' : 'button', 'ls-row');
  if (href) { el.href = href; el.target = '_blank'; el.rel = 'noopener noreferrer'; } else el.type = 'button';
  if (icon) { const i = h('span', 'ls-icon'); i.style.background = tint || '#444'; i.innerHTML = icon; i.setAttribute('aria-hidden', 'true'); el.append(i); }
  el.append(h('span', 'ls-label', label));
  if (value != null) el.append(h('span', 'ls-value', value));
  if (toggle) {
    el.setAttribute('role', 'switch');
    el.setAttribute('aria-checked', String(!!toggle.get()));
    el.append(Object.assign(h('span', 'sw'), {innerHTML: '<i></i>'}));
    el.addEventListener('click', () => { toggle.set(!toggle.get()); setTimeout(() => el.setAttribute('aria-checked', String(!!toggle.get())), 30); });
  }
  if (chevron) el.append(Object.assign(h('span', 'ls-chev'), {textContent: '›', ariaHidden: 'true'}));
  if (href) el.append(Object.assign(h('span', 'ls-chev'), {textContent: '↗', ariaHidden: 'true'}));
  if (onClick) el.addEventListener('click', onClick);
  return el;
}
export function group(rows, {title, foot} = {}) {
  const wrap = h('section', 'ls-wrap');
  if (title) wrap.append(h('h3', 'ls-head', title));
  const g = h('div', 'ls');
  rows.forEach(r => g.append(r));
  wrap.append(g);
  if (foot) wrap.append(h('p', 'ls-foot', foot));
  return wrap;
}
