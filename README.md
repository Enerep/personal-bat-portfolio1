# Bat-Ochir — Personal portfolio

This is a normal, public-facing personal portfolio website, hosted on **Vercel**. It uses static HTML, CSS, and vanilla JavaScript, with a procedural WebGL background. There is no build step, backend, database, login, or API key requirement.

## Source of truth (SOT)

- **Authoritative source:** this repository, [Enerep/personal-bat-portfolio1](https://github.com/Enerep/personal-bat-portfolio1), on its existing `master` branch.
- **Production hosting:** the existing Vercel project at [bat-portfolio.vercel.app](https://bat-portfolio.vercel.app/). 

## Run locally

From this directory:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open [the portfolio](http://127.0.0.1:4173/) or [Light Lab](http://127.0.0.1:4173/light-lab/).

## Website files

- `index.html`: portfolio content, the project index, the TrialTrace example, and direct contact links.
- `style.css`: responsive layouts, typography, and motion treatments.
- `script.js`: native-scroll integration, motion preferences, navigation, and interactive previews.
- `assets/work.css` styles the project selector, the TrialTrace dossier, and the compact contact footer.
- `assets/glass.css` and `assets/glass.js` provide the shared glass navigation and controls.
- `light-lab/` is the standalone glass studio. Its renderer traces light through each form and uses Canvas 2D when WebGL is unavailable.
- `assets/achievements.css`: prismatic achievement and exploration-link typography with subtle shimmer.
- `assets/wayfinding.css`: honors, learning, and additional experiments.
- `assets/recognition.css`: the linked XERJ Corpus Hub selection credit for Discovery Galaxy.
- `assets/domain-worlds.css`: the paired WorldLayer and IntellectGrid experiment links and previews.
- `world.js`: procedural WebGL landscape. Rendering stops after inputs settle, with a lower resolution budget for smaller devices.
- `assets/`: vector project artwork, favicon, and social preview.
- `certificates/`: personal certificate images retained from the earlier portfolio.

TrialTrace leads with a dated example from the [simvastatin and multiple sclerosis search](https://trial-trace.vercel.app/search?drug=Simvastatin&condition=Multiple+Sclerosis). Expanding it highlights one of the eleven trials and links to [the withdrawn study](https://clinicaltrials.gov/study/NCT00429442). The portfolio serves this snapshot locally. The full search opens the live app.

Drag the cover sculpture, move the slider with the arrow keys, or hover or focus a featured link to preview a project. Each link jumps directly to its section. With motion paused, the slider selects stills. The bat in the signature flies on a deliberate scene change when motion is enabled. RoamRep follows TrialTrace, ahead of WorldLayer and IntellectGrid, Discovery Galaxy, and ProofPatch. The two domain previews were captured on November 5, 2026. ProofPatch plays an illustrative verification sequence.

Discovery Galaxy's XERJ recognition links to its source listing, which showed selection and licence clearance when checked on October 28, 2026.

In Light Lab, choose a form and a light palette, drag or use the arrow keys to rotate the sculpture, and adjust refraction and spectrum. Copy link stores the settings in the URL. Save PNG exports the artwork at 1600 × 1200 pixels. The studio runs in the browser.

The website respects the device's reduced-motion preference and provides a pause control. Content remains available without WebGL. Typography has system fallbacks if Google Fonts cannot load.
