# זאפ! לייזר טאג לשניים

Two-player AR laser tag for iPhone Safari. Static files, no build step: serve the folder over HTTPS.

- `game.js` – match rules. Each phone judges its own lives; scores derive from the other side's counts.
- `net.js` – encrypted messages over two public MQTT relays (test-grade, no uptime promise).
- `vision.js` – camera and on-device person detection. Any person on the crosshair counts as the opponent.
- `main.js` – screens and flow; `fx.js` – drawing over the camera; `sound.js` – sounds.

The Content-Security-Policy in `index.html` limits connections to this site and the two relays, so camera frames cannot be uploaded. It also blocks the vision library's usage logging, which shows as a harmless console error.
