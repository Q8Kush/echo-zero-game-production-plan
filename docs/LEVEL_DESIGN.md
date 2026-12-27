# Level design

Levels are JSON in `src/levels`. `compileLevel` rejects bad data and lists every problem at once.

```json
{
  "id": "poc-01", "version": 1,
  "grid": ["#####", "#...#", "#####"],
  "start": { "x": 1, "y": 1 }, "exit": { "x": 3, "y": 1 },
  "plates": [{ "id": "A", "x": 2, "y": 1 }],
  "doors": [{ "id": "D1", "x": 3, "y": 1, "requires": ["A"], "mode": "latch" }],
  "echo": { "max": 2, "recordTicks": 360, "holdTicks": 180 }
}
```
`#` wall, `.` floor, space void. `mode` is `latch` or `hold`. `holdTicks: -1` holds until replaced.

Optional: `hazards` (`path` corners, `speed` in units per tick, `offset` in ticks) and `hints` (an area, a text `key`, and the door that ends it). A hint shows `<key>Echo` instead while an echo is active. Hint text lives in `src/ui/i18n.ts`.

Phase 2 adds checkpoints, terminals, star targets, skill objective and expected time.

## A level is done when
1. A recorded solution passes in the automated tests, using only legal inputs.
2. The intended mechanic is needed: the solution fails with it switched off.
3. Times are set from human play, not from the bot.
4. ZERO, plates, hazards and exit are visible on a phone in landscape and portrait.
5. Someone who did not design it has finished it.

## First Echo (World 1, level 4)
| Room | Teaches | How |
| --- | --- | --- |
| 1 | Plates power doors | One plate, one door, a cable joining them |
| 2 | Echo | Two plates must be down at once. Safe, no hurry |
| 3 | An echo can go where you cannot | The plate lies in a drone's path and the door closes when it lifts |

Tests prove that neither echo room can be passed without an echo, and that waiting on the last plate is fatal. The scripted solution takes 11.4 s; target times wait for human play.

## Workflow
Edit JSON with `npm run dev` running; the page reloads. The game already logs inputs, so a developer's own winning run becomes the stored solution. A visual editor is planned for Phase 3, before the bulk of level work.
