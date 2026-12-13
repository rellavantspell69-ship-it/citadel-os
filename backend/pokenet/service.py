import asyncio
import logging
from dataclasses import dataclass, field
from uuid import uuid4

from .ethereum import LocalEthereum
from .explanations import explain
from .ledger import GYM, LAB, OUTPOST, TRAINER, now
from .models import EventEnvelope, Intent, Mode, Operation, Scenario, SIMULATION_CHAIN_ID, Stage, TERMINAL, TRANSITIONS, units
from .neural_network.rules import recommend
from .simulation import Simulator

log = logging.getLogger(__name__)


class SubmissionConflict(Exception):
    """The payment key already identifies a different intent."""


class EventLog:
    def __init__(self):
        self.events: list[dict] = []

    def append(self, event: dict) -> dict:
        envelope = EventEnvelope(seq=len(self.events) + 1, time=now(), **event).model_dump(mode="json")
        self.events.append(envelope)
        self.signal.set()
        return envelope

    @property
    def signal(self) -> asyncio.Event:
        if not hasattr(self, "_signal"):
            self._signal = asyncio.Event()
        return self._signal

    async def after(self, cursor: int) -> list[dict]:
        while len(self.events) <= cursor:
            self.signal.clear()
            if len(self.events) > cursor:
                break
            await self.signal.wait()
        return self.events[cursor:]


@dataclass
class Transaction:
    log: EventLog
    origin: Mode
    operation: Operation
    scenario: Scenario = Scenario.NORMAL
    sandbox: bool = False
    id: str = field(default_factory=lambda: uuid4().hex)
    stage: Stage = Stage.CREATED
    hash: str | None = None
    receipt: dict | None = None
    local_state: dict | None = None
    label: str | None = None
    events: list[dict] = field(default_factory=list)

    def emit(self, event_type: str, payload: dict) -> None:
        item = self.log.append({
            "type": event_type, "origin": self.origin, "transactionId": self.id,
            "stage": self.stage, "hash": self.hash, "sandbox": self.sandbox, "payload": payload,
            "explanation": explain(self.origin, self.stage, event_type),
        })
        self.events.append(item)

    def move(self, stage: Stage, payload: dict) -> None:
        if stage not in TRANSITIONS.get(self.stage, set()):
            raise RuntimeError(f"Invalid transaction transition {self.stage} → {stage}")
        self.stage = stage
        if stage == Stage.CONFIRMED:
            self.receipt = payload["receipt"]
        self.emit(f"transaction.{stage}", payload)

    def describe(self, replay: bool = False) -> dict:
        result = {"id": self.id, "origin": self.origin, "stage": self.stage, "hash": self.hash,
                  "operation": self.operation, "scenario": self.scenario, "sandbox": self.sandbox,
                  "receipt": self.receipt, "lastEvent": self.events[-1] if self.events else None}
        return {**result, "events": list(self.events)} if replay else result

    def history_entry(self) -> dict:
        created = self.events[0]
        return {"id": self.id, "origin": self.origin, "stage": self.stage, "hash": self.hash,
                "operation": self.operation, "sandbox": self.sandbox, "time": created["time"],
                "amount": created["payload"]["amount"], "label": self.label, "lastEvent": self.events[-1]}


class TrainingSession:
    def __init__(self, delay: float):
        self.id = uuid4().hex
        self.log = EventLog()
        self.sim = Simulator(delay=delay)
        self.lab = Simulator(delay=delay)
        self.transactions: dict[str, Transaction] = {}
        self.submissions: dict[str, tuple[tuple[Mode, Operation, int, str, str | None], Transaction]] = {}
        self.local_history: list[dict] = []
        self.local_state: dict | None = None
        self.local_balances_stale = False
        self.exercise_lock = asyncio.Lock()
        self.lesson: dict = {}
        self.tasks: set[asyncio.Task] = set()

    def view(self) -> dict:
        return {"id": self.id, "cursor": len(self.log.events), "idempotentPayments": True,
                "transactionReview": True, "demo": self.sim.ledger.profile(),
                "simulation": self.sim.ledger.snapshot(len(self.sim.consensus.blocks)),
                "local": self.local_state, "localHistory": list(self.local_history),
                "localBalancesStale": self.local_balances_stale,
                "attempts": [tx.history_entry() for tx in reversed(self.transactions.values())],
                "simulatedNetworks": {"chainId": SIMULATION_CHAIN_ID,
                                      "peers": {name: list(peer.links) for name, peer in self.sim.network.peers.items()},
                                      "campaign": self.block_view(self.sim),
                                      "relay": self.block_view(self.lab)},
                "recommendation": recommend(self.sim.ledger.training)}

    def block_view(self, simulator: Simulator) -> dict:
        links = {tx.hash: tx.id for tx in self.transactions.values()
                 if tx.origin == Mode.SIMULATION and tx.receipt and tx.sandbox == (simulator is self.lab)}
        blocks = simulator.consensus.blocks
        return {"height": len(blocks), "blocks": [
            {**block, "transactions": [{"hash": digest, "id": links.get(digest)} for digest in block["transactions"]]}
            for block in reversed(blocks[-20:])
        ]}

    def publish_state(self, origin: Mode, tx_id: str | None = None) -> None:
        self.log.append({"type": "ledger.updated", "origin": origin, "transactionId": tx_id, "sandbox": False,
                         "stage": None, "hash": None, "payload": {}, "explanation": "Read the latest authoritative ledger state."})


