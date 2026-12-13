# Citadel OS migration

The pre-migration application is preserved at `bd65a12` on `migration/citadel-os`. The original `main` branch remains available.

## Baseline

The original React application includes the campaign and onboarding, vault, wallet and internal transfers, activity and receipts, simulator, explorer, settings, reference catalog and progress screens. Its FastAPI backend owns the campaign and Relay Station ledgers, rule-based recommendations, simulator events, and isolated Hardhat execution. The simulator signs intents and models a four-peer quorum. There is no trained neural model or knowledge graph. Assets were primarily pixel-style canvas illustrations and bundled fonts. The original Solidity contracts are PokeCoin and PokeBank.

## Implementation order

1. Preserve existing request contracts, signing, validation, fees, approvals, idempotency, event ordering, replay and ledger isolation. Keep old hash routes as aliases.
2. Replace the application shell, launcher, visual assets, mission presentation, and motion system. Keep the existing transaction forms and review logic underneath the new interface.
3. Build the Nexus and Cable on the session WebSocket journal. Provide independent concept exercises in the cryptography, consensus and distributed systems labs.
4. Verify the frontend build, existing contract/API tests and browser workflows before packaging the new project.

The supplied attachment stops at the heading for section 19. This migration covers the complete sections provided.
