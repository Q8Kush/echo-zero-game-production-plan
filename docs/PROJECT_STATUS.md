# Project status

**Phase 1: built and tested. Gate open until a new player has finished the level unaided.** Spending to date: none.

## Checklist
| Requirement | Status | Where | Tests | Limits |
| --- | --- | --- | --- | --- |
| Engine evaluation | TESTED | `docs/ENGINE_DECISION.md`, `poc/` | Measured | Chromium only |
| Isometric 8-way movement | TESTED | `src/core/sim.ts` | Unit, browser | |
| Collision | TESTED | `src/core/sim.ts` | Unit, 200k fuzzed ticks | |
| Camera and depth order | IMPLEMENTED | `src/game` | Checked by eye | |
| Switches and doors | TESTED | `src/core/sim.ts` | Unit, browser | |
| Echo record and replay | TESTED | `src/core/sim.ts` | Unit, browser, cross-engine | |
| Level format and validation | TESTED | `src/core/level.ts` | Unit | |
| Hazards (drone) | TESTED | `src/core/level.ts`, `sim.ts` | Unit, browser | One type |
| Death and restart | TESTED | `src/core/sim.ts` | Unit, browser | No checkpoints |
| Hints and exit marker | TESTED | `src/app/session.ts`, `src/game`, `src/ui` | Browser (hints); marker checked by eye | |
| Replay verification | TESTED | `src/core/replay.ts` | Unit | No server yet |
| Keyboard and touch | TESTED | `src/input`, `src/ui` | Browser | Emulated touch |
| Gamepad | IMPLEMENTED | `src/input` | None | No hardware |
| English, Arabic, RTL | IN PROGRESS | `src/ui` | Browser | HUD only; Arabic needs a native review |
| Freeze, Rewind, Dash | NOT STARTED | Design in GAMEPLAY_SYSTEMS | | |
| Checkpoints, scoring | NOT STARTED | | | |
| 18 screens, audio, effects | NOT STARTED | | | |
| 5 worlds, 50 levels, story | IN PROGRESS | `src/levels`, outline in GDD | Stored solution | 1 of 50 |
| Progression, saves, difficulty | NOT STARTED | | | |
| Accounts, cloud saves, leaderboards | NOT STARTED | Design in MULTIPLAYER | | |
| Live multiplayer | NOT STARTED | Design in MULTIPLAYER | | Hosting |
| Monetization | NOT STARTED | | | Needs approval to connect providers |
| PWA | NOT STARTED | | | |

## Roadmap
| Phase | Work | Gate to pass |
| --- | --- | --- |
| 1 Core prototype | One designed level with real layout and feel, first hazard, death and restart | A new player finishes it without help and wants another |
| 2 Systems | Freeze, Rewind, Dash, checkpoints, scoring, remapping | Every row of the echo interaction table is tested |
| 3 Alpha | Final art style on one level, menus, audio, saves, PWA, level editor, five levels | Runs at 60 FPS on a real mid-range phone |
| 4 Campaign | 50 levels, story, progression, adaptive and Classic | Every level has a passing stored solution |
| 5 Online | Accounts, cloud saves, leaderboards, ghosts, daily | Forged runs rejected by the live server |
| 6 Live | Rooms, matchmaking, reconnection | Two real devices finish a match through a disconnect |
| 7 Monetization | Store, ad and premium interfaces | Campaign completable with everything off |
| 8 Polish | Devices, accessibility, localization, security | Release checklist in the brief |
