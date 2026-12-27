# Engine decision

**Decision: Phaser 4.3.0.** Godot 4.8 is the capable runner-up. **Approved by the owner.**

The deciding factors are the first ten seconds on a phone, and being able to run the same game rules in the browser and on the server.

## What was built
The same playable chamber in both engines, from the same level files, with the same rules: isometric movement, camera, collision, pressure plates, a door, echo recording and replay, keyboard and touch input. Both were exported for the web and measured by the same script.

## Measurements
844×390 viewport. Raw data: `poc/results/engine-comparison.json`. Taken on the Phase 0 build; the Godot version is frozen at those rules.

| | Phaser 4.3 | Godot 4.8 |
| --- | --- | --- |
| Download, gzip | **0.41 MB** | 9.5 MB |
| Ready to play, no throttling | **0.2 s** | 2.5 s |
| Ready to play, 10 Mbps and 4x slower CPU | **1.2 s** | 13.9 s |
| Browser renderer memory | **149 MB** | 267 MB |
| FPS, 1 moving sprite | 60 | 59 |
| FPS, 1,000 moving sprites | 33 | **36** |
| FPS, 4,000 moving sprites | 14 | 15 |
| Matches reference simulation (30,887 ticks) | Yes | Yes |

**Limits of this data.** The test machine has no graphics card, so FPS values compare the engines with each other; they do not predict any device. The FPS gap is small and one run each. Godot's numbers include a small per-frame reporting cost. Its official template was used; a custom build with unused features removed would be smaller, and Brotli would shrink both. Only Chromium was available: **Safari, Firefox and physical phones have not been tested.**

## Weighted scores
1 to 5. Weights reflect a browser-first game with verified competition. Scores without a measurement above are judgement.

| Criterion | Weight | Phaser | Godot | Basis |
| --- | --- | --- | --- | --- |
| Mobile web size and startup | 15 | 5 | 2 | Measured |
| Sharing rules with the server | 15 | 5 | 3 | Phaser: same TypeScript in Node. Godot: a headless Godot server, or a second implementation |
| Browser rendering speed | 10 | 4 | 4 | Measured, near equal |
| Deterministic replay | 10 | 5 | 5 | Proven in both |
| Isometric rendering and lighting | 10 | 4 | 5 | Godot has more built in, including full 3D |
| Memory on phones | 8 | 4 | 2 | Measured |
| Animation and editor tools | 8 | 3 | 5 | Godot has a full editor |
| Interface and Arabic RTL | 8 | 5 | 4 | Phaser uses the browser's own text and layout; Godot supports RTL but must ship an Arabic font |
| PWA and deployment | 6 | 5 | 3 | Small static files against a 32 MB WebAssembly file |
| Audio on the web | 4 | 4 | 3 | Godot's default web mode has no audio effects or procedural audio |
| Native app packaging | 3 | 3 | 5 | Phaser needs a wrapper such as Capacitor |
| Long-term maintainability | 3 | 4 | 4 | Both MIT and active |
| **Total out of 5** | **100** | **4.43** | **3.60** | |

If startup, memory and deployment are ignored completely, Phaser still leads, 4.31 to 4.17. That gap is within judgement error, so the decision really rests on this being a browser game.

Godot documents that Safari has several WebGL 2 issues, and that native exports always outperform its web export ([source](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)).

## When this would be wrong
Choose Godot if app stores become the main platform, or if the art direction needs real 3D scenes. The rules, levels and tests do not depend on Phaser, so only the display layer would be rewritten. The Godot port of the rules already exists and is proven equivalent.

## What we give up
- No visual editor: we build a level editor in Phase 3.
- Lighting and animation need more hand work.
- No built-in high-DPI support: handled in `src/main.ts`.
