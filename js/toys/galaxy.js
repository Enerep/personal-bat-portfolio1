// Discovery Galaxy, in miniature: every entity and sourced claim from the real
// explorer, laid out in 3D by a small force simulation and drawn on a 2D canvas.
const TYPES = {
  gene: {label: 'Genes', one: 'Gene', c: '#b69cff', r: 4.6},
  protein: {label: 'Proteins', one: 'Protein', c: '#8fd3ff', r: 4.2},
  pathway: {label: 'Pathways', one: 'Pathway', c: '#78f0c8', r: 6.4},
  disease: {label: 'Diseases', one: 'Disease', c: '#ff6a3d', r: 8},
  paper: {label: 'Papers', one: 'Paper', c: '#f3c66b', r: 3.2}
};
const PREDICATES = {associated_with: 'is associated with', encodes: 'encodes', participates_in: 'takes part in', interacts_with: 'interacts with', perturbation_affects: 'when perturbed, affects', ortholog_of: 'is an ortholog of'};
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function layout(nodes, links) {
  const rand = rng(7);
  nodes.forEach(n => {
    const u = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    n.x = Math.cos(a) * r; n.y = u; n.z = Math.sin(a) * r;
    n.vx = n.vy = n.vz = 0;
  });
  for (let it = 0; it < 420; it++) {
    const cool = 1 - it / 420;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        const d2 = dx * dx + dy * dy + dz * dz + .01;
        const f = .012 / d2;
        a.vx += dx * f; a.vy += dy * f; a.vz += dz * f;
        b.vx -= dx * f; b.vy -= dy * f; b.vz -= dz * f;
      }
    }
    links.forEach(l => {
      const a = l.a, b = l.b;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const d = Math.hypot(dx, dy, dz) + 1e-6;
      const f = (d - l.len) * l.k / d;
      a.vx += dx * f; a.vy += dy * f; a.vz += dz * f;
      b.vx -= dx * f; b.vy -= dy * f; b.vz -= dz * f;
    });
    nodes.forEach(n => {
      n.vx -= n.x * .004; n.vy -= n.y * .004; n.vz -= n.z * .004;
      n.x += n.vx * cool; n.y += n.vy * cool; n.z += n.vz * cool;
      n.vx *= .6; n.vy *= .6; n.vz *= .6;
    });
  }
  const R = Math.max(...nodes.map(n => Math.hypot(n.x, n.y, n.z)));
  nodes.forEach(n => { n.x /= R; n.y /= R; n.z /= R; });
}

