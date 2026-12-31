# Snugdle

Make a tiny house feel like home. There's a new one every day. Drag in up to 12 items, light it up, and see how cozy you made it.

Play: https://snugdle.github.io/

Plain HTML, CSS and JavaScript with no build step. `index.html` is the game and `themes.js` holds the daily themes. `items.js` holds 40 of the everyday items with their combos; the rest are in `index.html`. Each day offers 24 items, picked by `poolOf()` from the theme, house shape and twist, so everyone gets the same ones. Themes with a `date`, such as New Year's Eve, replace the normal theme on that date and stay out of the rotation.

`best.js` holds a 100-point house for every day. It shows in the game once you finish a house. After changing items, themes, house shapes, twists or scoring, run `node tools/solve.js --all` once, then `node tools/solve.js` until nothing is missing and the oddness is low, then `node tools/solve.js --check`.

When any script changes, raise the `?v=` number on the script tags in `index.html` so players don't get a mix of old and new files.

`board.js` is the shared scores (shown as a curve of the day, never as a list) and account sync, on Firebase. Players join by signing in with Google and get a made-up name. `firestore.rules` holds its access rules: after changing them, paste them into Firestore's Rules tab.

**Play with friends:** up to four people decorate one giant house, live, for ten minutes. Nobody signs up: each player is a Firebase guest, deleted once they have no houses left. `rooms.js` is the connection (Firebase Realtime Database), and the screens, scoring and live updates are the last part of the script in `index.html`. `database.rules.json` holds the access rules: after changing them, paste them into the Realtime Database's Rules tab. On localhost it looks for a local Firebase emulator, unless the address has `?real`.

**Challenge a friend:** the whole house is packed into the link after `#beat=`, so nothing is stored online. The game works the score out again from the house. A link points at items by their place in the day's 24, so changing a day's items breaks its old links.

**Scrapbook:** pictures of finished houses and the combos found in them, all worked out from the saved houses. Themes that haven't come up yet are left out, so nothing is spoiled.

**Start screen weather:** `wild()` adds what each kind of weather leaves behind, such as rain splashes, or snow and leaves that pile up over a minute. It follows the theme's `weather`, so new themes get it for free. A new house shape needs a line in `ROOF`. The sky follows the player's clock (`daylit()`), the windows glow with today's score, and streaks add the decorations in `DECO`. The door does the same as Play. The resident, roof snow, leaves and puddles can be tapped too.

**Addresses:** each page has its own, such as `/archive`, `/play?day=3` or `/privacy`. The game is still one page, `index.html`. The small `index.html` in each folder only sends refreshes and shared links to it, and `route()` opens the right page. A new page needs a folder with a copy of that file, and a line in `pathOf()` or `POPS`, and in `route()`.

The "Try any theme" picker only shows on localhost.

The contact address is `FEEDBACK` near the top of the script in `index.html`. The game is for everyone, kids included, but accounts start at 13: signing up asks for an age, and Google's code must not load there until the answer allows it. Signing in doesn't ask, because it only opens accounts that already exist: `join()` turns away a Google account without one and deletes its sign-in record. Friends mode has no sign-in, so it only loads Firebase when someone makes or joins a house. `fonts/` holds Grandstander and Nunito, both under the SIL Open Font License.
