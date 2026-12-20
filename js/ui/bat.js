// The BatBranch bat: follows your cursor, perches on chapter titles when you
// stop moving, and can be caught (⌘K → "Catch the bat").
export function createBat({ctx, chapters}) {
  const el = document.querySelector('.bat');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let hidden = false;
  try { hidden = localStorage.getItem('bb-bat') === 'off'; } catch {}
  const pos = {x: innerWidth + 80, y: 90}, vel = {x: 0, y: 0};
  let mouse = null, lastMove = 0, chapter = null, raf = 0, last = performance.now();
  let game = null;

  const visible = () => !hidden && !ctx.motion.reduced;
  function perchTarget() {
    const anchor = chapter?.querySelector('.kicker-no, .hero-status .live-dot, .kicker');
    if (!anchor) return null;
    const r = anchor.getBoundingClientRect();
    if (r.bottom < 40 || r.top > innerHeight - 40) return null;
    return {x: r.left + r.width / 2 - 27, y: r.top - 26};
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (!visible()) { el.classList.remove('is-on'); return; }
    el.classList.add('is-on');
    let target;
    let perched = false;
    if (game) {
      target = game.target;
      if (mouse) { // flee from the cursor
        const dx = pos.x + 27 - mouse.x, dy = pos.y + 13 - mouse.y, d = Math.hypot(dx, dy);
        if (d < 170) { game.target = {x: clampX(pos.x + dx / d * 260 + (Math.random() - .5) * 200), y: clampY(pos.y + dy / d * 200 + (Math.random() - .5) * 160)}; }
      }
      if (Math.hypot(target.x - pos.x, target.y - pos.y) < 30) game.target = randomSpot();
    } else {
      const idle = !mouse || !fine.matches || now - lastMove > 2200;
      const perch = idle ? perchTarget() : null;
      if (perch) { target = perch; perched = Math.hypot(perch.x - pos.x, perch.y - pos.y) < 6; }
      else if (mouse && fine.matches) target = {x: mouse.x + 26, y: mouse.y - 46};
      else target = {x: innerWidth - 110, y: 96};
    }
    const stiffness = game ? 46 : perched ? 60 : 16, damping = game ? 9 : 7.5;
    vel.x += ((target.x - pos.x) * stiffness - vel.x * damping) * dt;
    vel.y += ((target.y - pos.y) * stiffness - vel.y * damping) * dt;
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    const bob = perched ? 0 : Math.sin(now / 260) * 3;
    const tilt = Math.max(-28, Math.min(28, vel.x * .045));
    el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${(pos.y + bob).toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
    el.classList.toggle('is-perched', perched);
    const moving = Math.hypot(vel.x, vel.y) > 2 || Math.hypot(target.x - pos.x, target.y - pos.y) > 1;
    if (moving || game || (mouse && now - lastMove < 2600)) schedule();
  }
  const clampX = x => Math.max(20, Math.min(innerWidth - 80, x));
  const clampY = y => Math.max(90, Math.min(innerHeight - 60, y));
  const randomSpot = () => ({x: clampX(Math.random() * innerWidth), y: clampY(Math.random() * innerHeight)});
  function schedule() { if (!raf) raf = requestAnimationFrame(tick); }

  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    mouse = {x: event.clientX, y: event.clientY};
    lastMove = performance.now();
    schedule();
  }, {passive: true});
  addEventListener('scroll', schedule, {passive: true});
  ctx.motion.on(schedule);

  el.addEventListener('pointerdown', event => {
    if (!game) return;
    event.preventDefault();
    game.score++;
    el.classList.remove('is-caught'); void el.offsetWidth; el.classList.add('is-caught');
    ctx.toast(`Caught ${game.score}!`);
    pos.x = clampX(Math.random() * innerWidth); pos.y = clampY(Math.random() * innerHeight);
    game.target = randomSpot();
  });

  function startGame() {
    if (ctx.motion.reduced) { ctx.toast('The bat is resting while motion is reduced.'); return; }
    if (hidden) toggle();
    if (game) return;
    game = {score: 0, target: randomSpot()};
    el.classList.add('is-game');
    ctx.toast('Catch the bat! 20 seconds. Click it.');
    schedule();
    setTimeout(() => {
      let best = 0;
      try { best = Math.max(+localStorage.getItem('bb-bat-best') || 0, game.score); localStorage.setItem('bb-bat-best', best); } catch {}
      ctx.toast(game.score ? `Time! You caught ${game.score}. Best: ${best}.` : 'Time! The bat wins this round.');
      game = null;
      el.classList.remove('is-game');
      schedule();
    }, 20000);
  }
  function toggle() {
    hidden = !hidden;
    try { localStorage.setItem('bb-bat', hidden ? 'off' : 'on'); } catch {}
    ctx.toast(hidden ? 'The bat went home.' : 'The bat is back.');
    schedule();
  }
  // The colony: type "bat" anywhere (or ask the palette) and they all come out.
  let swarming = false;
  function swarm() {
    if (ctx.motion.reduced) { ctx.toast('The colony is asleep while motion is reduced.'); return; }
    if (swarming) return;
    swarming = true;
    const svg = el.querySelector('svg');
    const count = innerWidth < 700 ? 16 : 30;
    const flights = [];
    for (let i = 0; i < count; i++) {
      const b = document.createElement('div');
      b.className = 'bat bat-swarm is-on';
      b.setAttribute('aria-hidden', 'true');
      b.append(svg.cloneNode(true));
      const s = .45 + Math.random() * .95;
      b.style.width = `${54 * s}px`;
      b.style.height = `${27 * s}px`;
      b.style.setProperty('--flap-speed', `${.18 + Math.random() * .2}s`);
      document.body.append(b);
      const dir = Math.random() < .75 ? -1 : 1;
      const x0 = dir < 0 ? innerWidth + 90 : -90, x1 = dir < 0 ? -140 : innerWidth + 140;
      const y0 = innerHeight * (.1 + Math.random() * .8), y1 = innerHeight * (.05 + Math.random() * .6);
      const wob = (Math.random() - .5) * innerHeight * .5;
      const frames = [0, .25, .5, .75, 1].map(t => {
        const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 2) * wob * .3 + Math.sin(t * Math.PI) * wob;
        return {transform: `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, 0) rotate(${((Math.random() - .5) * 30).toFixed(0)}deg)`};
      });
      flights.push(b.animate(frames, {duration: 2000 + Math.random() * 1800, delay: Math.random() * 1100, easing: 'cubic-bezier(.35,.1,.65,.95)', fill: 'both'}).finished.then(() => b.remove()));
    }
    ctx.toast('You found the colony.');
    Promise.all(flights).then(() => { swarming = false; });
  }
  let typed = '';
  addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable], dialog')) return;
    typed = (typed + event.key.toLowerCase()).slice(-3);
    if (typed === 'bat') { typed = ''; swarm(); }
  });

  setTimeout(schedule, 2400);
  return {setChapter(c) { chapter = c; schedule(); }, startGame, toggle, swarm, isHidden: () => hidden};
}
