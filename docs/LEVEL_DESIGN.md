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

Phase 2 adds hazards, checkpoints, terminals, star targets, skill objective and expected time.

## A level is done when
1. A recorded solution passes in the automated tests, using only legal inputs.
2. The intended mechanic is needed: the solution fails with it switched off.
3. Times are set from human play, not from the bot.
4. ZERO, plates, hazards and exit are visible on a phone in landscape and portrait.
5. Someone who did not design it has finished it.

## Workflow
Edit JSON with `npm run dev` running; the page reloads. The game already logs inputs, so a developer's own winning run becomes the stored solution. A visual editor is planned for Phase 3, before the bulk of level work.
