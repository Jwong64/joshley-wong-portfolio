# Joshley Wong, portfolio

A flooded building you scroll through. Built with three.js and Vite; no external assets or services at runtime.

    npm install
    npm run dev       # local site
    npm run build     # static site in dist/, host it anywhere

## Changing things

| To change | Edit | Then |
| --- | --- | --- |
| Any text, job, project, skill or link | `src/content.js` | nothing, it also updates the plain version |
| What each text is made of (foam letters, split-flap board, projector, waterfall, neon, bubbles...) | `src/media.js` | nothing |
| The lobby lettering, and the text on the projector and waterfall | `src/signs.js` | nothing |
| Camera path, framing, exposure | `src/tour.js` | nothing |
| Robot, hand, clock, duck, boards | `src/props.js` | nothing |
| Room shapes, tile colours, lights | `src/world.js` | `npm run bake` (about 40 seconds) |

`npm run bake` path-traces the light into `public/light.bin` and `src/probes.json`. If the geometry and the
light file disagree, the site says so in the console and falls back to the plain version.

`src/font.json` holds the letter outlines for solid letters. `tools/font.py` rebuilds it (the command is at the top of that file),
which is only needed to change the typeface or add characters outside basic Latin.

The résumé PDFs are in `public/resume`. They include a phone number, which the site itself does not show.
