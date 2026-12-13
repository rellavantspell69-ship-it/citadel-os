from pokenet.network import Consensus, Mempool, PeerNetwork, SimulationKeys, digest_of, hex_value
from pokenet.models import Stage
from pokenet.service import EventLog, Transaction
from pokenet.models import Mode, Operation

import pytest


def test_signature_is_bound_to_actor_and_canonical_contents():
    keys = SimulationKeys()
    payload = {"amount":"10", "nonce":1, "network":71337}
    digest, signature, signer = keys.sign("trainer", payload)
    assert len(digest) == 32
    assert signer.startswith("0x")
    assert digest == digest_of({"network":71337,"nonce":1,"amount":"10"})
    assert keys.verify("trainer", payload, signature)
    assert not keys.verify("trainer", {**payload,"amount":"11"}, signature)
    assert not keys.verify("another", payload, signature)


def test_quorum_and_parent_hash():
    peers = PeerNetwork()
    consensus = Consensus(len(peers.peers))
    first = hex_value(digest_of({"tx":1}))
    assert list(peers.propagate(first, {"north","south","east"})) == [("wallet","gateway")]
    assert consensus.candidate(first, peers.voters(first)) is None
    second = hex_value(digest_of({"tx":2}))
    assert len(list(peers.propagate(second, set()))) == 4
    block = consensus.candidate(second, peers.voters(second))
    assert block["quorum"] == 3
    consensus.blocks.append(block)
    assert consensus.candidate(first, peers.voters(second))["parentHash"] == block["hash"]


def test_mempool_deduplicates_and_state_machine_cannot_skip_validation():
    pool = Mempool()
    pool.add("hash", {"amount":"1"})
    with pytest.raises(ValueError):
        pool.add("hash", {"amount":"1"})
    pool.remove("hash")
    assert pool.pending == {}
    tx = Transaction(EventLog(), Mode.SIMULATION, Operation.DEPOSIT)
    with pytest.raises(RuntimeError):
        tx.move(Stage.CONFIRMED, {"receipt": {}})

