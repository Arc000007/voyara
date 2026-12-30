# Local incident desk

Apply migrations through 0019. Open Help with separate synthetic accounts. This is a local exercise only. No agency, emergency hotline or external notification provider receives the report.

- Travellers can open one unresolved report at a time. Select Panic, Zone or Anomaly manually. Trusted contact links open the device dialler. They do not place calls automatically.
- Optional GPS captures one point. Remove it before submission or while the report is open. Resolution clears the point. A person who already viewed it cannot be made to forget it. Avoid entering private details in the note.
- A database insert means queued. An offline browser blocks submission. Recheck the queue after connection failures before retrying.
- Admins can assign or reassign an active operator other than the reporter. The assigned operator’s browser records delivery on rendering the report. This is separate from human acknowledgement. Reassignment clears both receipts. Only the assigned active operator can acknowledge and then resolve. Owners can escalate open reports. Status refreshes every ten seconds while visible and online.
- Admin CSV exports counts only. Completed account erasure deletes owned incidents. Notes otherwise remain in the local database. Define retention before deployment.

The [synthetic browser suite](../../scripts/dashboard-test.mjs) checks assignment, role denial, acknowledgement order, escalation, location removal and resolution. Zone reports require manual confirmation. Private photo access expires after 30 days. Automatic zone and anomaly integration, external delivery receipts, incident chain recording and full retention tests remain open in #27. Do not rely on this desk for emergency response.
