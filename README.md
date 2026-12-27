# Snugdle

A tiny house to decorate, every day. Drag in up to 12 items, light it up, and see how cozy you made it.

Play: https://snugdle.github.io/

Plain HTML, CSS and JavaScript with no build step. `index.html` is the game and `themes.js` holds the daily themes.

`best.js` holds a 100-point house for every day. After changing items, themes, twists or scoring, run `node tools/solve.js` until nothing is missing, then `node tools/solve.js --check`.
