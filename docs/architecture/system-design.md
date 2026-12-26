# Target architecture

The current application has a Next.js server, Keycloak, PostgreSQL and pgvector. The following design includes future modules. Refer to the [register](../audit/feature-parity.md) for implementation status.

```mermaid
flowchart TD
  UI[Web and mobile interface] --> API[Server authorization and validation]
  API --> KC[Keycloak]
  API --> ID[Identity and access]
  API --> SOS[Safety and incidents]
  API --> B[Inventory and reservations]
  API --> AI[Travel assistant]
  AI --> R[Public guide index]
  ID --> DB[(Private PostgreSQL)]
  SOS --> DB
  SOS --> GEO[PostGIS and geographic events]
  SOS --> OPS[Authenticated operator queue]
  B --> DB
  DB --> Q[Outbox and reconciliation]
  Q --> S[Local Solana adapter]
  Q --> E[Local EVM adapter]
```

## Identity and authority

Authenticate via Keycloak and check role, ownership, assignment and resource state on every server action. Travellers manage their own records. Verifiers read a minimal, time-bound result. Issuers grant or revoke zone passes. Vendors manage assigned inventory. Operators acknowledge assigned incidents. Officers manage case transitions. Auditors read redacted events. Platform administration does not confer routine access to private case material. Wallet ownership is a separate binding, never a substitute for application permissions.

## Safety and location

Collect location only for an explicit purpose. Stop tracking on withdrawal. Allow manual location when GPS fails. Use spatial indexes and versioned boundaries. Test overlapping zones, boundary noise, stale fixes, daylight changes and permission loss. Show source, timestamp and uncertainty for advisories. Suppress unsupported safety claims.

A traveller submits an incident to a durable queue. Distinguish unsent, queued, delivered, acknowledged, assigned and resolved states. Only a verified operator action can acknowledge it. Permit retries with the same incident reference. Provide a clear offline failure message and access to appropriate local emergency channels. Keep emergency delivery independent of model, wallet, chain availability and optional uploads. Production dispatch requires an authorized agency integration.

## Data boundaries

| Data | Allowed destination | Retention control |
|---|---|---|
| Identity details and contacts | Restricted application records | Expiry review and deletion policy |
| GPS fixes and incident photos | Assigned operational scope | Purpose-limited retention and audited access |
| Complaints and evidence | Protected case store | Case-specific retention and authorized review |
| Public guides and verified advisories | Source-attributed retrieval index | Refresh, unpublish and invalidate cached copies |
| Public vendor material | Approved public metadata storage | Validate rights before publication |
| Chain evidence | Minimal opaque references | Review permanence and linkability before any write |

Never include personal data in QR links, public metadata, chain payloads, logs, model traces or CI artifacts. Keep voice, photo and hosted-model consent separate. Treat retrieved content as untrusted. Only a reviewed application action can commit changes. The assistant cannot grant identity, acknowledge an incident, file a complaint or release a payment.