function sprite(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(.16, color);
  grad.addColorStop(.38, color + '55');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export default async function galaxy(root, ctx) {
  const data = await fetch('data/galaxy.json').then(r => r.json());
  const stage = root.querySelector('.galaxy-stage');
  const canvas = root.querySelector('.galaxy-canvas');
  const legend = root.querySelector('.galaxy-legend');
  const typeEl = root.querySelector('.galaxy-type');
  const nameEl = root.querySelector('.galaxy-name');
  const claimsEl = root.querySelector('.galaxy-claims');
  const select = root.querySelector('[data-jump]');
  const pathSelect = root.querySelector('[data-path]');
  const g = canvas.getContext('2d');
  canvas.tabIndex = 0;

  const byId = new Map();
  const nodes = data.nodes.map(n => { const node = {...n, links: []}; byId.set(n.id, node); return node; });
  const links = [];
  data.claims.forEach((c, i) => {
    const a = byId.get(c.s), b = byId.get(c.o);
    if (!a || !b) return;
    const l = {a, b, claim: c, k: .08, len: .32, kind: 'claim', i};
    links.push(l); a.links.push(l); b.links.push(l);
    (c.papers || []).forEach(pid => {
      const p = byId.get(pid);
      if (!p) return;
      [a, b].forEach(n => { const pl = {a: p, b: n, claim: c, k: .03, len: .38, kind: 'cite'}; links.push(pl); p.links.push(pl); n.links.push(pl); });
    });
  });
  layout(nodes, links);
  const sprites = Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, sprite(t.c)]));
  const hidden = new Set();
  const stars = Array.from({length: 90}, (_, i) => { const r = rng(i + 99); return [r(), r(), r() * .8 + .2]; });

  // ---- Legend filters
  Object.entries(TYPES).forEach(([k, t]) => {
    const count = nodes.filter(n => n.type === k).length;
    const b = el('button', 'galaxy-key');
    b.type = 'button';
    b.style.setProperty('--c', t.c);
    b.setAttribute('aria-pressed', 'true');
    b.append(el('i'), el('span', '', t.label), el('b', '', count));
    b.addEventListener('click', () => {
      if (hidden.has(k)) hidden.delete(k); else hidden.add(k);
      b.setAttribute('aria-pressed', String(!hidden.has(k)));
      if (selected && hidden.has(selected.type)) choose(byId.get('disease-alzheimers'));
      wake();
    });
    legend.append(b);
  });

  // ---- Entity picker
  Object.entries(TYPES).forEach(([k, t]) => {
    const group = document.createElement('optgroup');
    group.label = t.label;
    nodes.filter(n => n.type === k).sort((a, b) => a.label.localeCompare(b.label)).forEach(n => {
      const o = document.createElement('option');
      o.value = n.id; o.textContent = n.label;
      group.append(o);
    });
    select.append(group);
    pathSelect.append(group.cloneNode(true));
  });
  select.addEventListener('change', () => choose(byId.get(select.value)));
  pathSelect.addEventListener('change', () => tracePath(byId.get(pathSelect.value)));

  // ---- Camera
  let yaw = .6, pitch = -.18, targetYaw = yaw, targetPitch = pitch, cx = 0, cy = 0, cz = 0;
  let selected = null, hover = null, related = new Set(), lastTouch = -1e9, path = null;
  const aim = {x: 0, y: 0, z: 0};
  let W = 0, H = 0, dpr = 1, raf = 0, last = performance.now(), visible = false, time = 0;
  const proj = [];

  function choose(n, fromUser = true) {
    if (!n) return;
    selected = n;
    path = null;
    pathSelect.value = '';
    related = new Set([n]);
    n.links.forEach(l => { related.add(l.a); related.add(l.b); });
    select.value = n.id;
    face(n.x, n.y, n.z, .45);
    if (fromUser) lastTouch = performance.now();
    renderPanel(n);
    wake();
  }
  // Fly the camera so a point faces you.
  function face(x0, y0, z0, pull) {
    aim.x = x0 * pull; aim.y = y0 * pull; aim.z = z0 * pull;
    const x = x0 - aim.x, y = y0 - aim.y, z = z0 - aim.z;
    let ty = Math.atan2(x, z);
    while (ty - yaw > Math.PI) ty -= Math.PI * 2;
    while (ty - yaw < -Math.PI) ty += Math.PI * 2;
    targetYaw = ty;
    targetPitch = Math.max(-.9, Math.min(.9, Math.atan2(y, Math.hypot(x, z))));
  }

  // ---- Paths: the shortest chain of sourced claims between two entities.
  function findPath(a, b) {
    for (const kinds of [['claim'], ['claim', 'cite']]) {
      const prev = new Map([[a, null]]), queue = [a];
      while (queue.length && !prev.has(b)) {
        const n = queue.shift();
        for (const l of n.links) {
          if (!kinds.includes(l.kind)) continue;
          const m = l.a === n ? l.b : l.a;
          if (prev.has(m) || (hidden.has(m.type) && m !== b)) continue;
          prev.set(m, {n, l});
          queue.push(m);
        }
      }
      if (prev.has(b)) {
        const ns = [b], ls = [];
        for (let cur = b; prev.get(cur); cur = prev.get(cur).n) { ls.unshift(prev.get(cur).l); ns.unshift(prev.get(cur).n); }
        return {nodes: ns, links: ls};
      }
    }
    return null;
  }
  function tracePath(target) {
    if (!target || !selected || target === selected) { if (selected) choose(selected); return; }
    const found = findPath(selected, target);
    lastTouch = performance.now();
    if (!found) {
      path = null;
      claimsEl.replaceChildren(el('li', 'galaxy-claim galaxy-empty', `No sourced chain connects ${selected.label} and ${target.label} yet.`));
      return;
    }
    path = found;
    related = new Set(found.nodes);
    const c = found.nodes.reduce((m, n) => ({x: m.x + n.x / found.nodes.length, y: m.y + n.y / found.nodes.length, z: m.z + n.z / found.nodes.length}), {x: 0, y: 0, z: 0});
    // Centre the chain and turn it broadside, so every hop is visible.
    aim.x = c.x; aim.y = c.y; aim.z = c.z;
    const a = found.nodes[0], b = found.nodes.at(-1);
    let ty = Math.atan2(-(b.z - a.z), b.x - a.x);
    while (ty - yaw > Math.PI / 2) ty -= Math.PI;
    while (ty - yaw < -Math.PI / 2) ty += Math.PI;
    targetYaw = ty;
    targetPitch = -.12;
    renderPath();
    wake();
  }
  function entity(n, strong) {
    if (strong) return el('strong', '', n.label);
    const b = el('button', 'galaxy-ent', n.label);
    b.type = 'button';
    b.style.setProperty('--c', TYPES[n.type].c);
    b.addEventListener('click', () => choose(n));
    return b;
  }
  function sources(c) {
    const src = el('p', 'galaxy-src');
    (c.src || []).forEach(s => {
      const a = el('a', '', `${s.title.length > 64 ? s.title.slice(0, 62) + '…' : s.title} ↗`);
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      src.append(a);
    });
    return src;
  }
  function renderPath() {
    const from = path.nodes[0], to = path.nodes.at(-1);
    typeEl.textContent = `Path · ${path.links.length} ${path.links.length === 1 ? 'step' : 'steps'}`;
    typeEl.style.setProperty('--c', 'var(--gold)');
    nameEl.textContent = `${from.label} → ${to.label}`;
    claimsEl.replaceChildren();
    path.links.forEach((l, i) => {
      const li = el('li', 'galaxy-claim galaxy-step');
      li.style.setProperty('--step', `"${i + 1}"`);
      const line = el('p', 'galaxy-claim-line');
      const c = l.claim;
      if (l.kind === 'cite') {
        const paper = l.a.type === 'paper' ? l.a : l.b, other = paper === l.a ? l.b : l.a;
        line.append(entity(paper), el('span', 'galaxy-pred', ' is a source for a claim about '), entity(other));
      } else {
        line.append(entity(byId.get(c.s)), el('span', 'galaxy-pred', ` ${PREDICATES[c.p] || c.p.replace(/_/g, ' ')} `), entity(byId.get(c.o)));
      }
      li.append(line, el('p', 'galaxy-claim-text', c.t));
      const src = sources(c);
      if (src.childNodes.length) li.append(src);
      claimsEl.append(li);
    });
    const clear = el('li', 'galaxy-claim galaxy-clear');
    const b = el('button', 'chip', '× Clear the path');
    b.type = 'button';
    b.addEventListener('click', () => choose(from));
    clear.append(b);
    claimsEl.append(clear);
    claimsEl.scrollTop = 0;
  }

  function renderPanel(n) {
    const t = TYPES[n.type];
    typeEl.textContent = t.one;
    typeEl.style.setProperty('--c', t.c);
    nameEl.textContent = n.label;
    claimsEl.replaceChildren();
    const claims = n.type === 'paper'
      ? data.claims.filter(c => (c.papers || []).includes(n.id))
      : data.claims.filter(c => c.s === n.id || c.o === n.id);
    claims.forEach(c => {
      const li = el('li', 'galaxy-claim');
      const line = el('p', 'galaxy-claim-line');
      [c.s, null, c.o].forEach(id => {
        if (id === null) { line.append(el('span', 'galaxy-pred', ` ${PREDICATES[c.p] || c.p.replace(/_/g, ' ')} `)); return; }
        const other = byId.get(id);
        if (!other) return;
        if (other === n) { line.append(el('strong', '', other.label)); return; }
        const b = el('button', 'galaxy-ent', other.label);
        b.type = 'button';
        b.style.setProperty('--c', TYPES[other.type].c);
        b.addEventListener('click', () => choose(other));
        line.append(b);
      });
      li.append(line, el('p', 'galaxy-claim-text', c.t));
      const src = sources(c);
      if (src.childNodes.length) li.append(src);
      claimsEl.append(li);
    });
    if (!claims.length) claimsEl.append(el('li', 'galaxy-claim galaxy-empty', 'No sourced claims for this one yet.'));
    claimsEl.scrollTop = 0;
  }

  // ---- Rendering
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    wake();
  }
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const still = ctx.motion.paused;
    if (!still) time += dt;
    const idle = now - lastTouch > 5000;
    if (!still && idle && !dragging) targetYaw += dt * .07;
    const k = 1 - Math.exp(-dt * (dragging ? 30 : 4));
    yaw += (targetYaw - yaw) * k;
    pitch += (targetPitch - pitch) * k;
    cx += (aim.x - cx) * k; cy += (aim.y - cy) * k; cz += (aim.z - cz) * k;
    draw();
    const settling = Math.abs(targetYaw - yaw) > .0005 || Math.abs(targetPitch - pitch) > .0005;
    if (visible && (!still || settling || dragging)) raf = requestAnimationFrame(frame);
  }
  function project() {
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const D = 2.5, f = Math.min(W, H) * 1.5;
    nodes.forEach((n, i) => {
      const x = n.x - cx, y = n.y - cy, z = n.z - cz;
      const x1 = x * cyw - z * syw, z1 = x * syw + z * cyw;
      const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      const s = f / (D - z2);
      proj[i] = n.p = {x: W / 2 + x1 * s, y: H / 2 - y2 * s, z: z2, s: s / f * D};
    });
  }
  function draw() {
    if (!W) return;
    project();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    // Dust
    stars.forEach(([x, y, b], i) => {
      const tw = .5 + .5 * Math.sin(time * 1.3 + i);
      g.fillStyle = `rgba(236,230,255,${.08 + .18 * b * tw})`;
      g.fillRect((x * W + yaw * 30 * b) % W, y * H, 1.2, 1.2);
    });
    const shown = n => !hidden.has(n.type);
    const focus = selected && related.size > 1;
    // Links
    g.lineCap = 'round';
    links.forEach(l => {
      if (!shown(l.a) || !shown(l.b)) return;
      const step = path ? path.links.indexOf(l) : -1;
      const on = path ? step >= 0 : selected && (l.a === selected || l.b === selected);
      const depth = (l.a.p.z + l.b.p.z) / 2;
      let alpha = (l.kind === 'cite' ? .1 : .26) * (.55 + depth * .45);
      if (focus) alpha = on ? (l.kind === 'cite' && !path ? .45 : .9) : alpha * (path ? .2 : .35);
      if (hover && (l.a === hover || l.b === hover)) alpha = Math.max(alpha, .6);
      const c = TYPES[(l.a === selected ? l.b : l.a).type].c;
      g.strokeStyle = on ? c : '#d8ccff';
      g.globalAlpha = Math.max(0, alpha);
      g.lineWidth = on ? (path ? 2.4 : 1.5) : 1;
      if (l.kind === 'cite') g.setLineDash([2, 4]);
      g.beginPath(); g.moveTo(l.a.p.x, l.a.p.y); g.lineTo(l.b.p.x, l.b.p.y); g.stroke();
      g.setLineDash([]);
      // Pulses run along the selected star's claims.
      if (on && (l.kind === 'claim' || path) && !ctx.motion.reduced) {
        const from = path ? path.nodes[step] : l.a === selected ? l.a : l.b, to = from === l.a ? l.b : l.a;
        const t = path ? ((time * .7 - step * .35) % 1 + 1) % 1 : (time * .55 + (l.i || 0) * .137) % 1;
        g.globalAlpha = Math.sin(t * Math.PI);
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(from.p.x + (to.p.x - from.p.x) * t, from.p.y + (to.p.y - from.p.y) * t, 1.8, 0, Math.PI * 2); g.fill();
      }
    });
    g.globalAlpha = 1;
    // Stars, far to near
    const order = nodes.filter(shown).sort((a, b) => a.p.z - b.p.z);
    order.forEach(n => {
      const t = TYPES[n.type];
      const dim = focus && !related.has(n);
      const r = t.r * n.p.s * (n === selected ? 1.5 : n === hover ? 1.3 : 1);
      g.globalAlpha = (dim ? .25 : 1) * (.62 + (n.p.z + 1) * .19);
      const size = r * 6;
      g.drawImage(sprites[n.type], n.p.x - size / 2, n.p.y - size / 2, size, size);
      g.fillStyle = t.c;
      g.beginPath(); g.arc(n.p.x, n.p.y, Math.max(1.2, r * .5), 0, Math.PI * 2); g.fill();
      if (n === selected || (path && n === path.nodes.at(-1))) {
        g.globalAlpha = 1;
        g.strokeStyle = t.c;
        g.lineWidth = 1.2;
        const pulse = ctx.motion.reduced ? 0 : (time * .8) % 1;
        g.beginPath(); g.arc(n.p.x, n.p.y, r * 2 + 4, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1 - pulse;
        g.beginPath(); g.arc(n.p.x, n.p.y, r * 2 + 4 + pulse * 18, 0, Math.PI * 2); g.stroke();
      }
    });
    // Labels: the chosen star, then whatever you hover, then neighbours by
    // importance, skipping any label that would overlap one already placed.
    g.globalAlpha = 1;
    g.font = '500 12px "DM Sans", system-ui, sans-serif';
    g.textBaseline = 'middle';
    const rank = {disease: 0, pathway: 1, gene: 2, protein: 3, paper: 4};
    const end = path?.nodes.at(-1);
    const wanted = order.filter(n => n === selected || n === hover || (focus && related.has(n)) || (!focus && n.type === 'disease'))
      .sort((a, b) => (b === selected) - (a === selected) || (b === end) - (a === end) || (b === hover) - (a === hover) || rank[a.type] - rank[b.type] || b.p.z - a.p.z);
    const placed = [];
    wanted.forEach(n => {
      const strong = n === selected || n === hover || n === end;
      const text = n.label, w = g.measureText(text).width + 14;
      const x = Math.min(W - w - 4, Math.max(4, n.p.x + 10)), y = Math.max(14, n.p.y - 12);
      const box = [x - 2, y - 12, x + w + 2, y + 12];
      if (!strong && placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
      placed.push(box);
      g.globalAlpha = strong ? 1 : .82;
      g.fillStyle = strong ? 'rgba(244,241,251,.95)' : 'rgba(12,10,19,.78)';
      roundRect(x, y - 10, w, 20, 10);
      g.fill();
      g.strokeStyle = TYPES[n.type].c + (strong ? 'ff' : '66');
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = strong ? '#0a0810' : 'rgba(244,241,251,.92)';
      g.fillText(text, x + 7, y + .5);
    });
    g.globalAlpha = 1;
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // ---- Pointer: drag to spin, click to choose.
  let dragging = false, down = null;
  const nearest = (x, y, max = 16) => {
    let best = null, bd = max * max;
    nodes.forEach(n => {
      if (hidden.has(n.type) || !n.p) return;
      const d = (n.p.x - x) ** 2 + (n.p.y - y) ** 2;
      if (d < bd) { bd = d; best = n; }
    });
    return best;
  };
  canvas.addEventListener('pointerdown', event => {
    const r = canvas.getBoundingClientRect();
    down = {x: event.clientX, y: event.clientY, yaw: targetYaw, pitch: targetPitch, moved: false, px: event.clientX - r.left, py: event.clientY - r.top};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    const r = canvas.getBoundingClientRect();
    if (down) {
      const dx = event.clientX - down.x, dy = event.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) > 5) { down.moved = true; dragging = true; stage.classList.add('is-dragging'); }
      if (down.moved) {
        targetYaw = down.yaw + dx * .008;
        targetPitch = Math.max(-1.1, Math.min(1.1, down.pitch + dy * .006));
        lastTouch = performance.now();
        wake();
      }
      return;
    }
    const n = nearest(event.clientX - r.left, event.clientY - r.top);
    if (n !== hover) { hover = n; canvas.style.cursor = n ? 'pointer' : 'grab'; wake(); if (ctx.motion.paused) draw(); }
  });
  const end = event => {
    if (!down) return;
    if (!down.moved && event.type === 'pointerup') {
      const n = nearest(down.px, down.py, 22);
      if (n) choose(n);
    }
    down = null; dragging = false;
    stage.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; wake(); if (ctx.motion.paused) draw(); } });
  canvas.addEventListener('keydown', event => {
    const step = {ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.2], ArrowDown: [0, .2]}[event.key];
    if (!step) return;
    event.preventDefault();
    targetYaw += step[0];
    targetPitch = Math.max(-1.1, Math.min(1.1, targetPitch + step[1]));
    lastTouch = performance.now();
    wake();
  });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(stage);
  new ResizeObserver(resize).observe(stage);
  ctx.motion.on(() => wake());
  resize();
  choose(byId.get('gene-apoe'), false);
}
