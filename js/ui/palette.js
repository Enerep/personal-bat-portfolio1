// ⌘K: jump to any chapter, open any project, or poke at a few hidden things.
const external = [
  {title: 'RoamRep', text: 'roamrep.com · websites for places', href: 'https://www.roamrep.com', c: 'var(--lime)', icon: '↗', keys: 'restaurant cafe bar villa hotel website food bali bangkok guide'},
  {title: 'IntellectGrid', text: 'intellectgrid.si · start a project', href: 'https://www.intellectgrid.si/', c: 'var(--ember)', icon: '↗', keys: 'studio hire agency web design'},
  {title: 'WorldLayer', text: 'worldlayer.si · 3D trek maps', href: 'https://www.worldlayer.si/', c: 'var(--glacier)', icon: '↗', keys: 'map everest trek terrain'},
  {title: 'TrialTrace', text: 'trial-trace.vercel.app', href: 'https://trial-trace.vercel.app/', c: 'var(--lilac)', icon: '↗', keys: 'clinical trials drug evidence'},
  {title: 'Discovery Galaxy', text: 'discover-galaxy-web.vercel.app', href: 'https://discover-galaxy-web.vercel.app/', c: 'var(--gold)', icon: '↗', keys: 'alzheimer gene research'},
  {title: 'Light Lab', text: 'Make a glass print', href: 'light-lab/', c: 'var(--prism)', icon: '◇', keys: 'glass sculpture studio', same: true},
  {title: 'GitHub', text: 'github.com/Enerep', href: 'https://github.com/Enerep', c: 'var(--text)', icon: '↗', keys: 'code source'},
  {title: 'LinkedIn', text: 'linkedin.com/in/bat-art', href: 'https://www.linkedin.com/in/bat-art/', c: 'var(--glacier)', icon: '↗', keys: 'resume cv work'},
  {title: 'Certificates', text: 'All 40+ certifications', href: 'https://enerep.github.io/BatCertificate/', c: 'var(--gold)', icon: '↗', keys: 'learning courses'},
  {title: 'A case for AI acceleration', text: 'Essay', href: 'https://ai-acceleration-cyan.vercel.app', c: 'var(--lilac)', icon: '✎', keys: 'writing essay ai'}
];

