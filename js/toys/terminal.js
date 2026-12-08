// A terminal that talks back. `proofpatch verify` replays an illustrative run
// in ProofPatch's real output format; nothing executes on your machine.
const PROJECTS = [
  {key: 'roamrep', name: 'RoamRep', text: 'city guides · Bali, Bangkok', href: 'https://www.roamrep.com', c: 'lime'},
  {key: 'intellectgrid', name: 'IntellectGrid', text: 'interactive web studio', href: 'https://www.intellectgrid.si/', c: 'ember'},
  {key: 'worldlayer', name: 'WorldLayer', text: '3D trek maps', href: 'https://www.worldlayer.si/', c: 'glacier'},
  {key: 'trialtrace', name: 'TrialTrace', text: 'clinical-trial evidence', href: 'https://trial-trace.vercel.app/', c: 'lilac'},
  {key: 'galaxy', name: 'Discovery Galaxy', text: 'Alzheimer’s research map', href: 'https://discover-galaxy-web.vercel.app/', c: 'gold'},
  {key: 'proofpatch', name: 'ProofPatch', text: 'checks + evidence, locally', href: 'https://github.com/Enerep/PROOFPATCH', c: 'mint'},
  {key: 'light-lab', name: 'Light Lab', text: 'glass studio', href: 'light-lab/', c: 'prism'}
];
const COMMANDS = ['help', 'proofpatch verify', 'proofpatch verify --broken', 'npm run demo', 'npm run demo:broken', 'cat report.md', 'ls projects', 'open ', 'cd ', 'whoami', 'contact', 'skim', 'date', 'echo ', 'history', 'clear', 'sudo hire bat', 'exit'];

