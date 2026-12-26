# Upgrade roadmap

Approved by the owner on 2026-12-26: design direction "field kit" (`תיק שטח`), work through everything that can be done.
The full audit, mockups and reasoning live in the project's plan document. The version before the upgrade is commit `a6d76c4` (branch `v14`).

Rules: iPhone Safari first, same engine, same saved progress, playable after every commit, camera mode always stays.

| Stage | Goal | Status |
|---|---|---|
| 1. Foundations | Real pause when alone, progress backup code, 44 pt buttons, frame-rate meter, lighter beach | built, waits for a real iPhone |
| 2. Design and screens | One design system on every screen, battle in one tap, readable HUD, settings, clear end screen | built, waits for a real iPhone |
| 3. Onboarding and feel | One-minute training, separate volumes, calmer motion option, screen transitions | built, waits for a real iPhone |
| 4. World and depth | Map lighting and materials, weapon balance, adaptive difficulty, weekly goals | not started, except the flag's light |
| 5. App Store | Native shell, haptics, report and block, privacy policy, store page | not started; an Android test wrapper exists in `android/` |

## Version 15 (2026-12-26)

Measured in Chromium on a computer, best quality, seven computer players: the heaviest view on the beach went from 331 draw calls and 452k triangles to 258 and 371k.
Not measured: frame rate, heat, touch and sound on a real iPhone. The end screen shows the frame rate of each battle for this.
