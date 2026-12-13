import asyncio

from .ledger import Ledger, TRAINER, resolve_recipient
from .models import SIMULATION_CHAIN_ID, TRAINING_BANK, Mode, Operation, Scenario, Stage, UNIT
from .network import Consensus, Mempool, PeerNetwork, SimulationKeys, hex_value


class Simulator:
    def __init__(self, ledger: Ledger | None = None, delay: float = 0.05):
        self.ledger = ledger or Ledger()
        self.delay = delay
        self.keys = SimulationKeys()
        self.pool = Mempool()
        self.network = PeerNetwork()
        self.consensus = Consensus(len(self.network.peers))
        self.nonces: dict[str, int] = {}
        self.lock = asyncio.Lock()

    async def execute(self, tx, operation: Operation, amount: int, recipient: str, label: str | None,
                      scenario: Scenario = Scenario.NORMAL, actor: str = TRAINER, *,
                      receipt_context: dict[str, str] | None = None) -> dict | None:
        async with self.lock:
            nonce = self.nonces.get(actor, 0)
            chain_id = SIMULATION_CHAIN_ID + int(scenario == Scenario.NETWORK)
            if scenario == Scenario.FUNDS:
                amount = self.ledger.balance(operation, actor) + UNIT
            try:
                target = resolve_recipient(operation, recipient, actor, TRAINING_BANK)
            except ValueError as error:
                tx.move(Stage.REJECTED, {"reason": str(error), "valid": False})
                return None
            payload = {
                "transactionId": tx.id, "chainId": chain_id, "source": actor, "recipient": target,
                "operation": operation.value, "amount": str(amount), "nonce": nonce,
            }
            digest, signature, signer = self.keys.sign(actor, payload)
            tx.hash = hex_value(digest)
            signed_intent = {**payload, "amount": str(amount + 1)} if scenario == Scenario.SIGNATURE else payload
            tx.move(Stage.SIGNED, {"intent": signed_intent, "signature": hex_value(signature), "signer": signer})
            await asyncio.sleep(self.delay)
            try:
                if chain_id != SIMULATION_CHAIN_ID:
                    raise ValueError("The signed chain ID differs from the simulator's chain ID.")
                if not self.keys.verify(actor, signed_intent, signature):
                    raise ValueError("The signature does not match the reviewed intent.")
                if nonce != self.nonces.get(actor, 0):
                    raise ValueError("The nonce has already been used.")
                self.ledger.validate(operation, actor, amount)
            except ValueError as error:
                tx.move(Stage.REJECTED, {"reason": str(error), "valid": False})
                return None
            tx.move(Stage.VALIDATED, {"valid": True, "chainId": chain_id, "nonce": nonce})
            self.pool.add(tx.hash, payload)
            tx.move(Stage.POOLED, {"mempoolSize": len(self.pool.pending)})
            offline = {"north", "south", "east"} if scenario == Scenario.QUORUM else set()
            try:
                for unavailable in sorted(offline):
                    tx.emit("peer.offline", {"node": unavailable})
                for source, target_peer in self.network.propagate(tx.hash, offline):
                    await asyncio.sleep(self.delay)
                    tx.emit("peer.received", {"from": source, "node": target_peer})
                voters = self.network.voters(tx.hash)
                tx.move(Stage.PROPAGATED, {"peers": voters})
                if scenario == Scenario.FORK:
                    rival = self.consensus.proposal(tx.hash, voters[-1:])
                    voters = voters[:-1]
                    lead = self.consensus.proposal(tx.hash, voters)
                    tx.emit("consensus.branches", {"accepted": lead, "competing": rival})
                for voter in voters:
                    tx.emit("consensus.vote", {"node": voter, "required": self.consensus.quorum})
                block = self.consensus.candidate(tx.hash, voters)
                if block is None:
                    tx.move(Stage.DROPPED, {"reason": "The simulated network did not reach quorum.", "votes": len(voters), "required": self.consensus.quorum})
                    return None
                await asyncio.sleep(self.delay)
                activity = self.ledger.apply(operation, actor, target, amount, tx.id, tx.hash, label)
                if receipt_context:
                    activity.update(receipt_context)
                self.consensus.blocks.append(block)
                self.nonces[actor] = nonce + 1
                tx.move(Stage.INCLUDED, {"block": block})
                tx.emit("block.formed", {"block": block})
                tx.move(Stage.CONFIRMED, {"receipt": activity, "block": block})
                return activity
            finally:
                self.pool.remove(tx.hash)

