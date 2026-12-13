from dataclasses import dataclass, field
import time

from web3 import Web3

from .models import TRAINING_BANK, UNIT, ZERO, Operation, decimal

TRAINER = "0x" + "0" * 36 + "1001"
CENTER = "0x" + "0" * 36 + "1002"
GYM = "0x" + "0" * 36 + "1004"
LAB = "0x" + "0" * 36 + "1005"
OUTPOST = "0x" + "0" * 36 + "1007"


def now() -> int:
    return time.time_ns() // 1_000_000


def resolve_recipient(operation: Operation, recipient: str, actor: str, bank: str) -> str:
    if operation == Operation.DEPOSIT:
        return bank
    if operation == Operation.WITHDRAW:
        return actor
    if not Web3.is_address(recipient):
        raise ValueError("Enter a valid recipient address.")
    recipient = recipient.lower()
    if recipient in {ZERO, bank.lower()}:
        raise ValueError("Use a trainer address as the recipient.")
    if operation == Operation.INTERNAL and recipient == actor.lower():
        raise ValueError("Choose a different trainer for an internal transfer.")
    return recipient


@dataclass
class Ledger:
    wallet: dict[str, int] = field(default_factory=lambda: {TRAINER: 1250 * UNIT, CENTER: 600 * UNIT, LAB: 45 * UNIT})
    vault: dict[str, int] = field(default_factory=lambda: {TRAINER: 350 * UNIT, CENTER: 620 * UNIT, GYM: 185 * UNIT, LAB: 1140 * UNIT})
    history: list[dict] = field(default_factory=list)
    training: dict = field(default_factory=dict)
    created: int = field(default_factory=now)
    starter: int = -1

    def __post_init__(self):
        if self.history:
            return
        for identifier, operation, value, recipient, offset in (
            ("003", Operation.TRANSFER, 50, CENTER, 3600000),
            ("002", Operation.DEPOSIT, 100, TRAINING_BANK, 86400000),
            ("001", Operation.DEPOSIT, 250, TRAINING_BANK, 345600000),
        ):
            self.history.append({"id": "seed-" + identifier, "hash": "demo-seed-" + identifier,
                                 "type": operation, "amount": str(value * UNIT), "from": TRAINER,
                                 "to": recipient, "time": self.created - offset,
                                 "status": "Confirmed", "origin": "simulation", "label": "Sample opening history"})

    def balance(self, operation: Operation, actor: str) -> int:
        balances = self.vault if operation in {Operation.WITHDRAW, Operation.INTERNAL} else self.wallet
        return balances.get(actor, 0)

    def validate(self, operation: Operation, actor: str, amount: int) -> None:
        if amount <= 0 or self.balance(operation, actor) < amount:
            raise ValueError("The source balance is too low for this training transfer.")

    def apply(self, operation: Operation, actor: str, recipient: str, amount: int, tx_id: str, digest: str, label: str | None) -> dict:
        self.validate(operation, actor, amount)
        source = self.vault if operation in {Operation.WITHDRAW, Operation.INTERNAL} else self.wallet
        target = self.vault if operation in {Operation.DEPOSIT, Operation.INTERNAL} else self.wallet
        target_account = actor if operation in {Operation.DEPOSIT, Operation.WITHDRAW} else recipient
        source[actor] = source.get(actor, 0) - amount
        target[target_account] = target.get(target_account, 0) + amount
        activity = {
            "id": tx_id, "hash": digest, "type": operation.value, "amount": str(amount),
            "from": TRAINING_BANK if operation == Operation.WITHDRAW else actor, "to": recipient,
            "time": now(), "status": "Confirmed", "origin": "simulation", "label": label,
            "sourceBalance": str(source[actor]), "destinationBalance": str(target[target_account]),
        }
        if operation in {Operation.TRANSFER, Operation.INTERNAL} and actor == TRAINER:
            activity["approval"] = {"to": recipient, "amount": decimal(amount), "type": operation.value}
        if actor == TRAINER or recipient == TRAINER:
            self.history.insert(0, activity)
        return activity

    def profile(self) -> dict:
        awards = {"safety": 25, "relay": 25, "outpost": 50, "invoiceClosed": 50, "refund": 50, "approval": 25, "record": 25}
        return {
            "version": 4, "training": dict(self.training), "history": list(self.history),
            "xp": sum(points for objective, points in awards.items() if self.training.get(objective)),
            "wallet": str(self.wallet[TRAINER]), "deposited": str(self.vault[TRAINER]),
            "peerWallet": {key: str(value) for key, value in self.wallet.items() if key != TRAINER},
            "peerVault": {key: str(value) for key, value in self.vault.items() if key != TRAINER},
            "created": self.created, "starter": self.starter,
        }

    def snapshot(self, blocks: int) -> dict:
        deposits = sum(self.vault.values())
        return {
            "wallet": str(self.wallet[TRAINER]), "deposited": str(self.vault[TRAINER]),
            "total": str(deposits), "reserves": str(deposits), "allowance": "0",
            "supply": str(sum(self.wallet.values()) + deposits), "block": blocks, "solvent": True,
        }

