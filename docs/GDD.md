# Game Design Document

Items marked **[proposal]** are not in the approved brief and need the owner's agreement.

## Pillars
1. **Your past is your partner.** The best solutions come from planning around yourself.
2. **Predictable time.** The same actions always give the same result, so failure is never the game's fault.
3. **Readable at a glance.** Cyan is temporal energy, orange is danger or blocked, white is the goal.
4. **Short sessions, high mastery.** Levels take 1 to 4 minutes; stars and Perfect Runs reward replanning.

## Core loop
Read the room → rehearse a route → record it → act alongside the echo → reach the exit → improve the time or echo count.

## Story
The Zero Event shattered the world into unstable temporal zones. **ZERO** wakes in one of them able to replay their own past.

| World | Beat |
| --- | --- |
| 1 The Fallen City | ZERO wakes. **ORION**, a guiding AI, asks for help reaching the source of the Event |
| 2 Reactor | Terminals show the Event was an experiment run by **THE ARCHITECT** |
| 3 Time Fracture | ZERO finds echoes they do not remember recording |
| 4 The Void | ORION has been hiding how many times ZERO has done this before |
| 5 Zero Point | ZERO meets the Architect and chooses what the last second is spent on |

Delivery: terminals, found messages, and dialogue of at most three short lines, always skippable. One brief cinematic opens the game and one closes each world.

## Abilities
| Ability | Target values | Introduced |
| --- | --- | --- |
| Echo | 6 s recording, 2 active, 3 s hold at the end | See open question 1 |
| Freeze | 2 s, then cooldown; some hazards immune | World 2 |
| Rewind | 3 s | World 3 |
| Dash | ~2.5 tiles, cooldown, blocked by solids | World 1 |

Exact rules: [GAMEPLAY_SYSTEMS](GAMEPLAY_SYSTEMS.md).

## Worlds
Five worlds of ten levels. Within each: 1-2 introduce, 3-4 practise, 5-6 combine, 7-8 advanced, 9 examination, 10 finale.

| World | Focus | Finale |
| --- | --- | --- |
| Fallen City | Movement, doors, switches | Cross a collapsing plaza |
| Reactor | Lasers, moving hazards, platforms, timing | Shut down the core in sequence |
| Time Fracture | Echo, Rewind, temporal interactions | Two echoes and ZERO act as a team of three |
| The Void | All mechanics combined, planning | A level solved out of order |
| Zero Point | Mastery, more than two echoes | The Architect replays the player's own route against them |

## Scoring
Results are computed only from the input log, so they can be checked by a server.
- 1 star: finish. 2 stars: finish within the target time. 3 stars: finish within the expert time **and** meet the level's skill objective (for example "one echo only").
- Perfect Run: 3 stars with no Rewind and no death.
- Every condition is shown before and after the level.

## Progression
XP and player level, Time Shards (cosmetics only), achievements, daily rewards, weekly challenges, world completion rewards. Each reward has a unique grant ID, so replaying, rewinding or re-syncing cannot pay twice.

## Difficulty
- **Adaptive**: from recent times, deaths and hints, it may offer hints, tutorial help or a longer 2-star target. The game says when it does. It never changes rules, hazards or geometry.
- **Classic**: fixed values.
- Ranked, daily and live modes always use fixed values.

## Monetization
Rewarded ads (optional), cosmetics, optional premium, future content packs. Nothing sold affects play. No payment or ad provider is connected without the owner's approval.

## Open questions for the owner
1. **When does Echo first appear?** The brief makes Echo the identity of the game but lists it as World 3's focus. Taken literally, players would not meet it for 20 levels, and many would leave first. **[proposal]** Introduce one echo at World 1 level 4, and keep World 3 as the deep dive with two echoes and Rewind.
2. **Is there a jump?** The brief lists jump sounds and "jumping where supported", but not a jump ability. **[proposal]** No jump: Dash crosses gaps. It keeps isometric space readable and touch controls to one stick and a few buttons.
3. **Echo ending.** An echo holds its last position for 3 seconds, then ends. This one number shapes the difficulty of most puzzles, so play the prototype with it in mind.