class Service:
    def __init__(self, delay: float = .05, ethereum: LocalEthereum | None = None):
        self.delay = delay
        self.ethereum = ethereum or LocalEthereum()
        self.sessions: dict[str, TrainingSession] = {}

    def create(self) -> TrainingSession:
        session = TrainingSession(self.delay)
        self.sessions[session.id] = session
        return session

    async def local_status(self, session: TrainingSession) -> dict:
        state = await asyncio.to_thread(self.ethereum.state)
        if session.local_state and state["deployment"] != session.local_state["deployment"]:
            session.local_history.clear()
        session.local_state = state
        session.local_balances_stale = False
        session.publish_state(Mode.LOCAL)
        return state

    def begin(self, session: TrainingSession, intent: Intent, scenario: Scenario = Scenario.NORMAL, sandbox: bool = False):
        amount = units(intent.amount)
        tx = Transaction(session.log, intent.mode, intent.operation, scenario, sandbox, label=intent.label)
        session.transactions[tx.id] = tx
        tx.emit("transaction.created", {"operation": intent.operation, "amount": str(amount), "recipient": intent.recipient, "scenario": scenario})
        return tx, amount

    async def run(self, session: TrainingSession, tx: Transaction, amount: int, recipient: str,
                  label: str | None, actor: str = TRAINER, *, publish: bool = True,
                  receipt_context: dict[str, str] | None = None):
        try:
            if tx.origin == Mode.LOCAL:
                receipt = await self.ethereum.execute(tx, tx.operation, amount, recipient, label)
                if receipt:
                    deployment = (tx.local_state or session.local_state or {}).get("deployment")
                    for connected in self.sessions.values():
                        if connected is session or (connected.local_state and
                                connected.local_state["deployment"] == deployment):
                            if tx.local_state:
                                connected.local_state = tx.local_state
                            connected.local_balances_stale = tx.local_state is None
                            if connected is not session:
                                connected.publish_state(Mode.LOCAL)
                if receipt and tx.operation != Operation.APPROVAL:
                    session.local_history.insert(0, receipt)
            else:
                simulator = session.lab if tx.sandbox else session.sim
                receipt = await simulator.execute(tx, tx.operation, amount, recipient, label, tx.scenario, actor,
                                                  receipt_context=receipt_context)
                if tx.sandbox and tx.stage == Stage.CONFIRMED:
                    session.sim.ledger.training.setdefault("relay", now())
            return receipt
        except ValueError as error:
            if tx.stage not in TERMINAL:
                terminal = Stage.UNKNOWN if tx.hash and tx.origin == Mode.LOCAL else Stage.REJECTED
                if terminal not in TRANSITIONS.get(tx.stage, set()):
                    terminal = Stage.UNKNOWN
                tx.move(terminal, {"reason": str(error)})
        except Exception:
            log.exception("Could not verify %s transaction %s", tx.origin, tx.id)
            if tx.stage not in TERMINAL:
                tx.move(Stage.UNKNOWN, {"reason": "The backend could not verify the result. Inspect the event log before retrying."})
        finally:
            if publish:
                session.publish_state(tx.origin, tx.id)

    def submit(self, session: TrainingSession, intent: Intent, scenario: Scenario = Scenario.NORMAL,
               sandbox: bool = False, *, key: str | None = None):
        if key is not None:
            recipient = "" if intent.operation in {Operation.DEPOSIT, Operation.WITHDRAW} else intent.recipient.lower()
            fingerprint = (intent.mode, intent.operation, units(intent.amount), recipient, intent.label)
            previous = session.submissions.get(key)
            if previous:
                saved, transaction = previous
                if saved != fingerprint:
                    raise SubmissionConflict("This payment ID already belongs to a different payment.")
                return transaction

        # Register the payment and its key without yielding before scheduling its work.
        tx, amount = self.begin(session, intent, scenario, sandbox)
        if key is not None:
            session.submissions[key] = (fingerprint, tx)
        task = asyncio.create_task(self.run(session, tx, amount, intent.recipient, intent.label))
        session.tasks.add(task)
        task.add_done_callback(session.tasks.discard)
        return tx

    async def exercise_payment(self, session: TrainingSession, operation: Operation, amount: str,
                               recipient: str, label: str, actor: str = TRAINER, *,
                               receipt_context: dict[str, str] | None = None):
        intent = Intent(operation=operation, amount=amount, recipient=recipient, label=label)
        tx, parsed = self.begin(session, intent)
        receipt = await self.run(session, tx, parsed, recipient, label, actor, publish=False,
                                 receipt_context=receipt_context)
        if receipt is None:
            reason = tx.events[-1]["payload"].get("reason", "The practice payment was unsuccessful.")
            raise ValueError(reason)
        return receipt

    def lab(self, session: TrainingSession, scenario: Scenario):
        return self.submit(session, Intent(operation=Operation.TRANSFER, amount="5", recipient=GYM), scenario, sandbox=True)

