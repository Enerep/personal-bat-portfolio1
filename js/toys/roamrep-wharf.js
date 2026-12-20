// The RoamRep waterfront at night, on a 2D canvas: five places on a quay
// (Ember, Tide, Luna, Morning and yours), string lights, a lighthouse, and the
// whole town mirrored in rippling water. Everything static is drawn once into
// sprites; each frame only composites them and adds the moving light.
export const ORDER = ['ember', 'tide', 'luna', 'morning', 'yours'];
const SPEC = {ember: {w: .9, h: .98}, tide: {w: 1, h: .78}, luna: {w: .86, h: 1.1}, morning: {w: .96, h: .88}, yours: {w: .92, h: 1.02}};

const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgba = (c, a) => { const [r, g, b] = Array.isArray(c) ? c : hex(c); return `rgba(${r},${g},${b},${a})`; };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const rand = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function sprite(w, h, dpr) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {c, g, w, h};
}
function glow(g, x, y, r, color, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, a)); gr.addColorStop(.4, rgba(color, a * .35)); gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
// A lit window: light falls from the top, with a mullion and a dark frame.
function pane(g, x, y, w, h, top, bottom, L, frame = '#120a0e') {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, mix('#140c14', top, L)); gr.addColorStop(1, mix('#0e080e', bottom, L));
  g.fillStyle = frame; g.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = rgba(frame, .9);
  g.fillRect(x + w / 2 - .75, y, 1.5, h);
  if (h > w * .8) g.fillRect(x, y + h * .45, w, 1.5);
}
function awning(g, x, y, w, h, a, b, n) {
  const sw = w / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.beginPath();
    g.moveTo(x + i * sw, y); g.lineTo(x + (i + 1) * sw, y); g.lineTo(x + (i + 1) * sw + sw * .08, y + h);
    g.arc(x + i * sw + sw / 2 + sw * .08, y + h, sw / 2, 0, Math.PI);
    g.closePath(); g.fill();
  }
  const sh = g.createLinearGradient(0, y, 0, y + h + sw / 2);
  sh.addColorStop(0, 'rgba(0,0,0,.05)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = sh; g.fillRect(x, y, w + sw * .1, h + sw / 2);
}
function sign(g, text, x, y, size, color, glowColor, L, weight = 600, spacing = .08) {
  g.save();
  g.font = `${weight} ${size}px "DM Sans", ui-sans-serif, system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = `${size * spacing}px`;
  g.shadowColor = rgba(glowColor, .9 * L); g.shadowBlur = size * 1.1 * L;
  g.fillStyle = mix('#3a3040', color, .35 + .65 * L);
  g.fillText(text, x, y);
  if (L > .5) { g.shadowBlur = size * .4; g.fillText(text, x, y); }
  g.restore();
}
function palm(g, x, y, h, lean) {
  g.save();
  g.strokeStyle = '#1b1426'; g.lineCap = 'round';
  g.lineWidth = Math.max(2, h * .05);
  const tx = x + lean, ty = y - h;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * .1, y - h * .55, tx, ty); g.stroke();
  g.fillStyle = '#163126';
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * .52 + (i > 3 ? .2 : 0);
    const len = h * (.42 + (i % 2) * .08);
    const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .55 + len * .32;
    g.beginPath(); g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * len * .55, ty + Math.sin(a) * len * .7 - 4, ex, ey);
    g.quadraticCurveTo(tx + Math.cos(a) * len * .45, ty + Math.sin(a) * len * .5 + 3, tx, ty);
    g.fill();
  }
  g.restore();
}

// ---- The five places. Each draws in local space: (0,0)-(w,h), standing on y=h.
// L is the light level (1 lit, low when another place has the stage).
// Lights that move each frame are pushed onto `fx` in local coordinates.
const PLACES = {
  ember(g, w, h, L, fx) {
    g.fillStyle = '#2c1512'; g.fillRect(0, h * .08, w, h * .92);
    g.fillStyle = '#43211b'; g.fillRect(-2, h * .05, w + 4, h * .05);
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1;
    for (let y = h * .15; y < h; y += 5.5) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (const x of [w * .12, w * .62]) pane(g, x, h * .16, w * .26, h * .2, '#ffbf73', '#ff7a33', L * .9);
    g.fillStyle = '#1c0e0b'; g.fillRect(w * .1, h * .42, w * .8, h * .12);
    sign(g, 'EMBER', w / 2, h * .482, Math.min(h * .085, w * .13), '#ffe0b8', '#ff8a3d', L);
    awning(g, -3, h * .575, w + 6, h * .07, '#b8332a', '#efdfc9', 7);
    pane(g, w * .08, h * .71, w * .56, h * .25, '#ffad5e', '#e0561f', L);
    g.fillStyle = '#140806'; g.fillRect(w * .71, h * .7, w * .2, h * .3);
    g.fillStyle = rgba('#ff9a4a', .5 * L); g.fillRect(w * .71, h * .7, 1.5, h * .3);
    for (let k = 0; k < 4; k++) fx.push({type: 'candle', x: w * (.15 + k * .14), y: h * .92, r: w * .09, c: '#ff9640', seed: k * 1.7});
    fx.push({type: 'candle', x: w * .25, y: h * .3, r: w * .12, c: '#ff8a3d', seed: 9}, {type: 'candle', x: w * .75, y: h * .3, r: w * .12, c: '#ff8a3d', seed: 4});
  },
  tide(g, w, h, L, fx) {
    const wall = mix('#3a3e4a', '#cfcbc4', .45 + .4 * L);
    g.fillStyle = wall; g.fillRect(0, h * .1, w, h * .78);
    g.fillStyle = mix('#2a2d36', '#e6e2da', .4 + .45 * L); g.fillRect(-3, h * .08, w + 6, h * .04);
    g.strokeStyle = rgba('#e8fffd', .35 * L + .1); g.lineWidth = 1;
    g.beginPath(); for (let x = 2; x < w; x += 7) { g.moveTo(x, h * .02); g.lineTo(x, h * .08); } g.moveTo(0, h * .02); g.lineTo(w, h * .02); g.stroke();
    g.fillStyle = '#16262c'; g.fillRect(w * .2, h * .13, w * .6, h * .12);
    sign(g, 'TIDE', w * .5, h * .19, Math.min(h * .085, w * .11), '#e9fffd', '#3fd6d0', L, 400, .42);
    pane(g, w * .07, h * .28, w * .86, h * .16, '#8ff3ea', '#2fb8b4', L, '#1c2c33');
    pane(g, w * .07, h * .55, w * .38, h * .26, '#7fefe6', '#22a6a6', L, '#1c2c33');
    pane(g, w * .55, h * .55, w * .38, h * .26, '#7fefe6', '#22a6a6', L, '#1c2c33');
    const py = h * .9, ph = h * .1;
    const pool = g.createLinearGradient(0, py, 0, py + ph);
    pool.addColorStop(0, mix('#0b2a33', '#9ffaf2', L)); pool.addColorStop(1, mix('#071a20', '#1fb7c0', L));
    g.fillStyle = mix('#5a5f66', '#e9e6df', .5 * L + .3); g.fillRect(-w * .06, py - 2, w * 1.12, ph + 2);
    g.fillStyle = pool; g.fillRect(-w * .03, py, w * 1.06, ph - 1);
    fx.push({type: 'pool', x: -w * .03, y: py, w: w * 1.06, h: ph - 1});
    fx.push({type: 'soft', x: w * .5, y: h * .36, r: w * .5, c: '#3fe0d6'});
    palm(g, w * 1.12, h, h * 1.05, -w * .14);
  },
  luna(g, w, h, L, fx) {
    g.fillStyle = '#190e2a'; g.fillRect(0, h * .06, w, h * .94);
    g.fillStyle = '#2a1846'; g.fillRect(-2, h * .03, w + 4, h * .05);
    g.fillStyle = '#120a1e'; g.fillRect(w * .62, -h * .06, w * .2, h * .1);
    const cx = w / 2, cy = h * .3, r = w * .22;
    g.save();
    g.shadowColor = rgba('#ff2f92', .9 * L); g.shadowBlur = 16 * L;
    g.strokeStyle = mix('#4a2440', '#ff8ac6', .3 + .7 * L); g.lineWidth = 2.4;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.restore();
    sign(g, 'LUNA', cx, cy + 1, w * .14, '#ffd0e8', '#ff3d9a', L, 500, .16);
    fx.push({type: 'neon', x: cx, y: cy, r, c: '#ff3d9a'});
    pane(g, w * .08, h * .62, w * .34, h * .22, '#ff6fb5', '#7b2bff', L, '#0d0716');
    pane(g, w * .58, h * .62, w * .34, h * .22, '#ff6fb5', '#7b2bff', L, '#0d0716');
    g.fillStyle = '#0b0612'; g.fillRect(w * .4, h * .74, w * .2, h * .26);
    g.save(); g.shadowColor = rgba('#ff3d9a', L); g.shadowBlur = 8 * L;
    g.strokeStyle = mix('#3a2036', '#ff7ab8', L); g.lineWidth = 1.4; g.strokeRect(w * .4, h * .74, w * .2, h * .26);
    g.restore();
  },
  morning(g, w, h, L, fx) {
    g.fillStyle = mix('#4c3a2e', '#e3c59a', .45 + .45 * L); g.fillRect(0, h * .1, w, h * .9);
    g.fillStyle = mix('#3a2b22', '#f2dcb8', .4 + .5 * L); g.fillRect(-2, h * .07, w + 4, h * .05);
    g.fillStyle = mix('#5a4a38', '#fbeed6', .4 + .6 * L); g.fillRect(w * .1, h * .18, w * .8, h * .14);
    sign(g, 'MORNING', w / 2, h * .25, Math.min(h * .085, w * .11), '#5a3418', '#ffcf7a', L * .35, 700, .1);
    for (const x of [w * .22, w * .78]) fx.push({type: 'soft', x, y: h * .16, r: w * .2, c: '#ffd58a'});
    pane(g, w * .1, h * .38, w * .36, h * .14, '#fff0c4', '#ffc46a', L, '#3a2616');
    pane(g, w * .54, h * .38, w * .36, h * .14, '#fff0c4', '#ffc46a', L, '#3a2616');
    awning(g, -4, h * .57, w + 8, h * .08, '#ef8a26', '#fff0da', 8);
    pane(g, w * .08, h * .72, w * .84, h * .25, '#ffe9b4', '#ffb956', L, '#3a2616');
    // Two café umbrellas out front.
    for (const x of [w * .2, w * .8]) {
      const uy = h * .79, ur = w * .15;
      g.fillStyle = '#2a1d14'; g.fillRect(x - .7, uy, 1.4, h - uy);
      g.fillRect(x - ur * .55, h * .925, ur * 1.1, 2);
      g.save();
      g.beginPath(); g.ellipse(x, uy, ur, ur * .55, 0, Math.PI, 0); g.closePath(); g.clip();
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? mix('#6a5040', '#fff0da', L * .7 + .25) : mix('#6a3a1a', '#ef8a26', L * .7 + .25); g.fillRect(x - ur + i * ur / 3, uy - ur, ur / 3 + .5, ur); }
      g.restore();
      g.fillStyle = mix('#6a3a1a', '#ef8a26', L * .7 + .25);
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x - ur + (i + .5) * ur / 3, uy, ur / 6, 0, Math.PI); g.fill(); }
      fx.push({type: 'soft', x, y: uy + 6, r: ur * 1.2, c: '#ffcc80'});
    }
  },
  yours(g, w, h, L, fx, tint) {
    g.fillStyle = '#14203a'; g.fillRect(0, h * .1, w, h * .9);
    g.fillStyle = '#1e2c4c'; g.fillRect(-2, h * .07, w + 4, h * .05);
    g.fillStyle = '#0a1120'; g.fillRect(w * .08, h * .17, w * .84, h * .16);
    g.strokeStyle = rgba(tint, .25 + .4 * L); g.lineWidth = 1; g.strokeRect(w * .08, h * .17, w * .84, h * .16);
    fx.push({type: 'name', x: w * .5, y: h * .25, w: w * .78, h: h * .14});
    const lit = mix('#ffffff', tint, .45);
    pane(g, w * .1, h * .4, w * .35, h * .17, lit, tint, L, '#0b1222');
    pane(g, w * .55, h * .4, w * .35, h * .17, lit, tint, L, '#0b1222');
    pane(g, w * .1, h * .66, w * .5, h * .3, lit, tint, L, '#0b1222');
    g.fillStyle = '#0a101c'; g.fillRect(w * .68, h * .66, w * .22, h * .34);
    fx.push({type: 'soft', x: w * .5, y: h * .7, r: w * .55, c: tint});
    // The lighthouse on the roof.
    const lx = w * .7, base = h * .07, th = h * .48, bw = w * .2, tw = w * .13;
    g.fillStyle = '#e9e6f2';
    g.beginPath(); g.moveTo(lx - bw / 2, base); g.lineTo(lx + bw / 2, base); g.lineTo(lx + tw / 2, base - th); g.lineTo(lx - tw / 2, base - th); g.closePath(); g.fill();
    g.fillStyle = mix('#7a7590', tint, .7);
    for (const f of [.25, .6]) {
      const y0 = base - th * f, y1 = y0 - th * .12, k0 = bw + (tw - bw) * f, k1 = bw + (tw - bw) * (f + .12);
      g.beginPath(); g.moveTo(lx - k0 / 2, y0); g.lineTo(lx + k0 / 2, y0); g.lineTo(lx + k1 / 2, y1); g.lineTo(lx - k1 / 2, y1); g.closePath(); g.fill();
    }
    g.fillStyle = '#1a1830'; g.fillRect(lx - tw * .75, base - th - 2, tw * 1.5, 3);
    g.fillStyle = mix('#40384a', '#fff4d6', .5 + .5 * L); g.fillRect(lx - tw * .42, base - th - h * .11, tw * .84, h * .09);
    g.fillStyle = '#1a1830';
    g.beginPath(); g.moveTo(lx - tw * .55, base - th - h * .11); g.lineTo(lx, base - th - h * .2); g.lineTo(lx + tw * .55, base - th - h * .11); g.closePath(); g.fill();
    fx.push({type: 'lamp', x: lx, y: base - th - h * .065});
  }
};

export function createWharf(canvas, {onPick, onHover} = {}) {
  const main = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, mobile = false, reserve = 0;
  let u = 100, qY = 0, wy0 = 0, worldW = 0, viewW = 0, maxCam = 0, cam = 0, camTarget = 0;
  let sky, hills, quay, scene, bulb, nameSprite = null;
  let places = [], bulbs = [], stars = [], moon = {x: 0, y: 0, r: 20};
  let selected = 'ember', hovered = null, yoursName = 'YOUR PLACE', yoursTint = '#ffcf7a', ignite = 1;
  let drag = null;

  function layout() {
    mobile = W < 700;
    viewW = W - reserve;
    const pad = mobile ? 18 : 26;
    u = Math.max(mobile ? 100 : 104, Math.min(170, (viewW - pad * 2) / ORDER.length));
    qY = Math.round(H * (mobile ? .73 : .74));
    wy0 = qY + 9;
    worldW = pad * 2 + u * ORDER.length;
    maxCam = Math.max(0, worldW - viewW);
    // Places stand tall, but never into the caption at the top left.
    const cap = qY - (mobile ? 104 : 170);
    const scale = Math.min(mobile ? 1.12 : 1.3, cap / (u * 1.1));
    places = ORDER.map((key, i) => {
      const s = SPEC[key];
      const w = u * s.w, h = u * s.h * scale;
      return {key, i, w, h, x: pad + u * (i + .5) - w / 2, top: qY - h, focus: key === selected ? 1 : 0, fx: []};
    });
  }

  function build() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    layout();
    const r = rand(7);
    // Sky, stars and the moon, on a layer that drifts slowly with the camera.
    const skyW = W + maxCam * .12 + 8;
    sky = sprite(skyW, wy0, dpr);
    const gr = sky.g.createLinearGradient(0, 0, 0, qY);
    gr.addColorStop(0, '#08071a'); gr.addColorStop(.38, '#1a1338'); gr.addColorStop(.66, '#3d2150'); gr.addColorStop(.86, '#79365a'); gr.addColorStop(1, '#b7585a');
    sky.g.fillStyle = gr; sky.g.fillRect(0, 0, skyW, wy0);
    stars = [];
    for (let i = 0; i < Math.round(skyW * qY / 2600); i++) {
      const x = r() * skyW, y = r() * qY * .62, s = .4 + r() * 1.1, a = .25 + r() * .6;
      sky.g.fillStyle = `rgba(255,248,255,${a * (1 - y / (qY * .7))})`;
      sky.g.fillRect(x, y, s, s);
      if (r() < .18) stars.push({x, y, s: s + .6, p: r() * 6.28, k: 1 + r() * 2});
    }
    moon = {x: (mobile ? .84 : .8) * viewW + maxCam * .06, y: qY * (mobile ? .17 : .2), r: mobile ? 15 : 22};
    glow(sky.g, moon.x, moon.y, moon.r * 5, '#ff9a5c', .28);
    const mg = sky.g.createRadialGradient(moon.x - moon.r * .3, moon.y - moon.r * .3, 1, moon.x, moon.y, moon.r);
    mg.addColorStop(0, '#ffd2a1'); mg.addColorStop(1, '#f39257');
    sky.g.fillStyle = mg; sky.g.beginPath(); sky.g.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2); sky.g.fill();
    sky.g.fillStyle = 'rgba(190,90,50,.22)';
    for (const [dx, dy, rr] of [[-.3, -.1, .22], [.25, .25, .16], [.1, -.4, .1]]) { sky.g.beginPath(); sky.g.arc(moon.x + dx * moon.r, moon.y + dy * moon.r, rr * moon.r, 0, Math.PI * 2); sky.g.fill(); }
    // Hills across the bay, with a few far-off windows.
    const hillW = W + maxCam * .35 + 8;
    hills = sprite(hillW, wy0, dpr);
    for (const [col, amp, base, f, seed] of [['#2a1c44', u * .62, qY - u * .2, .011, 1], ['#1b1430', u * .4, qY - u * .05, .019, 4]]) {
      hills.g.fillStyle = col;
      hills.g.beginPath(); hills.g.moveTo(0, wy0);
      for (let x = 0; x <= hillW; x += 6) {
        const y = base - amp * (.55 + .3 * Math.sin(x * f + seed) + .15 * Math.sin(x * f * 2.7 + seed * 2));
        hills.g.lineTo(x, y);
      }
      hills.g.lineTo(hillW, wy0); hills.g.closePath(); hills.g.fill();
    }
    for (let i = 0; i < hillW / 26; i++) {
      const x = r() * hillW, y = qY - u * .12 - r() * u * .25;
      hills.g.fillStyle = `rgba(255,${180 + r() * 50 | 0},120,${.35 + r() * .4})`;
      hills.g.fillRect(x, y, 1.4, 1.4);
    }
    // The quay: stone edge and lamp posts.
    quay = sprite(worldW, wy0, dpr);
    const q = quay.g;
    q.fillStyle = '#251f33'; q.fillRect(0, qY, worldW, wy0 - qY);
    q.fillStyle = '#4b4262'; q.fillRect(0, qY, worldW, 1.5);
    q.fillStyle = 'rgba(0,0,0,.35)';
    for (let x = 8; x < worldW; x += 22) q.fillRect(x, qY + 2, 1, wy0 - qY - 2);
    const lampXs = [];
    for (let i = 0; i <= ORDER.length; i++) lampXs.push(places[0].x - (u - places[0].w) / 2 + u * i - (i === 0 ? -6 : i === ORDER.length ? 6 : 0));
    for (const x of lampXs) {
      const top = qY - u * .46;
      q.fillStyle = '#100c1a'; q.fillRect(x - 1.2, top, 2.4, qY - top);
      q.fillRect(x - 3, top - 2, 6, 3);
      glow(q, x, top - 5, 22, '#ffcf8a', .55);
      q.fillStyle = '#fff1d0'; q.beginPath(); q.arc(x, top - 5, 2.6, 0, Math.PI * 2); q.fill();
    }
    // String lights from lamp to lamp, sagging between the places.
    bulbs = [];
    for (let i = 0; i < lampXs.length - 1; i++) {
      const x0 = lampXs[i], x1 = lampXs[i + 1], y0 = qY - u * .46 - 6;
      const n = Math.max(4, Math.round((x1 - x0) / 11));
      for (let k = 1; k < n; k++) { const t = k / n; bulbs.push({x: x0 + (x1 - x0) * t, y: y0 + Math.sin(t * Math.PI) * u * .09, p: r() * 6.28}); }
      q.strokeStyle = 'rgba(20,14,30,.9)'; q.lineWidth = .8;
      q.beginPath(); q.moveTo(x0, y0); q.quadraticCurveTo((x0 + x1) / 2, y0 + u * .18, x1, y0); q.stroke();
    }
    bulb = sprite(14, 14, dpr);
    glow(bulb.g, 7, 7, 7, '#ffd58f', 1);
    bulb.g.fillStyle = '#fff6dc'; bulb.g.fillRect(6.2, 6.2, 1.6, 1.6);
    scene = sprite(W, wy0, dpr);
    places.forEach(drawPlace);
    drawName();
    camTarget = targetFor(selected); cam = camTarget;
  }

  function drawPlace(p) {
    const padX = u * .4, padT = u * .62;
    const make = L => {
      const s = sprite(p.w + padX * 2, p.h + padT + 2, dpr);
      s.g.translate(padX, padT);
      const fx = [];
      PLACES[p.key](s.g, p.w, p.h, L, fx, yoursTint);
      return {s, fx};
    };
    const lit = make(1), dim = make(.32);
    p.lit = lit.s; p.dim = dim.s; p.fx = lit.fx; p.padX = padX; p.padT = padT;
  }
  function drawName() {
    const p = places.find(x => x.key === 'yours');
    const f = p?.fx.find(x => x.type === 'name');
    if (!f) return;
    const s = sprite(f.w + 20, f.h + 20, dpr);
    const text = yoursName.toUpperCase();
    let size = f.h * .62;
    s.g.font = `600 ${size}px "DM Sans", sans-serif`;
    const width = s.g.measureText(text).width * 1.08;
    if (width > f.w) size *= f.w / width;
    sign(s.g, text, s.w / 2, s.h / 2 + 1, size, mix('#ffffff', yoursTint, .35), yoursTint, 1, 600, .06);
    nameSprite = s;
  }

  function targetFor(key) {
    const p = places.find(x => x.key === key);
    if (!p || !maxCam) return 0;
    return Math.max(0, Math.min(maxCam, p.x + p.w / 2 - viewW / 2));
  }

  function frame(t, dt) {
    if (!scene) return false;
    if (!drag) cam = damp(cam, camTarget, 6, dt);
    let busy = Math.abs(cam - camTarget) > .3 || !!drag;
    const s = scene.g;
    s.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.globalCompositeOperation = 'source-over';
    s.drawImage(sky.c, -cam * .12, 0, sky.w, sky.h);
    s.globalCompositeOperation = 'lighter';
    for (const st of stars) {
      const a = .35 + .35 * Math.sin(t * st.k + st.p);
      s.fillStyle = `rgba(255,244,255,${a})`; s.fillRect(st.x - cam * .12, st.y, st.s, st.s);
    }
    s.globalCompositeOperation = 'source-over';
    s.drawImage(hills.c, -cam * .35, 0, hills.w, hills.h);
    // The lighthouse beam sweeps the sky behind the town.
    const yours = places.find(x => x.key === 'yours');
    const lamp = yours.fx.find(x => x.type === 'lamp');
    const lyF = .45 + .55 * yours.focus;
    if (lamp) {
      const lx = yours.x + lamp.x - cam, ly = yours.top + lamp.y;
      const a = t * .9, c = Math.cos(a), len = u * 3.4 * Math.abs(c);
      s.globalCompositeOperation = 'lighter';
      const bg = s.createLinearGradient(lx, ly, lx + Math.sign(c) * len, ly);
      bg.addColorStop(0, rgba(mix('#fff2cf', yoursTint, .3), .32 * lyF)); bg.addColorStop(1, rgba(yoursTint, 0));
      s.fillStyle = bg;
      s.beginPath(); s.moveTo(lx, ly - 2); s.lineTo(lx + Math.sign(c) * len, ly - u * .32 * Math.abs(c) - 4); s.lineTo(lx + Math.sign(c) * len, ly + u * .2 * Math.abs(c) + 4); s.lineTo(lx, ly + 2); s.closePath(); s.fill();
      glow(s, lx, ly, u * (.16 + .22 * Math.max(0, Math.sin(a))), '#fff2cf', .55 * lyF);
      s.globalCompositeOperation = 'source-over';
    }
    for (const p of places) {
      const target = p.key === selected ? 1 : p.key === hovered ? .6 : 0;
      p.focus = damp(p.focus, target, 7, dt);
      if (Math.abs(p.focus - target) > .004) busy = true;
      const x = p.x - p.padX - cam, y = p.top - p.padT;
      if (x > W || x + p.lit.w < 0) continue;
      s.globalAlpha = 1; s.drawImage(p.dim.c, x, y, p.dim.w, p.dim.h);
      s.globalAlpha = .3 + .7 * p.focus; s.drawImage(p.lit.c, x, y, p.lit.w, p.lit.h);
      s.globalAlpha = 1;
      lights(s, p, p.x - cam, p.top, t, .35 + .65 * p.focus);
    }
    s.drawImage(quay.c, -cam, 0, quay.w, quay.h);
    s.globalCompositeOperation = 'lighter';
    for (const b of bulbs) {
      s.globalAlpha = .55 + .45 * Math.sin(t * 2.2 + b.p);
      s.drawImage(bulb.c, b.x - 7 - cam, b.y - 7, 14, 14);
    }
    s.globalAlpha = 1; s.globalCompositeOperation = 'source-over';
    // Water: the town upside down, rippling, darkening with depth.
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.clearRect(0, 0, canvas.width, canvas.height);
    main.drawImage(scene.c, 0, 0);
    const Wd = canvas.width, Hd = canvas.height, w0 = Math.round(wy0 * dpr), step = Math.max(1, Math.round(dpr * 1.5));
    for (let y = w0; y < Hd; y += step) {
      const d = (y - w0) / dpr;
      const src = w0 - 2 * dpr - (y - w0) * .86;
      if (src < 0) break;
      const off = (Math.sin(d * .1 + t * 1.6) * (.6 + d * .06) + Math.sin(d * .31 - t * 2.3) * .5) * dpr;
      main.drawImage(scene.c, 0, src, Wd, step, off, y, Wd, step);
    }
    main.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tint = main.createLinearGradient(0, wy0, 0, H);
    tint.addColorStop(0, 'rgba(14,10,34,.34)'); tint.addColorStop(1, 'rgba(5,4,14,.86)');
    main.fillStyle = tint; main.fillRect(0, wy0, W, H - wy0);
    main.globalCompositeOperation = 'lighter';
    const mx = moon.x - cam * .12, rows = 16, waterH = H - wy0;
    for (let i = 0; i < rows; i++) {
      const y = wy0 + 4 + (i / rows) ** 1.25 * waterH;
      const a = (.16 + .14 * Math.sin(t * 2.6 + i * 1.9)) * (1 - i / rows);
      const len = moon.r * (1.4 - i / rows * .6) * (.6 + .4 * Math.sin(t * 1.3 + i));
      main.fillStyle = `rgba(255,178,120,${a})`;
      main.fillRect(mx - len / 2 + Math.sin(t + i) * 3, y, len, 1.2);
    }
    main.fillStyle = 'rgba(255,255,255,.05)'; main.fillRect(0, wy0, W, 1);
    main.globalCompositeOperation = 'source-over';
    return busy;
  }

  // The light that moves: candle flicker, neon hum, pool shimmer, the name sign.
  function lights(s, p, ox, oy, t, k) {
    s.globalCompositeOperation = 'lighter';
    for (const f of p.fx) {
      const x = ox + f.x, y = oy + f.y;
      if (f.type === 'candle') {
        const fl = .55 + .25 * Math.sin(t * 9.1 + f.seed * 3) + .2 * Math.sin(t * 23.7 + f.seed);
        glow(s, x, y, f.r, f.c, .3 * fl * k);
      } else if (f.type === 'soft') {
        glow(s, x, y, f.r, f.c, .14 * k);
      } else if (f.type === 'neon') {
        const drop = Math.sin(t * 5.3) > .93 && Math.sin(t * 17.1) > 0 ? .35 : 1;
        glow(s, x, y, f.r * 2.2, f.c, .26 * k * drop * (.92 + .08 * Math.sin(t * 90)));
      } else if (f.type === 'pool') {
        s.save(); s.beginPath(); s.rect(x, y, f.w, f.h); s.clip();
        s.strokeStyle = `rgba(220,255,252,${.45 * k})`; s.lineWidth = .9;
        for (let i = 0; i < 6; i++) {
          s.beginPath();
          for (let xx = 0; xx <= f.w; xx += 4) s.lineTo(x + xx, y + f.h * (i + .5) / 6 + Math.sin(xx * .19 + t * 2.2 + i * 1.3) * 1.4);
          s.stroke();
        }
        s.restore();
        glow(s, x + f.w / 2, y + f.h / 2, f.w * .6, '#5ff2e8', .16 * k);
      } else if (f.type === 'name' && nameSprite) {
        ignite = Math.min(1, ignite + 1 / 60);
        const flick = ignite >= 1 ? 1 : (ignite < .25 ? (Math.sin(ignite * 90) > 0 ? .7 : .05) : ignite < .5 ? .35 + .3 * Math.sin(ignite * 60) : ignite);
        s.globalCompositeOperation = 'source-over';
        s.globalAlpha = Math.max(0, flick) * (.45 + .55 * k);
        s.drawImage(nameSprite.c, x - nameSprite.w / 2, y - nameSprite.h / 2, nameSprite.w, nameSprite.h);
        s.globalAlpha = 1;
        s.globalCompositeOperation = 'lighter';
      }
    }
    s.globalCompositeOperation = 'source-over';
  }

  function hit(x, y) {
    for (const p of places) {
      const l = p.x - cam - 6, r = p.x + p.w - cam + 6;
      if (x >= l && x <= r && x <= viewW && y >= p.top - (p.key === 'yours' ? u * .6 : 8)) return p.key;
    }
    return null;
  }
  const point = e => { const r = canvas.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
  canvas.addEventListener('pointerdown', e => {
    const {x, y} = point(e);
    drag = {x, y, cam, moved: false, id: e.pointerId};
  });
  canvas.addEventListener('pointermove', e => {
    const {x, y} = point(e);
    if (drag && drag.id === e.pointerId) {
      if (!drag.moved && Math.abs(x - drag.x) > 6 && maxCam) { drag.moved = true; canvas.setPointerCapture?.(e.pointerId); }
      if (drag.moved) { cam = camTarget = Math.max(0, Math.min(maxCam, drag.cam - (x - drag.x))); onHover?.(null, true); return; }
    }
    const key = hit(x, y);
    if (key !== hovered) { hovered = key; canvas.style.cursor = key ? 'pointer' : maxCam ? 'grab' : ''; onHover?.(key); }
  });
  const end = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const was = drag; drag = null;
    if (!was.moved && e.type === 'pointerup') { const {x, y} = point(e); const key = hit(x, y); if (key) onPick?.(key); }
    onHover?.(hovered);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (!drag && hovered) { hovered = null; onHover?.(null); } });

  return {
    build,
    frame,
    reserveRight(px) { if (px !== reserve) { reserve = px; build(); } },
    select(key) { selected = key; camTarget = targetFor(key); },
    setYours(name, tint) {
      const text = (name || 'Your place').trim() || 'Your place';
      const tintChanged = tint !== yoursTint;
      if (text.toUpperCase() === yoursName.toUpperCase() && !tintChanged) return;
      yoursName = text; yoursTint = tint;
      if (tintChanged) { const p = places.find(x => x.key === 'yours'); if (p) drawPlace(p); }
      drawName();
      ignite = 0;
    },
    pin(key) {
      const p = places.find(x => x.key === key);
      if (!p) return null;
      const x = p.x + p.w / 2 - cam;
      return {x, y: p.top - (key === 'yours' ? p.h * .62 : key === 'luna' ? p.h * .08 : 10), visible: x > 20 && x < viewW - 20};
    }
  };
}