export function createPalette({chapters, actions}) {
  const dialog = document.getElementById('palette');
  const input = dialog.querySelector('.palette-input');
  const list = dialog.querySelector('.palette-list');
  let items = [];
  let index = 0;

  const commands = [
    ...chapters.map((c, i) => ({group: 'Go to', title: c.dataset.title, text: `Chapter ${String(i).padStart(2, '0')}`, c: c.dataset.accent, icon: String(i).padStart(2, '0'), keys: c.id, run: () => actions.go?.(`#${c.id}`) ?? location.assign(`#${c.id}`), hash: `#${c.id}`})),
    ...external.map(e => ({group: 'Open', ...e})),
    {group: 'Do', title: 'Skim in 30 seconds', text: 'The recruiter-friendly version', icon: '⚡', c: 'var(--lime)', keys: 'recruiter summary resume cv quick', run: actions.skim},
    {group: 'Do', title: 'Copy my email', text: 'batcontact.help@gmail.com', icon: '@', c: 'var(--ember)', keys: 'contact mail hire', run: actions.copyEmail},
    {group: 'Do', title: 'Split the glass', text: 'Take the b. apart', icon: 'b.', c: 'var(--lilac)', keys: 'seed logo break', run: actions.split},
    {group: 'Do', title: 'Pause or resume motion', text: 'Freeze the world', icon: 'Ⅱ', c: 'var(--text)', keys: 'animation stop calm reduce', run: actions.motion},
    {group: 'Play', title: 'Pick up my phone', text: 'A toy phone with a few working apps', icon: '▯', c: 'var(--lilac)', keys: 'iphone phone mobile apps camera messages photos', run: actions.phone},
    {group: 'Play', title: 'Catch the bat', text: '20 seconds. How many can you get?', icon: '🦇', c: 'var(--gold)', keys: 'game bat play fun', run: actions.catchBat},
    {group: 'Play', title: 'Release the colony', text: 'Or just type “bat” anywhere on the page', icon: '⁂', c: 'var(--prism)', keys: 'bats swarm easter egg secret', run: actions.swarm},
    {group: 'Play', title: 'Shoo the bat', text: 'Hide or bring back the little guy', icon: '⌁', c: 'var(--text-2)', keys: 'bat hide cursor', run: actions.shooBat},
    {group: 'Play', title: 'sudo hire bat', text: 'You know you want to', icon: '#', c: 'var(--mint)', keys: 'sudo hire job offer', run: () => { location.href = 'mailto:batcontact.help@gmail.com?subject=sudo%20hire%20bat'; }}
  ];

  function score(item, q) {
    if (!q) return 1;
    const hay = `${item.title} ${item.text} ${item.keys || ''} ${item.group}`.toLowerCase();
    if (item.title.toLowerCase().startsWith(q)) return 3;
    if (hay.includes(q)) return 2;
    let j = 0; // fuzzy: every character in order
    for (const ch of hay) if (ch === q[j]) j++;
    return j === q.length ? 1 : 0;
  }

  function render() {
    const q = input.value.trim().toLowerCase();
    items = commands.map(c => ({c, s: score(c, q)})).filter(x => x.s > 0).sort((a, b) => q ? b.s - a.s : 0).map(x => x.c);
    index = Math.min(index, Math.max(0, items.length - 1));
    list.replaceChildren();
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'palette-empty';
      li.textContent = q === 'bat' ? 'He’s shy. Try “catch the bat”.' : 'Nothing here yet. Try “trial”, “skim” or “bat”.';
      list.append(li);
      input.removeAttribute('aria-activedescendant');
      return;
    }
    let lastGroup = '';
    items.forEach((item, i) => {
      if (!q && item.group !== lastGroup) {
        lastGroup = item.group;
        const g = document.createElement('li');
        g.className = 'palette-group';
        g.setAttribute('role', 'presentation');
        g.textContent = item.group;
        list.append(g);
      }
      const li = document.createElement('li');
      li.className = 'palette-item';
      li.id = `pal-${i}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === index));
      li.style.setProperty('--c', item.c);
      const icon = document.createElement('span'); icon.className = 'palette-icon'; icon.textContent = item.icon; icon.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span'); text.className = 'palette-text';
      const strong = document.createElement('strong'); strong.textContent = item.title;
      const small = document.createElement('span'); small.textContent = item.text;
      text.append(strong, small);
      const hint = document.createElement('span'); hint.className = 'palette-hint'; hint.textContent = item.href ? (item.same ? 'open' : 'new tab') : item.hash ? 'jump' : 'run';
      li.append(icon, text, hint);
      li.addEventListener('pointermove', () => { if (index !== i) { index = i; highlight(); } });
      li.addEventListener('click', () => run(item));
      list.append(li);
    });
    highlight();
  }
  function highlight() {
    list.querySelectorAll('.palette-item').forEach((el, i) => el.setAttribute('aria-selected', String(i === index)));
    const active = list.querySelector(`#pal-${index}`);
    if (active) { input.setAttribute('aria-activedescendant', active.id); active.scrollIntoView({block: 'nearest'}); }
  }
  function run(item) {
    close();
    if (item.href) {
      if (item.same) location.href = item.href;
      else window.open(item.href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (item.hash) {
      const target = document.querySelector(item.hash);
      target?.scrollIntoView({behavior: document.documentElement.classList.contains('reduced') ? 'auto' : 'smooth'});
      history.pushState(null, '', item.hash);
      return;
    }
    setTimeout(() => item.run?.(), 60);
  }
  function open() {
    if (dialog.open) return;
    input.value = '';
    index = 0;
    render();
    dialog.showModal();
    input.focus();
  }
  function close() { if (dialog.open) dialog.close(); }

  input.addEventListener('input', () => { index = 0; render(); });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); index = (index + 1) % Math.max(1, items.length); highlight(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); index = (index - 1 + items.length) % Math.max(1, items.length); highlight(); }
    else if (event.key === 'Enter') { event.preventDefault(); if (items[index]) run(items[index]); }
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  document.addEventListener('keydown', event => {
    const typing = event.target.closest?.('input, textarea, select, [contenteditable]');
    if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) { event.preventDefault(); dialog.open ? close() : open(); }
    else if (event.key === '/' && !typing && !dialog.open) { event.preventDefault(); open(); }
  });
  // Show the right modifier for the platform.
  if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) document.querySelectorAll('kbd').forEach(k => { if (k.textContent === '⌘K') k.textContent = 'Ctrl K'; });
  return {open, close};
}
