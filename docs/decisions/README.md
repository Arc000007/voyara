# Architecture decisions

| Decision | Rationale | Consequence |
|---|---|---|
| 001 Preserve behavior | The ten original screens omit capabilities found in alternate code. | Keep stable coverage IDs and require negative tests and linked evidence before release. |
| 002 Retain both chain families | Access programs and escrow use distinct ecosystems. | Isolate adapters, test both locally and review operational costs before deployment. |
| 003 Minimize public data | Public records cannot guarantee erasure. | Retain sensitive fields privately and issue minimal, revocable references. |
| 004 Use local test networks first | A demonstration must work without buying assets. | Require repeatable isolated tests. Public networks, provider accounts and payments need separate review. |
