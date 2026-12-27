# Security

The game is not and will not be claimed to be cheat-proof.

| Threat | Defence | State |
| --- | --- | --- |
| Invented score | Server re-simulates inputs and ignores claimed results | Verifier built and tested; no server yet |
| Edited or truncated run, wrong level or rules version, oversized input | Rejected by `verifyReplay` | Tested |
| Bots and superhuman play | Legal inputs cannot be told apart for certain. Flag outliers for review; never auto-ban | Planned |
| Copying another player's ghost | Reject identical input logs from different accounts | Planned |
| Reward granted twice | Unique grant ID enforced by the database | Planned |
| Edited local save | Local progress is only trusted locally. On linking, stars are accepted with their input logs | Planned |
| Account theft | Established auth library, secure cookies, rate limits | Planned |
| Leaked secrets | None exist in the project. `.env` is ignored by Git | In place |

Suspicious results are kept but hidden from rankings until reviewed, with the reason recorded.
