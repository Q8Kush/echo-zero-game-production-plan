# Gameplay systems

Units: 1 tile = 1024. 1 second = 60 ticks.

## Tick order (part of the rules)
commands → player → recording → echoes → plates → doors → fractures → hazards → exit

## Implemented
- **Movement**: eight screen directions, 4.45 tiles/s. A 0.6-tile square body, moved one axis at a time and clamped flush, so it slides along walls. Corner assist slides it into an opening its centre already faces.
- **Echo**: press to record, press again (or reach 6 s) to release. The echo starts from where recording began, repeats every tick, then holds its last position for 3 s and blinks in the final second. Releasing a third replaces the oldest. Cancel drops the recording, or else the newest echo.
- **Plate**: pressed while the centre of ZERO or an echo is on it.
- **Hazard (drone)**: patrols a right-angled path at constant speed. Its position is calculated from a hazard clock, never accumulated. Its lethal square is slightly smaller than it looks, so near misses favour the player.
- **Death**: echoes and the recording clear, hold doors close, latched doors stay open, and ZERO returns to the start after 0.67 s. Time and hazards keep running, so dying never helps a time.
- **Door**: opens when all its plates are pressed at once. `latch` stays open; `hold` closes on release. It never closes on ZERO.

## How echoes meet a changing world
| Situation | Rule | State |
| --- | --- | --- |
| Switches | Echoes press plates like ZERO | Tested |
| Closed door on the path | Echo fractures | Tested |
| Collision with ZERO or other echoes | None | Implemented |
| Exit | Only ZERO can finish a level | Implemented |
| Collectibles, checkpoints | Echoes never trigger them | Designed |
| Moving platforms | Echo keeps its recorded world position; it does not ride | Designed |
| Hazards | Echoes are immune | Tested |
| Echo-breaking hazards | A marked hazard fractures echoes | Designed |
| ZERO dies | Recording and echoes clear; return to the start | Tested |
| Freeze | Stops hazards only. Echoes keep moving, which makes the two combine | Designed |

## Designed, not built (Phase 2)
**Freeze.** Stops the hazard clock for 120 ticks. Nothing is paused mid-physics, so there is nothing to desynchronise.

**Rewind.** Keeps the last 180 snapshots.
| Restored | Not restored |
| --- | --- |
| ZERO, echoes, active recording, plates, doors, hazard clock | Level timer, deaths, ability-use counters, Rewind cooldown, collected rewards |

The timer keeps running, so Rewind can never improve a time. Collected items stay collected, so they cannot be taken twice.

**Dash.** Several short collision-checked moves per tick, each under half a body, so it cannot pass through walls.
