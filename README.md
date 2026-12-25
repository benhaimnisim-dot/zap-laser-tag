# זאפ! לייזר טאג

AR laser tag for 2-8 players, solo, in two teams or in infection mode, for iPhone Safari. Static files, no build step: serve the folder over HTTPS.

- `game.js` – match rules. Each phone judges its own health; scores derive from everyone's records of who hit them. Weapons and levels are here too.
- `net.js` – encrypted messages over two public MQTT relays (test-grade, no uptime promise).
- `vision.js` – camera and on-device person detection.
- `look.js`, `players.js` – tell players apart by clothing colours scanned in the lobby. Similar clothes cannot be told apart; a two-player game without scans counts anyone.
- `main.js` – screens and flow; `fx.js` – drawing over the camera; `sound.js` – sounds, the original score and the announcer.

The Content-Security-Policy in `index.html` limits connections to this site and the two relays, so camera frames cannot be uploaded. It also blocks the vision library's usage logging, which shows as a harmless console error.

The room creator's phone runs the lobby and starts matches; if it leaves, another phone takes over. Characters, points and levels are kept only in each phone's browser storage. Images in `art/` are original renders. When a script or stylesheet changes, raise the `?v=` number everywhere it appears, so phones do not mix versions.

Tests: `node --test tests/*.test.mjs` for the rules. On every push GitHub Actions also plays a short match in WebKit, Safari's engine, with a still picture in place of the camera.
