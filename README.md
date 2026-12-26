# ZAP לייזר טאג

Two games on one site: the live camera game (this folder), and the online arena (`arena/`).

Shared by both: `kit.css` (the design system: colours, type, buttons, motion), `fonts/`, `icons.svg`. Licences are in `CREDITS.md`, the plan is in `ROADMAP.md`.

## Camera game

AR laser tag for 2-8 players, solo, in two teams or in infection mode, for iPhone Safari. Static files, no build step: serve the folder over HTTPS.

- `game.js` – match rules. Each phone judges its own health; scores derive from everyone's records of who hit them. Weapons and levels are here too.
- `net.js` – encrypted messages over two public MQTT relays (test-grade, no uptime promise).
- `vision.js` – camera and on-device person detection.
- `look.js`, `players.js` – tell players apart by clothing colours scanned in the lobby. Similar clothes cannot be told apart; a two-player game without scans counts anyone.
- `main.js` – screens and flow; `fx.js` – drawing over the camera; `sound.js` – sounds, the original score and the announcer.

The Content-Security-Policy in `index.html` limits connections to this site and the two relays, so camera frames cannot be uploaded. It also blocks the vision library's usage logging, which shows as a harmless console error.

The room creator's phone runs the lobby and starts matches; if it leaves, another phone takes over. Characters, points and levels are kept only in each phone's browser storage. Images in `art/` are original renders. When a script or stylesheet changes, raise the `?v=` number everywhere it appears, so phones do not mix versions.

## Arena

Third-person online battles for up to 8 (people and computer players), plus an open valley for practice. Everything on screen is drawn from code with a bundled three.js; there are no model or texture files.

- `rules.js`, `physics.js`, `room.js` – health, prices, walls, paths, hosting and hits, all testable without a screen. The host's phone runs the computer players; if it leaves, another phone takes over.
- `peers.js` – direct phone-to-phone channels (WebRTC, public STUN), falling back to the encrypted relays of `net.js`.
- `beast.js`, `gear.js` – the creatures (fur drawn in layers), masks, hats, capes and weapons; `build.js`, `maps.js` – materials and maps.
- `battle.js`, `bots.js`, `controls.js`, `effects.js`, `stage.js`, `showroom.js`, `main.js` – the round, computer players, fingers, light effects, quality levels, dressing room and screens.

Things to pick up are scattered from a seed the host sends with each round, so they lie in the same places on every phone. `moves.js` holds the grenades and each creature's special power; the numbers are in `rules.js`.

`clock.js` is the battle's clock, which stops while someone playing alone is paused. `coach.js` runs the first training. `backup.js` packs the saved progress into a code and back.

Coins are earned only by playing. They, and the gear, live in the phone's browser storage. Thumbnails in `arena/art/` are pictures taken from the game.

Tests: `node --test tests/*.test.mjs` for the rules. On every push GitHub Actions also plays a short match in WebKit, Safari's engine, with a still picture in place of the camera.

## Android test app

`android/` wraps the site's files in a WebView under the site's own address, for tests only. Run the workflow by hand: it builds the APK, opens it on an emulator and leaves both on the branch `ci-android`. The key is made anew in each build, so a newer APK needs the older one removed first, along with its saved progress.
