# Phase 10 · Account access and deletion

## Boundaries

Keycloak supplies the traveller or administrator identity. A wallet cannot grant access. An administrator can set one optional duty on an active traveller in Travellers. Assigning, clearing or suspending revokes the target's app sessions. Reactivation does not restore a removed duty. Administrator accounts cannot hold a duty. A duty never confers platform administration.

| Duty | Scope | Available now |
|---|---|---|
| Verifier | Time-limited passport result | Verify tab, single-use codes |
| Issuer | Assigned zone passes | Assigned zone issue and revocation with holder consent |
| Vendor | Assigned property inventory | Assignment only, pending Phases 21–22 |
| Operator | Assigned safety incidents | Assignment only, pending Phase 19 |
| Officer | Assigned case transitions | Assignment only, pending Phase 20 |
| Auditor | Daily platform event counts, last 30 UTC days | Account view, read only |

The three assignment-only duties have no access to other travellers' records. Future handlers must check active duty, assignment, expiry and permitted transition on the server. Do not enable privileged workflows until their authentication requirements and negative tests are in place. The auditor view excludes actors, subjects, messages and event contents. Own-account activity is separate.

## Lifecycle

Session handles are independent of cookie digests and identity tokens. A traveller or administrator can revoke another app session they own. The current session uses Sign out. Keycloak sessions are separate. Profile time zones affect dashboard timestamps. Trip and stay dates remain calendar dates.

1. The traveller types DELETE in Account. Confirmed and checked-in bookings block the request. Resolve the booking first. The request removes the duty, ends app sessions and blocks new sign-ins.
2. Review the request under Travellers → Deletion requested. Independently confirm intent and retention obligations before typing ERASE. Do not proceed if uncertain. There is no automatic erasure timer or self-service reversal.
3. Finalization rechecks status and bookings under a row lock. It clears the profile and removes owned trips, contacts, tickets, conversations, bookings and prior events. A blocked record retains the internal ID, identity subject, role, timestamps and a placeholder email to prevent automatic re-registration. A final administrative event records the erasure. Keycloak, backups and any future public ledger records are separate. No personal data is written to a blockchain here.

## Deployment and evidence

Apply migration 0006_access before starting the new app. Back up first. For a code rollback, stop writes, clear assigned duties and revoke affected sessions before deploying the prior revision. Leave additive columns in place. A rollback cannot undo erasure. Keep deleted and pending accounts blocked.

Run [dashboard tests](../../scripts/dashboard-test.mjs) and [booking tests](../../scripts/booking-test.mjs) only against disposable local data with the app pointed at the same instance. Tests create synthetic identities directly and do not exercise Keycloak MFA. Check session isolation, all duty changes, admin denial, auditor visibility, suspension, unresolved stays, request confirmation and finalization. Verify that a failed transition leaves records unchanged.
