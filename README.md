# Citadel Protocol · Citadel OS v1.37

Citadel OS is a local educational blockchain workstation. Explore the Python simulation and a separate disposable Hardhat environment. Portal Credits (PC) is the interface name for the existing fictional PKC token. The original contract identifiers and API routes are compatible with the previous project.

## Start locally

Install Node.js 22.12 or newer and uv, then run:

```bash
npm ci
npm run local
```

Open `http://127.0.0.1:5173/`. The launcher starts Vite, the FastAPI backend, and an isolated Hardhat network. The API explorer is at `http://127.0.0.1:8000/api/docs`.

## Explore the workstation

- **Command Terminal** reports the current backend connection and opens workstation applications. Use **Applications** to see all modules and **Terminal** for typed navigation and status.
- **Citadel Bank** retains reviewed transfers, deposits, withdrawals and separate allowance approvals. When a payment response is interrupted, retry using the original payment ID.
- **Multiverse Nexus** draws peer links from the simulator and animates recorded WebSocket events. Inspect nodes, follow a transaction, replay its timeline and exercise normal and failure scenarios. Local Hardhat receipts are shown in a separate execution view.
- **Interdimensional Cable** filters the same journal across six channels. **Reality Scanner** shows separate campaign and Relay Station block histories. **Multiverse Ledger** includes receipts, approvals and failed attempts.
- **Interdimensional Academy** contains the practical campaign. **R.I.C.K. Intelligence** combines context from the backend event journal with rule-based recommendations and interactive misconceptions. It does not use a trained model.
- **Cryptography Lab** computes SHA-256, Keccak-256, signatures, addresses and a two-leaf Merkle root with disposable browser data. **Council of Ricks** and **Central Finite Curve** compare concepts and trigger real backend sandbox scenarios. The competing-proposal exercise models a simple quorum, with one accepted proposal and one minority proposal.
- **System Settings** provides sound, motion, tutorial and connection controls.

Only local networks and disposable accounts are used. PC and test ETH have no monetary value. Training sessions, event history, balances and payment keys are held in memory and reset when the applicable local services restart.

## Verify

`npm run build` checks and builds the frontend. `npm test` runs the frontend and Solidity tests. After setting up the Python environment, run `python -m pytest -q` from `backend/` with that environment’s interpreter. Set `POKENET_TEST_LOCAL=1` to include Hardhat integration tests, using a disposable local chain.

See [migration notes](MIGRATION.md) and [backend architecture](backend/ARCHITECTURE.md).
