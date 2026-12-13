# Citadel Protocol backend architecture

## Runtime and modules

| Module | Responsibility |
| --- | --- |
| `pokenet/api.py` | FastAPI REST endpoints, WebSocket cursor replay, endpoint validation, and task shutdown |
| `pokenet/service.py` | Session ownership, allowed transaction transitions, event journal, and orchestration |
| `pokenet/simulation.py` | Signed-intent validation, mempool admission, transaction propagation, quorum and ledger settlement |
| `pokenet/network.py` | Canonical Keccak-256 digest, eth-account EIP-191 signatures, mempool, peer topology, and linked block formation |
| `pokenet/ledger.py` | Exact 18-decimal integer accounting and history for the simulated wallets and vault |
| `pokenet/ethereum.py` | Fixed-loopback Web3 adapter, verified contract deployment, fee estimates, actual receipts and balance reads |
| `pokenet/education.py` and `explanations.py` | Server-validated lesson choices and explanations tied to backend events |
| `pokenet/neural_network/rules.py` | Transparent recommendation rules and extension point for future adaptive learning |

The launcher starts the Hardhat JSON-RPC on `127.0.0.1:8545`, deploys the existing fixed-supply ERC-20 and bank contracts, and records their deployment manifest locally. The FastAPI app only connects to this fixed address. It checks chain ID 31337, the bank deployment receipt, the token address, and the disposable account before use. Vite proxies `/api` HTTP and WebSocket traffic to FastAPI, so React uses the same origin.

Each server session has independent simulated keys, balances, nonces, peer history, and blocks. Relay Station has a second simulated ledger inside that session so mistakes and retries do not move campaign funds. The local Hardhat training account is shared by sessions attached to the same local node. The adapter serializes its submissions. All data is local and in memory for the lifetime of the backend process. The Hardhat node state lasts until the node exits.

## Transaction processing

**Simulated network (71337).** The backend builds a canonical JSON intent and calculates its Keccak-256 digest. The logical demo address is mapped to a disposable EIP-191 signer. It verifies recovery against the registered signer and checks chain ID, nonce, recipient, and source balance. The mempool tracks pending intents. A four-node simulated topology relays the intent, and at least three nodes that saw it must vote for inclusion. The simulator links the resulting block to its parent’s digest and applies the integer balance changes exactly once. This small quorum model is a teaching abstraction.

```text
created → signed → validated → pooled → propagated → included → confirmed
            └→ rejected                └→ dropped
```

Scenarios include a wrong chain ID, a mismatched signature after the intent changes, insufficient funds, and peers offline so the quorum is missed. Rejected and dropped intents leave the ledger unchanged.

**Local Ethereum execution (Hardhat 31337).** The backend validates the actual account and amounts, then submits an ERC-20 or vault method. When allowance is insufficient, the deposit estimate quotes a separate exact-amount token approval. The learner confirms approval and deposit independently. The backend checks allowance again when it executes a deposit. Each confirmation includes the actual contract log and receipt fee. The adapter refreshes the contract balances after confirmation. A broadcast whose result cannot be verified is shown as `unknown`.

```text
created → validated → submitted → included → confirmed
            └→ rejected             └→ reverted
```

The browser displays backend results. It can submit a review request, send a choice, draw a peer-arrival animation from an event, and step through the persisted event journal. It does not mutate a ledger or execute a contract.

## REST contracts

Base path for session-scoped endpoints is `/api/sessions/{id}`. Amounts supplied to transaction and preview endpoints are **decimal strings in PKC**. Returned ledger amounts and fees are **integer strings in base units**. Each PKC has 18 decimals.

| Method and path | Request and response |
| --- | --- |
| `GET /api/health` | Backend readiness and supported execution modes |
| `POST /api/sessions` | Creates a session and returns its full projection with `id` and `cursor` |
| `GET` at the session base path | Current ledger projections, transaction attempts, recent simulator blocks, and the recommended lesson |
| `POST /preview` | Validates an intent and returns normalized recipient and amount, or a validation error |
| `POST /transactions` | Requires an `Idempotency-Key` header and returns HTTP 202 with the transaction ID and current state |
| `POST /lab` | Accepts a scenario and starts an independent simulated relay exercise |
| `GET /transactions/{transaction_id}` | Returns transaction status, origin, hash, receipt, and ordered replay events |
| `GET /events?after=0` | Reads the event journal after a cursor |
| `POST /exercises` | Accepts `action`, `choice`, and optional `step`. Returns the verdict, feedback, and latest projection |
| `POST /local/connect` | Verifies the deployment and returns local account, addresses, and balances |
| `POST /local/estimate` | Returns the reviewed `action`, `feeWei`, `recipient`, and current vault `allowance` (or null) |
| `GET /local/receipts/{hash}` | Loads a local receipt for a transaction submitted during this session |

Example intent:

```json
{"mode":"simulation","operation":"Wallet transfer","amount":"25","recipient":"0x0000000000000000000000000000000000001002","label":"Training supplies"}
```

Operations are `Deposit`, `Withdrawal`, `Wallet transfer`, and `Internal transfer`. Deposit and withdrawal use the backend-resolved recipient. The local mode uses `local_evm` and recipients from the disposable account list.

