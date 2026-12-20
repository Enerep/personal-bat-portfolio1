# BatBranch — Bat-Ochir’s portfolio

A public personal portfolio at [batbranch.com](https://www.batbranch.com/), hosted on Vercel. Static HTML, CSS and vanilla JavaScript modules: no build step, no frameworks, no backend, no trackers.

The page is a glass branch you grow by scrolling. The hero is the glass “b.” mark; each project is a branch tip on a hand-written WebGL 2 tree, and every project has something to play with right on the page.

## Source of truth

- **Repository:** [Enerep/personal-bat-portfolio1](https://github.com/Enerep/personal-bat-portfolio1), `master` branch.
- **Production:** the existing Vercel project serving [batbranch.com](https://www.batbranch.com/). Pushing `master` deploys it.

## Run locally

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open [the portfolio](http://127.0.0.1:4173/) or [Light Lab](http://127.0.0.1:4173/light-lab/).

## Files

- `index.html` — all content: hero, eleven chapters, the Skim view (`#skim`) and the ⌘K palette.
- `styles/site.css` — design tokens, layout, chapters, panels, Skim, palette, bat.
- `styles/toys.css` — the interactive pieces, honors, pursuits and about.
- `styles/phone.css` — Bat’s phone. Loaded on first pick-up. Inside the screen every size is in `--u`, 1/430 of the screen’s width, so the phone scales as one piece.
- `js/main.js` — orchestration: scroll → camera stations, chapter readout, branch map, Explore/Skim views, lazy toy loading, motion preferences.
- `js/world/` — the WebGL 2 scene. `tree.js` builds the glass seed, trunk, branches and camera stations; `world.js` renders it (glass shading, glow sprites, bloom, adaptive quality, context-loss handling); `math.js` holds the vector and matrix helpers.
- `js/phone/` — Bat’s phone, a toy phone you pick up from the About chapter or ⌘K. `phone.js` is the device: lock screen, home screen, apps that grow out of their icons, the bar gesture (flick for home, hold for the app switcher), controls and the island. `apps.js` holds the apps (Messages with pre-written answers, Photos, Maps with the WorldLayer embed, Notes, Clock, Settings that change the real site), `camera.js` shoots Light Lab’s glass, `markets.js` is a practice payoff chart with no real money. On a phone it fills the screen.
- `js/ui/palette.js` — ⌘K / Ctrl K / `/` command palette. `js/ui/bat.js` — the bat that follows the cursor and the “catch the bat” game.
- `js/toys/` — one module per toy, each loaded when it scrolls into view:
  - `roamrep.js` the RoamRep waterfront: tap a place and its website opens on a phone, lit its own way; name your own place for its own address and light. `roamrep-wharf.js` draws the night quay on a 2D canvas, `roamrep-light.js` the WebGL 2 light behind each website
  - `signal.js` the IntellectGrid Signal Field study (needles on springs)
  - `embed.js` the live WorldLayer Everest embed, loaded on request
  - `trialtrace.js` six saved TrialTrace searches drawn as a trial timeline
  - `galaxy.js` the Discovery Galaxy graph as a rotating 3D force layout
  - `terminal.js` a ProofPatch terminal with an illustrative `verify` run
  - `lightlab.js` the Light Lab shader, inline (reuses `light-lab/renderer.js`)
  - `deck.js` the certificate stack; `holo.js` the tilting honor cards
  - `options.js` option payoff curves (Black–Scholes premiums); `chess.js` a mate-in-two puzzle
- `data/trialtrace.json` — snapshot of six TrialTrace searches (ClinicalTrials.gov registry data of 4 Dec 2026).
- `data/galaxy.json` — the Discovery Galaxy entities and sourced claims (snapshot of 7 Dec 2026).
- `assets/shots/` — screenshots of IntellectGrid and WorldLayer. `assets/certs/` — five certificate images for the deck.
- `404.html` — the not-found page; Vercel serves it for any unknown path.
- `light-lab/` — the standalone glass studio, with `assets/glass.css` and `assets/glass.js`.
- `certificates/` — original certificate images kept from the earlier portfolio.

## Accessibility and fallbacks

- Respects `prefers-reduced-motion`; the pause button freezes the scene for everyone else.
- Without WebGL the page keeps a static gradient backdrop and every chapter, toy and link still works.
- Everything is reachable by keyboard: the palette, the chapter map, the timeline (arrow keys), the galaxy (arrow keys, the entity picker or the path finder), the chess board, the strike handles and the certificate deck.
- The Skim view (`/#skim`) is the 30-second, recruiter-friendly version of the page.

Old links (`#selected-work`, `#discovery`, `#highlights`, `#light-lab-feature`) redirect to the matching new chapters.
