# Technical decisions

| # | Decision | Why | Rejected |
| --- | --- | --- | --- |
| 1 | Phaser 4.3 for rendering | [ENGINE_DECISION](ENGINE_DECISION.md) | Godot 4.8 |
| 2 | Own integer simulation, no physics engine | Exact repeatability on every device and on the server | Arcade/Matter physics: float state, tied to the engine |
| 3 | Echoes replay recorded **positions**; whole runs store **inputs** | See below | One method for both |
| 4 | HTML for HUD and menus | Native Arabic shaping, RTL layout, focus and screen readers | Canvas UI |
| 5 | Keys bound by physical position | WASD works on Arabic keyboards | Bound by character |
| 6 | Canvas sized in device pixels, capped at 2x | Phaser has no DPR option and looks soft on phones | Uncapped: 3x phones draw 2.25 times the pixels |
| 7 | Walls that would hide floor are drawn low | Prototype testing hid the exit and plates behind walls | Transparency: muddier to read |
| 8 | Corner assist | An automated player caught on a doorway edge; people would too | Smaller body: looser feel |

## Decision 3: replay approach
- **Inputs only.** Smallest, but an echo would re-collide with a changed world. One door in a different state would send it somewhere the player never went.
- **Positions only.** The echo is exactly what the player did. But positions sent by a client cannot prove a score.
- **Hybrid (chosen).** Echoes use positions, so they are always faithful. Stored runs use inputs, so a server can re-simulate and trust nothing the client claims.

The cost is that an echo's path can be blocked by a door that has since closed. Then it visibly fractures instead of passing through.
