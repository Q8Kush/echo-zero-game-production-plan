# Multiplayer

**Nothing here is playable yet.** The replay format and verifier exist and are tested; there is no server.

## Asynchronous (Phase 5)
The client sends `{ rulesVersion, levelId, levelVersion, inputs }` and no score. The server runs the same core, computes the time itself, and stores the run. A ghost is that input log played back, so a ghost on the leaderboard is always a real run. `poc-01`'s solution is 355 ticks and stores in well under 1 KB.

## Live (Phase 6)
**Format [proposal]:** a race on separate copies of the same level, with the opponent shown as a ghost. Players never collide, so lag cannot change a result.

1. Create or join a room by code → the server picks level, version and start time.
2. Clients simulate locally for instant response and stream numbered input batches.
3. The server simulates both players. Its result is final.
4. State hashes every second expose any divergence. On mismatch the client takes the server's snapshot.
5. On disconnect, the server keeps the seat for 30 s. Reconnecting returns a snapshot and the missing inputs.

Messages: `hello, join, ready, start, inputs, peerInputs, hash, snapshot, result, error`. Each carries a protocol version and match ID.

## Order
Contracts → asynchronous → private rooms → matchmaking → competitive leaderboards.

## Free hosting limit
Live play needs a process that stays running. Free plans commonly sleep when idle, cap usage or change terms. The server will be one ordinary Node program that runs anywhere, including the owner's own machine. Specific free plans will be checked against their current terms in Phase 5. If none is reliable, that will be reported with costs, not worked around.
