# Testing

| Suite | Command | Covers | Last result |
| --- | --- | --- | --- |
| Rules | `npm test` | Movement, collision, corner assist, echo timing and limits, plates, doors, level solutions, determinism, replay verification | 37 of 37 pass |
| Browser | `npm run test:e2e` | Full play-through by keyboard and by touch, HUD buttons, language switch, phone layout, no console errors | 5 of 5 pass |
| Cross-engine | `scripts/godot-poc.sh` | Godot against TypeScript state hashes | 8 of 8 cases, 30,887 ticks |

## Critical echo tests (brief, 17.2)
| Requirement | State |
| --- | --- |
| 1 Movement replayed accurately | TESTED, every tick |
| 2 Timing consistent | TESTED |
| 3 Switches work | TESTED |
| 4 Moving hazards | NOT STARTED, no hazards yet |
| 5 No invalid activation | IN PROGRESS: only plates exist to activate |
| 6 Multiple echoes within limits | TESTED |
| 7 Rewind does not duplicate rewards | NOT STARTED |
| 8 Death and restart clear echoes | Restart IMPLEMENTED; death NOT STARTED |

## Lessons
- The first fuzz levels were too open: changing a movement rule changed no result. Fuzzing now uses a cluttered arena, and the test fails if any echo or door event never occurs.
- The play-through tests failed at random on a busy machine because the driver steered in real time and overshot. They now step the page's clock, and pass with two suites running at once.

## Devices
| Tested | Not tested |
| --- | --- |
| Chromium on Linux, desktop size | Any physical phone or tablet |
| Chromium emulating Pixel 7, both orientations, touch events | Safari on iOS and macOS |
| | Firefox, Edge, Windows, a physical gamepad |
