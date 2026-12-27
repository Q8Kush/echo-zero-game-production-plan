# Known issues

| Issue | Impact | Plan |
| --- | --- | --- |
| Not tested on any physical device or in Safari | Performance and touch feel are unknown there | Owner's phone now; formal pass every phase |
| 60 FPS unproven | The test machine has no graphics card | Measure on devices before Phase 3 art |
| No sound | | Phase 3 |
| Moving left on the diagonal grid feels different from moving along it | Isometric projection makes screen speed vary by direction | Judge in play, tune in Phase 1 |
| Win dialog does not move keyboard focus to its buttons | Accessibility | Phase 3 screens |
| Rules version is not stored with replays | A future rule change would invalidate old replays silently | Before Phase 5 stores any |

## Risks
| Risk | Response |
| --- | --- |
| 50 handcrafted, fun, verified levels is the largest cost in the project | Editor first; test each batch with players |
| "Premium" art needs an artist or a deliberate style that code can achieve | Settle the look on one level before producing more |
| Free hosting may not carry live multiplayer | See MULTIPLAYER.md |
| Phaser 4 is a recent major version | Version pinned; it only touches the display layer |
