from .models import Mode, Stage

SIMULATION = {
    Stage.CREATED: "The trainer has prepared an intent. No balance has changed.",
    Stage.SIGNED: "A disposable trainer account signed the hash of the training intent.",
    Stage.VALIDATED: "The simulator verified the signature, chain, nonce, address and balance.",
    Stage.POOLED: "The validated transaction is waiting in the simulated mempool.",
    Stage.PROPAGATED: "Peers received the pending transaction. Propagation does not mean inclusion.",
    Stage.INCLUDED: "Simulated quorum formed a block containing the transaction.",
    Stage.CONFIRMED: "The simulated ledger applied the included transfer and recorded its receipt.",
    Stage.REJECTED: "Validation stopped the transaction before it could change a balance.",
    Stage.DROPPED: "The transaction left the mempool without a block or balance change.",
    Stage.REVERTED: "The simulated execution failed.",
    Stage.UNKNOWN: "The simulator could not determine a final result.",
}
LOCAL = {
    Stage.CREATED: "The backend prepared a request for the disposable Hardhat account.",
    Stage.VALIDATED: "The backend checked the loopback deployment and validated the intent.",
    Stage.SUBMITTED: "Hardhat returned a transaction hash. The backend is waiting for its receipt.",
    Stage.INCLUDED: "The Hardhat RPC returned an actual mined transaction receipt.",
    Stage.CONFIRMED: "The mined receipt and the matching contract event confirm execution.",
    Stage.REJECTED: "The local request was rejected before submission.",
    Stage.REVERTED: "The mined local receipt reported failed contract execution.",
    Stage.UNKNOWN: "The result could not be verified. Inspect the hash before retrying.",
}
EXTRA = {
    "peer.received": "This simulated peer accepted the pending transaction from another peer.",
    "peer.offline": "This simulated peer was unavailable and did not vote.",
    "consensus.vote": "An online simulated node voted for the block candidate.",
    "consensus.branches": "Two simulated proposals share a parent. Only the branch with the required votes can be included.",
    "block.formed": "The simulator linked the new block to the previous block hash.",
    "ledger.updated": "The backend refreshed the published ledger state.",
}


def explain(origin: Mode, stage: Stage, event: str) -> str:
    descriptions = SIMULATION if origin == Mode.SIMULATION else LOCAL
    return EXTRA.get(event, descriptions.get(stage, "The backend recorded a transaction event."))

