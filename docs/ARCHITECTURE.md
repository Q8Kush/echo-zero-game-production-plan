# Architecture

```
devices → input mask → Session → core step(level, state, input) → state + events
                          │                                          │
                     input log                              Phaser view · HUD · audio
                          │
              replay verification (same core, in Node)
```

**The core is the game.** `src/core` is pure integer TypeScript: 60 ticks per second, one input bitmask per tick, plain-data state. It is type-checked without browser types and a test rejects clocks, randomness and engine imports. Everything else either feeds it input or displays its output.

| Layer | Now | Added later |
| --- | --- | --- |
| `core` | movement, echo, plates, doors, hazards, death, replay, hashing | Freeze, Rewind, Dash, scoring |
| `levels` | JSON, validated on load | 50 levels, star targets |
| `app` | fixed-step clock, session | screens, progression, saves |
| `game` | Phaser view | effects, lighting, final art |
| `ui` | HTML HUD, i18n | all 18 screens |
| `input` | keyboard, touch, gamepad | remapping screen |
| `audio`, `persistence`, `online`, `monetization` | not started | behind interfaces, so the game runs with none of them connected |
| `server` | not started | Node + WebSocket + PostgreSQL, importing `src/core` unchanged |

## Rules
1. Dependencies point inward. `core` imports nothing outside itself.
2. The view never writes simulation state.
3. Anything that affects a result goes through the input mask. If it is not in the input log, it did not happen.
4. State stays plain data, so `structuredClone` is a full snapshot. Rewind, reconnection and debugging all depend on this.
5. A gameplay change to a level bumps its `version`. A change to what `step` does bumps `RULES_VERSION`. Replays carry both and are refused on a mismatch.

## Timing
`FixedStep` turns frame time into whole ticks and gives the view a fraction for interpolation. After a long stall, at most 6 ticks run: the game slows instead of skipping.
