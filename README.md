# Voyara
Local development foundation by Archit Bagad. The landing page features local travel photography, destination search and browser-local favourites. No account or remote storage is required.

## Local setup
Use Node 22.18+ or 24.11+ and Docker Compose v2 or newer. Start your local container engine first. The first install and image pulls require internet access.

    npm ci
    npm run setup
    npm run services:up
    npm run db:migrate
    npm run check
    npm start

Open http://127.0.0.1:3000 and run `npm run smoke` in another terminal. For editing, stop the production server and run `npm run dev`. Stop services with `npm run services:down`. This retains the PostgreSQL volume. Preserve .env with this volume. Setup never overwrites it.

## Development boundaries
PostgreSQL hosts separate voyara and identity databases on localhost port 5432. The app connects as voyara. The initial migration stores account references, roles and lifecycle status. Keycloak owns passwords. The local_operator bootstrap credential in .env is for the Keycloak console only. There is no Voyara administrator or traveller login yet. Registration is disabled until the authentication phase.

The local realm at http://127.0.0.1:8080/realms/voyara is imported on first startup. Existing realms are skipped. Mailpit at http://127.0.0.1:8025 captures development messages without outbound delivery. Use fictional data only. Never deploy the development Compose configuration.

## Design direction
Light by default with optional dark mode. Use reduced motion for instant camera changes. Login screens and dashboards remain separate approval steps.

Archived map source: Natural Earth via world-atlas (1:50m), see THIRD-PARTY.txt.

To run the landing page checks with a local Chrome installation, start the app and run `node scripts/preview.mjs`. Screenshots are ignored by Git.
Travel photos: Unsplash, https://unsplash.com/license. Source URLs are https://images.unsplash.com/photo- followed by the filename stem in public/travel.
