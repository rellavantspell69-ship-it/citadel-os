from dataclasses import dataclass, field
import json

from eth_account import Account
from eth_account.messages import encode_defunct
from web3 import Web3


def digest_of(value: dict) -> bytes:
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
    return Web3.keccak(encoded)


def hex_value(value: bytes) -> str:
    return "0x" + value.hex().removeprefix("0x")


class SimulationKeys:
    def __init__(self):
        self._accounts = {}

    def sign(self, actor: str, payload: dict) -> tuple[bytes, bytes, str]:
        if actor not in self._accounts:
            self._accounts[actor] = Account.create()
        account = self._accounts[actor]
        digest = digest_of(payload)
        signature = account.sign_message(encode_defunct(primitive=digest)).signature
        return digest, signature, account.address

    def verify(self, actor: str, payload: dict, signature: bytes) -> bool:
        try:
            recovered = Account.recover_message(encode_defunct(primitive=digest_of(payload)), signature=signature)
            return recovered == self._accounts[actor].address
        except (ValueError, KeyError):
            return False


class Mempool:
    def __init__(self):
        self.pending: dict[str, dict] = {}

    def add(self, tx_hash: str, payload: dict) -> None:
        if tx_hash in self.pending:
            raise ValueError("The transaction is already pending.")
        self.pending[tx_hash] = payload

    def remove(self, tx_hash: str) -> None:
        self.pending.pop(tx_hash, None)


@dataclass
class Peer:
    name: str
    links: tuple[str, ...]
    seen: set[str] = field(default_factory=set)


class PeerNetwork:
    def __init__(self):
        self.peers = {
            "gateway": Peer("gateway", ("north", "south")),
            "north": Peer("north", ("east",)),
            "south": Peer("south", ("east",)),
            "east": Peer("east", ()),
        }

    def propagate(self, tx_hash: str, offline: set[str]):
        queue = [("wallet", "gateway")]
        while queue:
            sender, name = queue.pop(0)
            peer = self.peers[name]
            if name in offline or tx_hash in peer.seen:
                continue
            peer.seen.add(tx_hash)
            yield sender, name
            queue.extend((name, adjacent) for adjacent in peer.links)

    def voters(self, tx_hash: str) -> list[str]:
        return [peer.name for peer in self.peers.values() if tx_hash in peer.seen]


class Consensus:
    def __init__(self, peer_count: int):
        self.quorum = (peer_count * 2 + 2) // 3
        self.blocks: list[dict] = []

    def candidate(self, tx_hash: str, voters: list[str]) -> dict | None:
        if len(voters) < self.quorum:
            return None
        return self.proposal(tx_hash, voters)

    def proposal(self, tx_hash: str, voters: list[str]) -> dict:
        block = {
            "height": len(self.blocks) + 1,
            "parentHash": self.blocks[-1]["hash"] if self.blocks else hex_value(bytes(32)),
            "transactions": [tx_hash], "voters": voters, "quorum": self.quorum,
        }
        return {**block, "hash": hex_value(digest_of(block))}

