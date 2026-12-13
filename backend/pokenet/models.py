from enum import StrEnum
import re
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


UNIT = 10**18
ZERO = "0x" + "0" * 40
SIMULATION_CHAIN_ID = 71337
LOCAL_CHAIN_ID = 31337
TRAINING_BANK = "0x" + "0" * 36 + "1003"
MAX_PKC = 1_000_000


class Mode(StrEnum):
    SIMULATION = "simulation"
    LOCAL = "local_evm"


class Operation(StrEnum):
    DEPOSIT = "Deposit"
    WITHDRAW = "Withdrawal"
    TRANSFER = "Wallet transfer"
    INTERNAL = "Internal transfer"
    APPROVAL = "Token approval"


class Scenario(StrEnum):
    NORMAL = "normal"
    NETWORK = "wrong_network"
    SIGNATURE = "invalid_signature"
    FUNDS = "insufficient_funds"
    QUORUM = "no_quorum"
    FORK = "competing_proposals"


class Stage(StrEnum):
    CREATED = "created"
    SIGNED = "signed"
    VALIDATED = "validated"
    POOLED = "pooled"
    PROPAGATED = "propagated"
    SUBMITTED = "submitted"
    INCLUDED = "included"
    CONFIRMED = "confirmed"
    REJECTED = "rejected"
    DROPPED = "dropped"
    REVERTED = "reverted"
    UNKNOWN = "unknown"


TERMINAL = {Stage.CONFIRMED, Stage.REJECTED, Stage.DROPPED, Stage.REVERTED, Stage.UNKNOWN}
TRANSITIONS = {
    Stage.CREATED: {Stage.SIGNED, Stage.VALIDATED, Stage.REJECTED, Stage.UNKNOWN},
    Stage.SIGNED: {Stage.VALIDATED, Stage.REJECTED, Stage.UNKNOWN},
    Stage.VALIDATED: {Stage.POOLED, Stage.SUBMITTED, Stage.REJECTED, Stage.REVERTED, Stage.UNKNOWN},
    Stage.SUBMITTED: {Stage.INCLUDED, Stage.UNKNOWN},
    Stage.POOLED: {Stage.PROPAGATED, Stage.DROPPED, Stage.UNKNOWN},
    Stage.PROPAGATED: {Stage.INCLUDED, Stage.DROPPED, Stage.UNKNOWN},
    Stage.INCLUDED: {Stage.CONFIRMED, Stage.REVERTED, Stage.UNKNOWN},
}


class Intent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: Mode = Mode.SIMULATION
    operation: Operation
    amount: str = Field(max_length=26, pattern=r"^(?:\d+(?:\.\d{0,18})?|\.\d{1,18})$")
    recipient: str = Field(default="", max_length=42)
    label: str | None = Field(default=None, max_length=64)


class LabRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scenario: Scenario = Scenario.NORMAL


class ExerciseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: str = Field(max_length=48)
    choice: str = Field(default="", max_length=64)
    step: int = Field(default=0, ge=0, le=12)


class EventEnvelope(BaseModel):
    seq: int = Field(gt=0)
    time: int
    type: str
    origin: Mode
    transactionId: str | None
    stage: Stage | None
    hash: str | None
    sandbox: bool
    payload: dict[str, Any]
    explanation: str


def units(amount: str) -> int:
    if not re.fullmatch(r"(?:\d+(?:\.\d{0,18})?|\.\d{1,18})", amount):
        raise ValueError("Enter PKC with up to 18 decimal places.")
    whole, _, fraction = amount.partition(".")
    parsed = int(whole or "0") * UNIT + int(fraction.ljust(18, "0") or "0")
    if not 0 < parsed <= MAX_PKC * UNIT:
        raise ValueError("Enter an amount above zero and within the practice supply.")
    return parsed


def decimal(amount: int) -> str:
    whole, fraction = divmod(amount, UNIT)
    return f"{whole}.{fraction:018d}".rstrip("0").rstrip(".")

