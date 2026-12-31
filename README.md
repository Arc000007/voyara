# Voyara

**Plan a stay, present a digital visit pass and follow a safety report from first alert to resolution.**

![Next.js 16](https://img.shields.io/badge/Next.js-16-171717) ![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791) ![Identity](https://img.shields.io/badge/OIDC-Keycloak-385b79) ![Local ledgers](https://img.shields.io/badge/Local_ledgers-Anvil_%2B_LiteSVM-6544ba)

**[Try the browser demo](https://arc000007.github.io/voyara/)** · [Demo walkthrough](portfolio/README.md) · [Run the full app](#installation-and-setup) · [Release evidence](docs/audit/issue-49.md)

[![Voyara home page with digital passport, tourist safety and blockchain escrow previews](docs/screenshots/home.png)](docs/screenshots/home.png)

Voyara connects travel planning, room inventory and visitor safety in one application. Travellers manage their trips. Administrators manage access and assign cases. Designated staff verify passes, acknowledge incidents and review complaints.

| Experience | What to try | Where state lives |
| --- | --- | --- |
| **Public demo** | Book a sample stay, check its receipt, switch roles and resolve a simulated incident | Browser tab with sample data and a local SHA-256 receipt |
| **Full local app** | Register, publish rooms, reserve inventory and coordinate across separate accounts | Keycloak and PostgreSQL |
| **Optional blockchain lab** | Issue and revoke passes, check single-use proofs and inspect case receipts | Disposable Anvil and LiteSVM processes |

> [!IMPORTANT]
> Use fictional data. Voyara cannot summon emergency responders, file a police report, issue a government ID or collect real payments. Public demo role switching bypasses the need for accounts in that demo only.

## Contents

[Overview](#overview) · [Product tour](#product-tour) · [Features](#features) · [Architecture](#system-architecture) · [Stack](#technical-stack) · [Structure](#project-structure)

[Setup](#installation-and-setup) · [Configuration](#environment-variables) · [Workflows](#application-workflow) · [API](#api-documentation) · [Data model](#database-design)

[Security](#security) · [Testing](#testing) · [Deployment](#deployment) · [Performance](#performance-and-scalability) · [Roadmap](#roadmap) · [Contributing](#contribution-guidelines) · [License and contact](#license-and-contact)

## Overview

A booking establishes where someone plans to stay. It says little about who may verify a visit or whether anyone has acted on a request for help. Voyara models these as separate decisions with different permissions and evidence.

For example, a traveller can present a short-lived code without handing a verifier their account. During a safety exercise, the dashboard distinguishes a report appearing on an operator’s screen from that person explicitly acknowledging it. A team can rehearse both handoffs locally with separate browser profiles.

### Product tour

Captured from the full local app with fictional accounts. Select any screenshot to inspect it at full size.

| Traveller dashboard | Stay discovery |
| --- | --- |
| [![Kyoto trip, trusted contact and saved destinations](docs/screenshots/overview.png)](docs/screenshots/overview.png) | [![Dark theme stay search with dates, guest count and a Kyoto directory listing](docs/screenshots/discover.png)](docs/screenshots/discover.png) |

**One report, two perspectives.** A traveller requests help after missing a shuttle. The same queued report appears in the administrator’s workspace, ready for assignment to an operator. This exercise stays inside Voyara.

| Traveller · Request and escalation | Administrator · Review and assignment |
| --- | --- |
| [![Traveller help desk with a queued zone report and an escalation button](docs/screenshots/safety.png)](docs/screenshots/safety.png) | [![Admin desk showing the same shuttle report and operator selection](docs/screenshots/desk.png)](docs/screenshots/desk.png) |

<details>
<summary>Mobile views · Home and trip dashboard in dark mode</summary>

<p align="center">
  <a href="docs/screenshots/phone.png"><img src="docs/screenshots/phone.png" width="40%" alt="Mobile homepage with digital passport artwork"></a>
  <a href="docs/screenshots/trip.png"><img src="docs/screenshots/trip.png" width="40%" alt="Mobile dashboard showing a Kyoto trip and safety shortcuts"></a>
</p>

</details>

## Features

| Area | Implemented behaviour |
| --- | --- |
| [Discovery and stays](docs/architecture/inventory.md) | Browse destinations, filter by dates, party size and price, publish numbered rooms and manage reservations. Directory references and locally bookable inventory are distinct. |
| [Visit credentials](docs/architecture/visit-passports.md) | Link a wallet by signing a challenge, issue a trip pass, present a QR code and check or revoke eligibility. Separate duties cover verification and zone access. |
| [Safety desk](docs/architecture/help-desk.md) | Report panic, zone or anomaly incidents, escalate an open case, assign an operator and track delivery, acknowledgement and resolution. |
| [Local safety](docs/architecture/geofencing.md) | Define circular or polygonal boundaries, review nearby places and consult advisories. Boundary reports require confirmation. |
| [Complaints](docs/architecture/complaints.md) | Submit a simulated e-FIR, attach private evidence and follow officer review, comments and closure. A digest can anchor the original submission locally. |
| [Commerce lab](docs/architecture/market.md) | Explore ticket resale, simulated charges, vendor ratings, disputes and [local escrow](docs/architecture/escrow.md). |
| [Voyara Intelligence](docs/architecture/assistant-checks.md) | Retrieve destination information, refine stay filters across turns and review itinerary drafts. Optional hosted specialists contribute to a draft. The traveller confirms changes separately. |

**Photo assistance.** The [browser worker](public/classifier/worker.mjs) runs an ONNX disaster classifier locally. Its four labels are cyclone, earthquake, flood and wildfire. It has no ordinary-scene class, so even a harmless image can receive a disaster label. Treat the result as a suggestion. A traveller can request help without a prediction.

## System architecture

The full application uses a Next.js server with domain-specific route handlers and server actions. PostgreSQL holds operational state. The search database and local ledgers have separate lifecycles.

```mermaid
flowchart LR
  B[Traveller and staff browsers] --> UI[Next.js App Router]
  B <-->|Sign in| KC[Keycloak]
  UI --> A[Session and access checks]
  A <-->|OIDC| KC
  KC --> ID[(Identity database)]
  A --> R[Routes and server actions]
  R --> DB[(Voyara database)]
  R --> Q[Retrieval and planning]
  Q --> K[(Postgres with pgvector)]
  Q -. Optional .-> P[Gemini and Groq]
  R -. Unix socket .-> E[EVM issuer / Anvil]
  R -. Unix socket .-> S[Solana service / LiteSVM]
```

### Authentication flow

The [start handler](src/app/auth/start/route.ts) selects the portal. The [callback](src/app/auth/callback/route.ts) validates the flow and establishes a database-backed application session.

```mermaid
sequenceDiagram
  actor B as Browser
  participant V as Voyara
  participant K as Keycloak realm
  participant D as App database
  B->>V: GET /auth/start with portal selection
  V-->>B: Set flow cookie and redirect with PKCE challenge
  B->>K: Authenticate in selected realm
  K-->>B: Redirect with code and state
  B->>V: GET /auth/callback
  V->>K: Exchange code with PKCE verifier
  K-->>V: Token response
  V->>V: Validate state, nonce and portal access
  V->>D: Record session digest and expiry
  V-->>B: Set HttpOnly cookie and redirect
  B->>V: Request dashboard
  V->>D: Check active user, role and session lifetime
```

### How a planning request becomes a draft

```mermaid
flowchart TD
  A[Dashboard question] --> B[Session and conversation context]
  B --> C[Local full-text ranking]
  B -. Optional embedding .-> D[Vector similarity]
  C --> E[Ranked sources]
  D --> E
  B --> F[Current stay availability]
  E --> G[Local answer or hosted itinerary editor]
  F --> G
  G --> H[Traveller reviews draft]
  H -->|Explicit save| I[Planner checks owner and revision]
  I --> J[(Trip itinerary)]
```

The retrieval path can fuse lexical and cosine rankings using reciprocal rank fusion. Hosted generation is optional. The [planner](src/app/api/planner/route.ts) independently validates edits, so a generated answer cannot silently overwrite a trip.

## Technical stack

| Layer | Implementation and responsibility |
| --- | --- |
| Interface | Next.js 16 App Router, React 19, TypeScript, CSS, Lucide and Three.js for the interactive globe |
| Identity | Keycloak, OpenID Connect and `openid-client` for separate traveller and administrator realms |
| Storage | PostgreSQL 17, Prisma 7 schema and migrations, `pg` for runtime SQL and transactions |
| Search and inference | PostgreSQL full-text search, pgvector, AI SDK adapters for Google and Groq, ONNX Runtime Web for photos |
| Proofs | Solidity, ethers and Anvil for EVM workflows. Anchor programs, SPL tokens and LiteSVM for local Solana execution |
| Tooling | Docker Compose, Mailpit, ESLint, TypeScript, Node scripts, Chrome browser checks and opt-in GitHub Actions |

## Project structure

| Path | Responsibility |
| --- | --- |
| [src/app](src/app) | Pages, [dashboard](src/app/board.tsx), [identity checks](src/app/identity.ts), [API handlers](src/app/api) and [form actions](src/app/actions/route.ts) |
| [prisma](prisma) | Application schema and ordered SQL migrations |
| [compose.yaml](compose.yaml) and [infrastructure](infrastructure) | Development services, database initialization and retrieval schema |
| [chains](chains) | Separately installed blockchain workspace, local services, programs and tests |
| [public](public) | Travel images, map assets and browser classifier |
| [portfolio](portfolio) | Standalone interactive demo |
| [scripts](scripts) and [.github/workflows](.github/workflows) | Provisioning, verification, demo build and automation |
| [docs](docs) | [Engineering decisions](docs/decisions/README.md), [integration notes](docs/architecture/integration.md) and [coverage register](docs/audit/feature-parity.md) |

## Installation and setup

Use Git, Node.js **22.18+ within 22.x** or **24.11+ within 24.x**, npm and a running Docker engine with Compose v2. Use Node 22 for the chain workspace. Initial downloads require internet access. The default application needs no wallet, provider key or external SMTP account.

### 1. Install and provision

```sh
git clone https://github.com/Arc000007/voyara.git
cd voyara
npm ci
npm run setup
npm run services:up
node scripts/identity.mjs
npm run db:migrate
npm run check
npm start
```

`npm run check` includes readiness tests, Prisma validation and generation, linting, type checks and a production build. Open [Voyara](http://127.0.0.1:3000) and run `npm run smoke` in a second terminal. For development, stop the server and use `npm run dev`.

### 2. Exercise both portals

1. **Traveller** — Register at [/login](http://127.0.0.1:3000/login). Use a fictional address and a password of at least 12 characters. Open [Mailpit](http://127.0.0.1:8025) in the same browser profile to follow verification or reset links. Stay on `127.0.0.1` throughout. Mailpit captures messages locally.
2. **Administrator** — Run `node scripts/identity.mjs admin@voyara.test` once. Read the temporary password privately from the generated `.env.admin-*` file. Open [/admin/login](http://127.0.0.1:3000/admin/login) in a separate profile, change the password, enrol an authenticator and remove the temporary file. Admin self-registration and email resets are disabled.
3. **First booking** — In Hotels, create a local listing, add a room with a nightly INR rate and publish it. Search Stays from the traveller account using matching dates and capacity.

Stop the app before running `npm run services:down`. Keep `.env` with the retained database volumes. Replacing credentials in a file alone will leave existing database accounts unchanged.

<details>
<summary>3. Optional local blockchain services</summary>

Use an isolated development database. Review the [chain toolchain requirements](chains/README.md) first. Start the EVM issuer in a dedicated terminal from the repository root.

```sh
cd chains
npm ci --ignore-scripts
node issuer.mjs
```

For Solana, install the pinned build and validator tools described in the chain guide. From a second terminal at the repository root run the following after completing those prerequisites.

```sh
cd chains
npm run test:solana
node tests/dashboard-solana.mjs
node solana-service.mjs
```

Keep both processes running. Use one instance of each per checkout. Restarting the Solana service discards its in-memory receipts. Follow the [dashboard walkthrough](docs/phase-34.md) with a temporary holder or an empty test wallet. Never enter wallet recovery words or private keys.

</details>

## Environment variables

[Setup](scripts/setup.mjs) prepares local configuration. Use the generated values for the Compose stack. The examples below describe their shape and omit secrets. See [.env.example](.env.example) and [Intelligence setup](scripts/ai-setup.mjs).

| Variable | Purpose | Required | Safe example |
| --- | --- | --- | --- |
| `DB_ROOT_PASSWORD` | PostgreSQL bootstrap | Generated | `<generated>` |
| `APP_PASSWORD` | Application database role | Generated | `<generated>` |
| `IDENTITY_PASSWORD` | Keycloak database role | Generated | `<generated>` |
| `KC_PASSWORD` | Keycloak console bootstrap account | Generated | `<generated>` |
| `DATABASE_URL` | Prisma and app SQL connection | Required | `postgresql://voyara@127.0.0.1:5432/voyara` (password omitted) |
| `VECTOR_PASSWORD` | Separate knowledge database | Generated | `<generated>` |
| `NEXT_TELEMETRY_DISABLED` | Disable Next.js telemetry | Optional | `1` |
| `VOYARA_ORIGIN` | Canonical app origin | Default provided | `http://127.0.0.1:3000` |
| `VOYARA_IDENTITY_ORIGIN` | Canonical identity origin | Default provided | `http://127.0.0.1:8080` |
| `VOYARA_VECTOR_PORT` | Retrieval connection port | Default provided | `5434` |
| `GEMINI_API_KEY` | Hosted embeddings or generation | Optional | Leave unset |
| `GROQ_API_KEY` | Hosted generation | Optional | Leave unset |
| `VOYARA_FREE_TIERS_CONFIRMED` | Explicit hosted inference opt-in | Optional | `no` |
| `SOLANA_LOCAL_GENESIS` | Expected local validator genesis for wallet checks | Local validator only | `<local-genesis-hash>` |

Keep provider keys server-side in the ignored `.env.local`. Set the opt-in to `yes` only after reviewing provider data handling and billing limits. Local search works without either key. The application’s request limit cannot guarantee zero provider charges.

## Application workflow

### Reserve a room

The [reservation handler](src/app/reservations/route.ts) locks the room row during the transaction. This serializes conflicting decisions about that room. Stays use a half-open interval, so a new guest can arrive on another guest’s departure date. The local build uses India time and integer INR prices even for international destinations. A confirmation records a local booking. No supplier receives it.

### Present a visit pass

| Path | Issue | Verify and revoke |
| --- | --- | --- |
| **EVM** | Link a test address, add a trusted contact, create a trip and issue from Passport. | Present a 60-second, single-use code to a separate verifier. The handler checks duty, scope, holder and issuer state. Revoke from Passport. |
| **Solana** | Choose a trip covering today. Link Phantom or Solflare beforehand or use a temporary holder. LiteSVM mints a frozen, supply-one token. | Check the receipt and present a code to a verifier. Revocation invalidates access while retaining the token. Restarting the service clears the ledger. |

The optional [Devnet balance check](docs/phase-34.md) is read-only. The local token will not appear in a wallet balance or public explorer. [Program deployment](docs/devnet.md) is a separate exercise.

### Coordinate a safety report

```mermaid
sequenceDiagram
  actor T as Traveller
  participant V as Voyara
  participant D as PostgreSQL
  actor A as Administrator
  actor O as Assigned operator
  T->>V: Submit Help report
  V->>D: Save unresolved incident
  A->>V: Assign active operator
  V->>D: Record assignment
  O->>V: Display assigned report
  V->>D: Record delivery
  O->>V: Acknowledge
  V->>D: Record human acknowledgement
  O->>V: Resolve
  V->>D: Close incident and clear location
  T->>V: Refresh report status
  V-->>T: Return current state
```

A traveller may escalate an open report. Reassignment clears prior delivery and acknowledgement. For complaints, an administrator assigns an officer to review the submission. The database saves the complaint before the EVM anchoring attempt, allowing a pending receipt to be retried.

**Solana synchronization is explicit.** Choose **Sync Solana proof** after staff transitions. Assignment shares the initial program state and complaint rejection has no equivalent Anchor transition. A receipt alone cannot reconstruct the case history.

## API documentation

These routes serve the web application. Protected requests use the `voyara` session cookie. Send mutations from the configured app origin. The handlers distinguish application role, staff duty and record ownership.

| Method | Path | Purpose and access |
| --- | --- | --- |
| GET | `/api/health` | Public application database schema probe |
| GET | `/api/metadata`, `/ipfs/[cid]`, `/property-photo` | Listing metadata and media lookup |
| GET | `/auth/start`, `/auth/callback` | Begin and complete OIDC login |
| POST | `/auth/logout` | End the browser session |
| POST | `/actions`, `/reservations` | Dashboard forms and booking operations with action-specific access |
| GET, POST | `/api/alerts` | Read a signed-in feed or mark an event read |
| GET, POST | `/api/evidence` | Authorized download or traveller upload via multipart form |
| POST | `/api/planner` | Save an owned itinerary against its current revision |
| GET, POST, DELETE | `/api/intelligence` | Read, submit or remove conversations. Evaluation operations require admin access. |
| POST | `/api/wallet`, `/api/passport`, `/api/verify` | Traveller wallet and visit operations, including duty-restricted checks |
| POST | `/api/market`, `/api/escrow` | Traveller marketplace and escrow operations |

[Solana dashboard actions](src/app/solana-actions.ts) run as Next.js server actions. The [route inventory](scripts/release-matrix.mjs) also covers pages.

**Readiness** — Run against the local server.

```sh
curl -i http://127.0.0.1:3000/api/health
```

[Health](src/app/api/health/route.ts) returns `200` with `{"ready":true}` when the schema query succeeds or `503` with `{"ready":false}` on failure. This probe does not exercise login, inference or chain services.

**Save a plan** — Example JSON for `POST /api/planner`. Substitute the signed-in traveller’s trip ID, current revision, destination and dates. Send the complete item list.

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "revision": 2,
  "destination": "Kyoto",
  "start": "2027-04-02",
  "finish": "2027-04-04",
  "items": [
    { "activity": "Morning walk", "day": "2027-04-03", "time": "09:00", "cost": 0 }
  ]
}
```

A matching update returns `200` with `{"revision":3}`. Invalid item data returns `400`. An origin or traveller access failure returns `403`. If the conditional update matches no row, the handler returns `409`. Reload the trip before reconciling edits.

**Verify a pass** — In a verifier session, send `{"action":"check","purpose":"visit","code":"<fresh-code>"}` to `POST /api/verify`. Replace the placeholder with the presented code. A completed [check](src/app/api/verify/route.ts) returns `{"valid":true}` or `{"valid":false}`. A consumed code cannot succeed twice. A duty mismatch returns `403`.

## Database design

The [Prisma schema](prisma/schema.prisma) describes the application database. [SQL migrations](prisma/migrations) define its evolution. The diagram shows selected foreign keys. A passport and a trip share an owner, and their workflow association is separate from the owner relationship.

```mermaid
erDiagram
  User ||--o{ Session : opens
  User ||--o{ Wallet : links
  User ||--o{ Passport : holds
  User ||--o{ Trip : plans
  User ||--o{ Booking : reserves
  Hotel ||--o{ Room : contains
  Room ||--o{ Booking : hosts
  User ||--o{ Incident : reports
  User ||--o{ Complaint : submits
  Incident o|--o{ Evidence : supports
  Complaint o|--o{ Evidence : supports
  User ||--o{ Evidence : uploads
```

| Store | Design decisions |
| --- | --- |
| `voyara` | Unique identity subjects and role/email pairs. Room labels are unique per hotel. Wallet addresses are unique per network. Trip revisions guard concurrent edits. |
| `identity` | Keycloak maintains credentials and realm state separately from application records. |
| [Knowledge database](infrastructure/knowledge.sql) | `documents` generates an English `tsvector` and accepts 768-dimensional embeddings. `runs` records retrieval metrics and `quota` tracks daily requests. |

## Security

- **Session boundaries.** [Identity checks](src/app/identity.ts) use a SHA-256 digest of the cookie value, absolute expiry, active account status and idle limits of 15 minutes for admins and one hour for travellers. Signing into another portal replaces the browser session.
- **Origin policy.** [Origin validation](src/app/origins.ts) requires matching schemes and canonical origins. HTTP is limited to `127.0.0.1`. HTTPS enables secure cookies.
- **Authorization.** App suspension and session revocation affect Voyara access. Keycloak account management remains separate. A verifier cannot validate their own visit code.
- **Evidence.** The [upload handler](src/app/api/evidence/route.ts) limits JPEG and PNG input, re-encodes with Sharp and checks download permissions. The 30-day access window does not establish automatic deletion.
- **Reporting.** Follow [SECURITY.md](SECURITY.md). Keep credentials, session cookies, personal documents and wallet material out of issues and test fixtures.

## Testing

| Command | Scope and prerequisites |
| --- | --- |
| `npm run test:readiness` | Inventory, origin rules and probe tests |
| `npm run check` | Readiness, schema checks, generated client, lint, types and build |
| `npm run quality` | Adds tracked-file checks, coverage register validation and production dependency audit |
| `npm run verify:snapshot` | Rebuild a clean tracked checkout in a temporary archive. Requires Git, tar, a POSIX shell and internet access. |
| `npm run smoke` | Check the running local server |
| `npm run test:integration` | Smoke, authentication, dashboard, booking and Intelligence tests. Use a disposable stack with Chrome, Keycloak and Mailpit. |
| `node scripts/check-parity.mjs --release` | Block a feature parity claim while registered coverage remains pending |

For additional dashboard passport scenarios, start the local issuer and use `TEST_PASSPORT=1 node scripts/dashboard-test.mjs` on disposable data. Run [chain tests](chains/README.md) separately. The [assistant checks](docs/architecture/assistant-checks.md) evaluate retrieval and conversation behaviour. They cannot certify generated prose as factually correct.

Hosted quality and integration jobs are opt-in via the repository variable `VOYARA_FREE_ACTIONS=enabled`. Review runner allowances and spending limits first. Skipped checks provide no test evidence.

## Deployment

```mermaid
flowchart TB
  subgraph Public["Public demo"]
    Build[Static demo build] --> Pages[GitHub Pages]
    Pages --> Tab[Browser tab with sample data]
  end
  subgraph Local["Local development"]
    Browser[Browser] --> App[Next.js on 3000]
    Browser --> Login[Keycloak on 8080]
    App --> Login
    App --> PG[(PostgreSQL on 5432)]
    Login --> PG
    Login --> Mail[Mailpit inbox on 8025]
    App --> Vec[(pgvector on 5434)]
    App -. Optional sockets .-> Lab[Local chain processes]
  end
```

**Static site.** After `npm ci`, preview the generated directory with Python 3.

```sh
output=$(node scripts/build-demo.mjs)
python3 -m http.server 48683 --bind 127.0.0.1 --directory "$output"
```

Publish only that output directory with its relative paths intact. HTTPS enables browser receipt verification on remote hosts. The [demo guide](portfolio/README.md) includes cross-browser test instructions.

**Full application.** `npm run build` produces the Next.js build. `npm start` binds to loopback. The development Compose file includes local mail capture and identity infrastructure. Keep it private. A hosted installation needs an application runtime, persistent databases, configured HTTPS origins and matching identity redirects. Enabling the existing ledger adapters also requires access to their Unix sockets.

**[TODO]** Full application hosting URL, tested production configuration and operational sign-off. See [deployment decisions](docs/audit/issue-49.md#decisions-for-deployment).

## Performance and scalability

- **Booking contention** is scoped to room rows. Concurrent requests for a popular room can wait on the same lock.
- **Planner updates** compare the revision in the write itself. Stale clients must refresh before retrying.
- **Retrieval** uses precomputed text-search terms in a separate database. [Run metrics](infrastructure/knowledge.sql) retain timings, hit counts and tool names without a prompt column.
- **Process lifetime** limits local ledger durability. Deploying more web instances would require a shared approach to issuer state and receipt recovery.

The [local load sample](docs/audit/issue-49.md#load-sample) documents a development environment. Production capacity and latency objectives remain **[TODO]**.

## Roadmap

The [roadmap](docs/roadmap.md), [feature register](docs/audit/feature-parity.md) and [blockchain review](docs/audit/blockchain-readiness.md) track scope and supporting evidence. Remaining release work includes the following.

- Validate camera, GPS, microphone, offline behaviour and accessibility on supported physical devices.
- Define evidence retention and deletion, service ownership, recovery objectives and monitoring. Exercise backup and restore before using real records.
- Validate ledger recovery and network-specific deployments independently of local simulations.
- Require separate authorization and delivery evidence before offering any external emergency, police or payment integration.

## Contribution guidelines

1. Follow [CONTRIBUTING.md](CONTRIBUTING.md). Choose an [issue](https://github.com/Arc000007/voyara/issues) and branch from current `main` with a short prefix and issue number.
2. Review [.githooks](.githooks) before enabling the optional local guard with `git config --local core.hooksPath .githooks`.
3. Add failure and permission tests, reference affected coverage IDs and run the snapshot check from a clean checkout.
4. Open a pull request with evidence, known gaps and rollback instructions. Leave it open for approval before merging.

## License and contact

**Project license — [TODO].** No repository-wide license file is present. Confirm reuse terms with the maintainer. Third-party assets have separate terms.

- [Map attribution](THIRD-PARTY.txt) covers Natural Earth via world-atlas.
- [Travel photos](public/travel) follow the [Unsplash license](https://unsplash.com/license). Append the filename stem to `https://images.unsplash.com/photo-` for the source URL.
- [Classifier notice](public/classifier/NOTICE.txt) · [Model license](public/classifier/LICENSE.txt) · [ONNX Runtime license](public/classifier/ORT-LICENSE.txt)

**[Archit Bagad](https://github.com/Arc000007)** · [Repository](https://github.com/Arc000007/voyara) · [Issues](https://github.com/Arc000007/voyara/issues) · [Security reporting](SECURITY.md)
