# Working on Voyara

1. Choose a [tracked issue](https://github.com/Arc000007/voyara/issues) and branch from current main. Use a short prefix and the issue number.
2. Keep changes reviewable and link affected [coverage IDs](docs/audit/feature-parity.md). Add tests for failures and role boundaries. Keep deferred changes separate.
3. Enable the local guard once per clone with `git config --local core.hooksPath .githooks` after reviewing the script. A direct push to main is rejected locally. This hook is voluntary and does not enforce server-side protection.
4. Run `sh scripts/verify-snapshot.sh` from a clean tracked checkout with Node 22.18+ or 24.11+, Git, tar and a POSIX shell. It checks tracked paths, common credential patterns and coverage, then runs npm ci, a production dependency audit, Prisma validation and generation, lint, type checking and a production build in a temporary archive. Public package downloads require internet. No database, wallet, model or existing environment file is needed.
5. Open a PR with review evidence, rollback and any gaps. Keep approval and merge separate. Use a merge commit when preserving the sequence matters. Leave the PR open until approved.

## Checks

- The local guard runs on branch pushes. It checks the tip and cannot certify the entire history or detect every secret. Review intermediate commits before publishing.
- `node scripts/check-parity.mjs` checks references and register completeness. Use `node scripts/check-parity.mjs --release` before claiming original feature parity. Pending coverage must block that claim. Reviewers must inspect evidence themselves.
- `npm run quality` runs in the current environment. Use the snapshot command for isolated review.
- The hosted quality workflow targets PRs to main. The manual integration workflow uses a disposable runner with Chrome, Docker Compose, fresh setup, Mailpit, Keycloak, SQL migrations and local smoke, authentication, dashboard, booking and retrieval tests. Never point fixture tests at live accounts. No hosted inference is requested.
- Both hosted jobs stay skipped unless the owner explicitly sets the repository variable VOYARA_FREE_ACTIONS to enabled. Leave it unset unless a hard spending limit and sufficient included minutes have been confirmed. A skipped job is not a passing test. No workflow secrets, uploaded test artifacts, automated dependency PRs or deployments are required.
- Review production advisories during each push. Use separate reviewed dependency changes. Periodically check development tools too.
