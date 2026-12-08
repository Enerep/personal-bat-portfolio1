// Mate in two: 1. Qg8+ Rxg8 2. Nf7#, the smothered mate known as Philidor's legacy.
const START = {g1: 'K', b3: 'Q', h6: 'N', f2: 'P', g2: 'P', h2: 'P', h8: 'k', f8: 'r', g7: 'p', h7: 'p', a7: 'p', b7: 'p'};
const GLYPH = {k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'};
const NAMES = {k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn'};
const FILES = 'abcdefgh';
const sq = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8 ? FILES[f] + (r + 1) : null;
const fr = s => [FILES.indexOf(s[0]), +s[1] - 1];
const white = p => p && p === p.toUpperCase();

function targets(pos, from) {
  const p = pos[from];
  if (!white(p)) return [];
  const [f, r] = fr(from), out = [];
  const tryAdd = s => { if (s && !white(pos[s])) out.push(s); return s && !pos[s]; };
  const t = p.toLowerCase();
  if (t === 'n') [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].forEach(([a, b]) => tryAdd(sq(f + a, r + b)));
  if (t === 'k') [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].forEach(([a, b]) => tryAdd(sq(f + a, r + b)));
  if (t === 'q') [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].forEach(([a, b]) => { for (let i = 1; i < 8; i++) if (!tryAdd(sq(f + a * i, r + b * i))) break; });
  if (t === 'p') {
    const one = sq(f, r + 1), two = sq(f, r + 2);
    if (one && !pos[one]) { out.push(one); if (r === 1 && two && !pos[two]) out.push(two); }
    [-1, 1].forEach(d => { const s = sq(f + d, r + 1); if (s && pos[s] && !white(pos[s])) out.push(s); });
  }
  return out;
}

export default function chess(root, ctx) {
  const board = root.querySelector('.chess-board');
  const status = root.querySelector('.chess-status');
  board.setAttribute('role', 'group');
  let pos, stage, selected, last, hints, locked, hintLevel;
  const cells = {};

  // Build 64 squares, white at the bottom.
  for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) {
    const s = sq(f, r);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chess-sq ${(f + r) % 2 ? 'is-light' : 'is-dark'}`;
    b.dataset.sq = s;
    if (f === 0) b.dataset.rank = r + 1;
    if (r === 0) b.dataset.file = FILES[f];
    board.append(b);
    cells[s] = b;
  }

  function reset() {
    pos = {...START}; stage = 0; selected = null; last = []; hints = []; locked = false; hintLevel = 0;
    root.classList.remove('is-mate');
    say('White to move. Find mate in two.');
    render();
  }
  function say(text) { status.textContent = text; }
  function render(anim) {
    const legal = selected ? targets(pos, selected) : [];
    Object.entries(cells).forEach(([s, b]) => {
      const p = pos[s];
      b.replaceChildren();
      if (p) {
        const span = document.createElement('span');
        span.className = `chess-pc ${white(p) ? 'is-white' : 'is-black'}`;
        span.textContent = GLYPH[p.toLowerCase()];
        span.setAttribute('aria-hidden', 'true');
        b.append(span);
      }
      b.classList.toggle('is-sel', s === selected);
      b.classList.toggle('is-target', legal.includes(s));
      b.classList.toggle('is-capture', legal.includes(s) && !!p);
      b.classList.toggle('is-last', last.includes(s));
      b.classList.toggle('is-hint', hints.includes(s));
      b.classList.toggle('is-mated', stage === 2 && s === 'h8');
      b.setAttribute('aria-label', `${s}${p ? `, ${white(p) ? 'white' : 'black'} ${NAMES[p.toLowerCase()]}` : ''}${legal.includes(s) ? ', move here' : ''}`);
    });
    if (anim && !ctx.motion.reduced) {
      const [from, to] = anim;
      const a = cells[from].getBoundingClientRect(), b = cells[to].getBoundingClientRect();
      cells[to].querySelector('.chess-pc')?.animate([{transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`}, {transform: 'none'}], {duration: 260, easing: 'cubic-bezier(.22,1,.36,1)'});
    }
  }
  function move(from, to) {
    pos[to] = pos[from];
    delete pos[from];
    last = [from, to];
    render([from, to]);
  }
  function attempt(from, to) {
    if (locked) return;
    selected = null;
    hints = [];
    const snapshot = {...pos};
    const lastBefore = last;
    move(from, to);
    const right = (stage === 0 && from === 'b3' && to === 'g8') || (stage === 1 && from === 'h6' && to === 'f7');
    if (right && stage === 0) {
      locked = true;
      say('Check! The king can’t take: your knight guards g8. Black has one move…');
      setTimeout(() => {
        move('f8', 'g8');
        stage = 1; locked = false; hintLevel = 0;
        say('The rook took your queen. Now finish it.');
      }, ctx.motion.reduced ? 300 : 900);
      return;
    }
    if (right && stage === 1) {
      stage = 2; locked = true;
      root.classList.add('is-mate');
      render();
      say('Checkmate! Smothered: the king is walled in by its own pieces.');
      ctx.toast('Mate in two. Nicely done ♞');
      return;
    }
    let why = 'Not quite. Black breathes easy. Look for a check.';
    if (stage === 0 && from === 'h6' && to === 'f7') why = 'Check, but the king slips out to g8. Try something braver.';
    else if (stage === 0 && from === 'b3' && to === 'f7') why = 'The rook just takes your queen.';
    else if (stage === 1) why = 'Close. Which piece can check a king that can’t move?';
    say(why);
    locked = true;
    root.classList.add('is-wrong');
    setTimeout(() => { pos = snapshot; last = lastBefore; locked = false; root.classList.remove('is-wrong'); render(); }, 1200);
  }

  // Click to select and move, or drag a piece.
  let drag = null;
  board.addEventListener('pointerdown', event => {
    const b = event.target.closest('.chess-sq');
    if (!b || locked) return;
    const s = b.dataset.sq;
    if (selected && targets(pos, selected).includes(s)) { attempt(selected, s); return; }
    if (white(pos[s])) {
      selected = s;
      render();
      const pc = b.querySelector('.chess-pc');
      if (pc && event.pointerType !== 'keyboard') {
        drag = {from: s, pc, x: event.clientX, y: event.clientY, moved: false};
        board.setPointerCapture(event.pointerId);
      }
    } else { selected = null; render(); }
  });
  board.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.pc.classList.add('is-drag');
    drag.pc.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
  });
  board.addEventListener('pointerup', event => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    d.pc.classList.remove('is-drag');
    d.pc.style.transform = '';
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest('.chess-sq');
    if (under && targets(pos, d.from).includes(under.dataset.sq)) attempt(d.from, under.dataset.sq);
    else render();
  });
  board.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const b = event.target.closest('.chess-sq');
    if (!b) return;
    event.preventDefault();
    const s = b.dataset.sq;
    if (selected && targets(pos, selected).includes(s)) attempt(selected, s);
    else if (white(pos[s])) { selected = s; render(); cells[s].focus(); }
  });
  board.addEventListener('click', event => event.preventDefault());

  root.querySelector('[data-chess="reset"]').addEventListener('click', reset);
  root.querySelector('[data-chess="hint"]').addEventListener('click', () => {
    if (stage === 2) { say('Already mated. Reset to play again.'); return; }
    hintLevel++;
    if (stage === 0) {
      hints = hintLevel === 1 ? ['b3'] : ['b3', 'g8'];
      say(hintLevel === 1 ? 'Hint: your queen is the bait.' : 'Hint: give the queen away on g8. Check!');
    } else {
      hints = hintLevel === 1 ? ['h6'] : ['h6', 'f7'];
      say(hintLevel === 1 ? 'Hint: the knight does the rest.' : 'Hint: knight to f7. The king has nowhere to go.');
    }
    render();
  });
  reset();
}