`Token approval` is a local-only operation. It sets an exact PKC allowance for the deployed vault, verifies the ERC-20 `Approval` event, and leaves PKC balances unchanged. If a deposit quote returns this action, submit it separately with its own idempotency key, then estimate the deposit again using the updated allowance.

A verified successful Hardhat receipt stays confirmed if the subsequent balance read fails. The session returns `localBalancesStale: true` alongside the last successful balances. `POST /local/connect` refreshes the snapshot and clears the flag after a successful read.

The session projection returns `attempts` with each transaction’s ID, origin, stage, label, requested amount, creation time, and latest event. `simulatedNetworks` contains the chain ID and separate `campaign` and `relay` block indexes. Each index returns its height and up to 20 recent blocks with links to the transactions that formed them.

Use a fresh idempotency key for every independently confirmed payment. Keys are session-scoped and accept 16 to 80 letters, numbers, underscores, or hyphens. After a timeout, repeat the same request with the same key. FastAPI returns the existing transaction if it already registered that key and responds with HTTP 409 if the key was used for different payment details. The browser keeps unacknowledged payments in tab session storage so a reload can recover them. Session state and key registrations last for the life of the local backend process.

Lab scenarios are `normal`, `wrong_network`, `invalid_signature`, `insufficient_funds`, `no_quorum`, and `competing_proposals`. The last scenario computes two proposals with the same parent and separate vote sets. Only the three-vote proposal is appended to the Relay Station chain.

Lesson actions are `safety`, `approval`, `record`, `outpost_check`, `outpost_pay`, `invoice`, `refund`, `tutorial`, `starter`, `explorer`, and `scholar`. Safe decisions and credits are checked against server state. The API documents request models at `/api/docs`.

## WebSocket event contract

Connect to `/api/sessions/{id}/stream?after={seq}`. The server first returns journal entries after the cursor, then streams new entries in order. Reconnect with the last processed sequence number to fill gaps. Client commands are REST requests. Events carry their source on every message.

```json
{
  "seq": 5,
  "time": 1796880000000,
  "type": "peer.received",
  "origin": "simulation",
  "transactionId": "sample-transaction-id",
  "stage": "pooled",
  "hash": "0x…",
  "sandbox": true,
  "payload": {"from": "gateway", "node": "north"},
  "explanation": "This simulated peer accepted the pending transaction from another peer."
}
```

- `seq` is monotonic per session. `time` is Unix time in milliseconds.
- `origin` is `simulation` or `local_evm`. `sandbox` marks the Relay Station’s separate ledger.
- `stage`, `hash`, and `transactionId` can be null. `ledger.updated` has an empty payload and tells the client to read the latest projection.

| Type | Origin | Payload fields |
| --- | --- | --- |
| `transaction.created` | Both | `operation`, `amount`, `recipient`, `scenario` |
| `transaction.signed` | Simulation | `signer`, `signature`, `intent` containing `transactionId`, `chainId`, `source`, `recipient`, `operation`, `amount`, `nonce` |
| `transaction.validated` | Both | `valid`, `chainId`, and `nonce` in simulation or `recipient` on Hardhat |
| `transaction.pooled` | Simulation | `mempoolSize` |
| `peer.received` | Simulation | `from`, `node` |
| `peer.offline` | Simulation | `node` |
| `transaction.propagated` | Simulation | `peers` |
| `consensus.vote` | Simulation | `node`, `required` |
| `consensus.branches` | Simulation | `accepted` and `competing` proposal records |
| `block.formed` | Simulation | `block` |
| `transaction.submitted` | Hardhat | `hash` |
| `transaction.included` | Both | `block` in simulation or a raw `receipt` on Hardhat |
| `transaction.confirmed` | Both | Activity `receipt`, plus `block` in simulation or `chainId` on Hardhat |
| `transaction.rejected` | Both | `reason`, sometimes `valid: false` |
| `transaction.dropped` | Simulation | `reason`, `votes`, `required` |
| `transaction.reverted` | Hardhat | `reason`, optional raw `receipt` |
| `transaction.unknown` | Both | `reason`, optional raw `receipt` on Hardhat |

A simulated block has `height`, `hash`, `parentHash`, `transactions`, `voters`, and `quorum`. A raw Hardhat receipt has `hash`, `block`, `blockHash`, `status` (0 or 1), `gasUsed`, and `feeWei`. An activity receipt has `id`, `hash`, `type`, `amount`, `from`, `to`, `time`, `status`, `origin`, and `label`. It can include `approval`, `sourceBalance`, `destinationBalance`, `invoiceId`, and `relatedHash`. Confirmed Hardhat activity includes `proof` (the raw receipt) and `contractEvent` with `name`, `address`, and `logIndex` for the verified log.

The neural-network package currently returns the rule name, the next objective, and the reason. A later model can implement the recommendation interface with labeled training data while the ledger and validation rules remain authoritative.

References: [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/), [eth-account signing and recovery](https://eth-account.readthedocs.io/en/latest/eth_account.html), [Ethereum transaction lifecycle](https://ethereum.org/developers/docs/transactions/).

