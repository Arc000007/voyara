# Private configuration and reporting

Do not copy any key, configuration file, program address, wallet, account ID or deployment manifest from Tourist App. Keep private values out of chat, issues, screenshots, source control, logs, build arguments and client-visible environment variables.

## Owner setup

1. For quality checks only, use the isolated snapshot instructions in CONTRIBUTING.md. Skip all credential setup.
2. For a new local development instance, run the documented setup yourself in a fresh private checkout. It generates local service credentials. Keep existing database volumes paired with their original local configuration. Never overwrite or upload those files.
3. Leave cloud models disabled for local search. If approved later, create new restricted credentials in the provider console yourself. Enter values directly in the ignored local settings with a private editor. Never send them to a collaborator. Restart locally, check provider availability and report only success or a sanitized error.
4. Keep external email, hosted wallets and real funds disabled. Future local wallets belong in a dedicated test wallet controlled by the owner. No recovery phrase belongs in the application.
5. If an old key may have been exposed, revoke it at the provider, review usage and replace it privately only if still required. Deleting a tracked value does not remove prior exposure.

Report security issues privately to the repository owner with the affected version and redacted reproduction steps. Do not include credentials or personal records.