export default function terminal(root, ctx) {
  const screen = root.querySelector('.term-screen');
  const form = root.querySelector('.term-form');
  const input = root.querySelector('.term-input');
  const history = [];
  let hIndex = 0, busy = false, lastReport = null;
  const wait = ms => ctx.motion.reduced ? Promise.resolve() : new Promise(r => setTimeout(r, ms));

  function line(...parts) {
    const p = document.createElement('p');
    p.className = 'term-out';
    parts.forEach(part => {
      if (typeof part === 'string') { p.append(part); return; }
      const node = document.createElement(part.href ? 'a' : 'span');
      if (part.cls) node.className = part.cls;
      node.textContent = part.t;
      if (part.href) { node.href = part.href; if (!part.same) { node.target = '_blank'; node.rel = 'noopener noreferrer'; } }
      p.append(node);
    });
    screen.append(p);
    screen.scrollTop = screen.scrollHeight;
    return p;
  }
  const blank = () => line(' ');

  async function verify(broken) {
    const started = Date.now();
    const id = new Date().toISOString().slice(0, 16).replace(/:/g, '-');
    line({t: 'ProofPatch 0.1.0', cls: 't-strong'}, {t: '   (illustrative run)', cls: 't-dim'});
    blank();
    const checks = [
      ['Tests', 482], ['Lint', 311], ['Typecheck', null], ['Build', 1230],
      ['Browser: Add a note', 380], ['Browser: Reject a blank note', 214]
    ];
    let pass = 0, fail = 0, skip = 0;
    for (const [name, ms] of checks) {
      if (ms === null) { skip++; line({t: 'SKIP  ', cls: 't-skip'}, `${name} `, {t: '(no "typecheck" script)', cls: 't-dim'}); await wait(160); continue; }
      const run = line({t: 'RUN   ', cls: 't-run'}, name, {t: ' …', cls: 't-dim t-blink'});
      await wait(Math.min(900, 180 + ms * .45));
      run.remove();
      const failed = broken && name === 'Browser: Reject a blank note';
      if (failed) {
        fail++;
        line({t: 'FAIL  ', cls: 't-fail'}, `${name} (${ms} ms)`);
        line({t: '      expected text “Write something first” was not found', cls: 't-fail-dim'});
        line({t: '      screenshot: .proofpatch/' + id + '/reject-blank-note.png', cls: 't-dim'});
      } else {
        pass++;
        line({t: 'PASS  ', cls: 't-ok'}, `${name} (${ms} ms)`);
      }
    }
    blank();
    const summary = `${pass} passed, ${fail} failed, ${skip} skipped.`;
    line({t: fail ? 'FAILED: ' : 'PASSED: ', cls: fail ? 't-fail t-strong' : 't-ok t-strong'}, summary);
    line({t: 'Report: ', cls: 't-dim'}, `.proofpatch/${id}/report.md`);
    line({t: 'Only the checks listed above were verified.', cls: 't-dim'});
    if (fail) line({t: 'exit code 1', cls: 't-fail-dim'});
    lastReport = {id, pass, fail, skip, broken, took: Date.now() - started};
  }

  const handlers = {
    help() {
      line({t: 'Things I understand:', cls: 't-strong'});
      [['proofpatch verify', 'replay a run (add --broken to see a failure)'], ['cat report.md', 'read the last report'], ['ls projects', 'everything on this branch'], ['open <project>', 'open one in a new tab'], ['cd <chapter>', 'jump around this page'], ['whoami', 'about me'], ['contact', 'copy my email'], ['skim', 'the 30-second version'], ['clear', 'tidy up']]
        .forEach(([cmd, text]) => line({t: cmd.padEnd(20, ' '), cls: 't-cmd'}, {t: text, cls: 't-dim'}));
      line({t: 'Tab completes. ↑ ↓ walk your history.', cls: 't-dim'});
    },
    async proofpatch(args) {
      if (args[0] === 'verify') return verify(args.includes('--broken'));
      line('Usage: proofpatch verify [--cwd <path>]');
      line({t: '       proofpatch init --github', cls: 't-dim'});
    },
    async npm(args) {
      if (args[0] === 'run' && args[1] === 'demo') return verify(false);
      if (args[0] === 'run' && args[1] === 'demo:broken') return verify(true);
      if (args[0] === 'install' || args[0] === 'i' || args[0] === 'ci') { line({t: 'added 0 packages. This page has no dependencies.', cls: 't-dim'}); return; }
      line('Try ', {t: 'npm run demo', cls: 't-cmd'}, ' or ', {t: 'npm run demo:broken', cls: 't-cmd'});
    },
    cat(args) {
      if (args[0] !== 'report.md') { line(`cat: ${args[0] || ''}: no such file`); return; }
      if (!lastReport) { line('No report yet. Run ', {t: 'proofpatch verify', cls: 't-cmd'}, ' first.'); return; }
      const r = lastReport;
      line({t: `# ProofPatch report · ${r.id}`, cls: 't-strong'});
      line(`Result: `, {t: r.fail ? 'FAILED' : 'PASSED', cls: r.fail ? 't-fail' : 't-ok'}, ` · ${r.pass} passed, ${r.fail} failed, ${r.skip} skipped`);
      line({t: `Evidence: command logs, ${r.fail ? '1 screenshot' : 'browser screenshots'}, report.json`, cls: 't-dim'});
      if (r.fail) line({t: 'Next: open the screenshot, fix the blank-note message, run verify again.', cls: 't-dim'});
    },
    ls(args) {
      if (args[0] && args[0] !== 'projects') { line(`ls: ${args[0]}: try “ls projects”`); return; }
      PROJECTS.forEach(p => line({t: '● ', cls: `t-${p.c}`}, {t: p.key.padEnd(15, ' '), href: p.href, cls: 't-link', same: p.href.startsWith('light')}, {t: p.text, cls: 't-dim'}));
    },
    open(args) {
      const p = PROJECTS.find(x => x.key === (args[0] || '').toLowerCase() || x.name.toLowerCase() === args.join(' ').toLowerCase());
      if (!p) { line(`open: which one? Try `, {t: 'ls projects', cls: 't-cmd'}); return; }
      line(`Opening ${p.name} …`);
      if (p.href.startsWith('light')) location.href = p.href; else window.open(p.href, '_blank', 'noopener,noreferrer');
    },
    cd(args) {
      const target = (args[0] || '').replace(/^#|\/$/g, '').toLowerCase();
      const map = {'..': 'home', '~': 'home', '/': 'home', home: 'home', top: 'home', contact: 'contact', about: 'about', honors: 'honors', markets: 'pursuits', 'light-lab': 'light-lab', lightlab: 'light-lab'};
      const id = map[target] || PROJECTS.find(p => p.key === target)?.key || target;
      if (!id || !document.getElementById(id)) { line(`cd: no such branch: ${args[0] || ''}`); return; }
      line({t: `→ #${id}`, cls: 't-dim'});
      setTimeout(() => ctx.goTo(`#${id}`), 250);
    },
    whoami() {
      line({t: 'Bat-Ochir', cls: 't-strong'}, ' (call me Bat)');
      line({t: 'Founder of RoamRep. Builds with IntellectGrid. Ships WorldLayer.', cls: 't-dim'});
      line({t: 'Summa cum laude · 40+ certifications · chess, hoops, hip hop.', cls: 't-dim'});
    },
    contact() { ctx.copy('batcontact.help@gmail.com'); line('batcontact.help@gmail.com ', {t: '(copied)', cls: 't-ok'}); },
    email() { handlers.contact(); },
    skim() { line({t: 'Opening the 30-second version…', cls: 't-dim'}); setTimeout(() => ctx.goTo('#skim'), 250); },
    date() { line(new Date().toString()); },
    echo(args) { line(args.join(' ')); },
    history() { history.forEach((h, i) => line({t: String(i + 1).padStart(3, ' ') + '  ', cls: 't-dim'}, h)); },
    clear() { screen.replaceChildren(); },
    exit() { line('There is no exit. Only more branches. Keep scrolling ↓'); },
    bat() { line('🦇 He’s around somewhere. Press ', {t: '⌘K', cls: 't-cmd'}, ' and try “catch the bat”.'); },
    sudo(args) {
      if (args.join(' ') === 'hire bat') {
        line({t: '[sudo] permission granted.', cls: 't-ok'});
        line('Opening your mail app …');
        setTimeout(() => { location.href = 'mailto:batcontact.help@gmail.com?subject=sudo%20hire%20bat'; }, 500);
        return;
      }
      line({t: 'Nice try. This incident will be reported to the bat.', cls: 't-fail-dim'});
    },
    rm() { line({t: 'Not today.', cls: 't-fail-dim'}); },
    vim() { line('Bold choice. You are now stuck forever. (Type clear.)'); },
    emacs() { handlers.vim(); },
    hello() { line('Hi! 👋 Type ', {t: 'help', cls: 't-cmd'}, '.'); },
    hi() { handlers.hello(); }
  };

  async function run(raw) {
    const cmd = raw.trim();
    if (!cmd || busy) return;
    busy = true;
    root.classList.add('is-busy');
    history.push(cmd);
    hIndex = history.length;
    line({t: '~ ❯ ', cls: 't-prompt'}, {t: cmd, cls: 't-typed'});
    const [name, ...args] = cmd.split(/\s+/);
    const handler = handlers[name.toLowerCase()];
    try {
      if (handler) await handler(args);
      else line(`command not found: ${name}. Type `, {t: 'help', cls: 't-cmd'}, '.');
    } finally {
      busy = false;
      root.classList.remove('is-busy');
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    run(value);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp') { event.preventDefault(); hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex] || ''; }
    else if (event.key === 'ArrowDown') { event.preventDefault(); hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ''; }
    else if (event.key === 'Tab' && input.value) {
      const match = COMMANDS.find(c => c.startsWith(input.value));
      if (match) { event.preventDefault(); input.value = match; }
    } else if (event.key === 'l' && event.ctrlKey) { event.preventDefault(); handlers.clear(); }
  });
  screen.addEventListener('click', () => { if (!getSelection()?.toString()) input.focus({preventScroll: true}); });
  root.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', async () => {
    if (busy) return;
    const cmd = b.dataset.cmd;
    input.value = '';
    for (const ch of cmd) { input.value += ch; await wait(28); }
    input.value = '';
    run(cmd);
  }));

  line({t: 'ProofPatch playground', cls: 't-strong'}, {t: ' · nothing here runs on your machine', cls: 't-dim'});
  line('Try ', {t: 'proofpatch verify', cls: 't-cmd'}, ', or ', {t: 'help', cls: 't-cmd'}, '.');
}
