# Local e-FIR and complaints

Apply migration 0013 and restart the disposable issuer described in the [passport guide](visit-passports.md). Use synthetic information only. This registry cannot file a police report or acknowledge official acceptance.

A traveller submits a category, priority, location, contact, narrative and optional evidence notes or reference. Private file storage belongs to Phase 24. Owners see their submissions. Admins review and assign active officers other than the complainant. Only the current assigned officer may accept or reject an assigned case. A rejection requires a reason. Accepted cases may be escalated by the reporter or officer. Only the officer can close an accepted or escalated case with a reason. Rejected and closed records reject subsequent edits. Account erasure removes owned cases.

The database saves the submission first. The issuer receives only a SHA-256 fingerprint of a versioned JSON array containing the random case ID, owner ID and submitted fields. It records that fingerprint as transaction data on local Anvil, chain 31337. Verification checks transaction data, sender, recipient and mined status against the running issuer. It covers neither subsequent case history nor the truth of an allegation. No complaint narrative or contact information goes on chain.

If the issuer is unavailable, the owner can retry a pending receipt. Restarting Anvil loses existing chain state. A missing or mismatched receipt produces no verification claim. The separate Anchor e-FIR program remains independent of this EVM path.

The [browser suite](../../scripts/dashboard-test.mjs) uses disposable PostgreSQL, Chrome and Anvil. It checks unauthorized comments and early acceptance, officer assignment, comments, escalation, mandatory closure reason, terminal state enforcement, successful verification and a deliberate change to a synthetic filing.
