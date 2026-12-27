# ECHO ZERO: THE LAST SECOND

Isometric puzzle, arcade and strategy game for mobile and desktop browsers. *Your past actions become tools for solving your present problems.*

**Status: Phase 1 (core prototype).** One designed level, First Echo, with prototype art and no sound. This is not yet the game. See [PROJECT_STATUS](docs/PROJECT_STATUS.md).

```
npm install
npm run dev        # play at the printed address; phones on the same network can open it too
npm test           # rules, echo, determinism, replay verification
npm run build
npm run test:e2e   # real keyboard/touch play-through in Chromium (needs a build and Playwright)
```

Controls: WASD/arrows or left thumb to move, E/Space to record and release an echo, Q to cancel, R to restart the level. Gamepads are mapped but untested on hardware.

| Path | Contents |
| --- | --- |
| `src/core` | Deterministic game rules. No engine, browser or clock access |
| `src/levels` | Level data |
| `src/app` | Fixed-step clock, session, input log |
| `src/game` | Phaser rendering |
| `src/input`, `src/ui` | Devices to input mask; HTML HUD, English and Arabic |
| `poc/godot` | The Godot 4.8 version used for the engine decision. Reference only, frozen at the Phase 0 rules |

Docs: [GDD](docs/GDD.md) · [Engine decision](docs/ENGINE_DECISION.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/TECHNICAL_DECISIONS.md) · [Gameplay systems](docs/GAMEPLAY_SYSTEMS.md) · [Level design](docs/LEVEL_DESIGN.md) · [Multiplayer](docs/MULTIPLAYER.md) · [Security](docs/SECURITY.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md) · [Assets](docs/ASSETS.md) · [Known issues](docs/KNOWN_ISSUES.md) · [Changelog](docs/CHANGELOG.md)

Git: `main` always passes the tests. Work happens on short-lived `phase-N/<topic>` branches.
