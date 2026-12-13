import os
import time
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from pokenet.api import create_app
from pokenet.ethereum import LocalEthereum
from pokenet.ledger import CENTER
from pokenet.models import UNIT
from pokenet.service import Service


@pytest.fixture
def client():
    with TestClient(create_app(Service(delay=0))) as app_client:
        yield app_client


def session(client):
    response = client.post("/api/sessions")
    assert response.status_code == 201
    state = response.json()
    return "/api/sessions/" + state["id"], state


def submit(client, path, intent, key=None):
    return client.post(path + "/transactions", json=intent, headers={"Idempotency-Key": key or uuid4().hex})


def result(client, path, identity):
    for _ in range(300):
        tx = client.get(f"{path}/transactions/{identity}").json()
        if tx["stage"] in {"confirmed", "rejected", "dropped", "reverted", "unknown"}:
            return tx
        time.sleep(.02)
    pytest.fail("Transaction did not reach a terminal stage")


def test_websocket_orders_live_events_and_replays_from_cursor(client):
    path, original = session(client)
    with client.websocket_connect(path + "/stream") as socket:
        reply = submit(client, path, {"operation": "Wallet transfer", "amount": "5", "recipient": CENTER})
        assert reply.status_code == 202
        identity = reply.json()["id"]
        stream = []
        while not stream or stream[-1]["type"] != "ledger.updated":
            stream.append(socket.receive_json())
    assert [event["seq"] for event in stream] == list(range(1, len(stream) + 1))
    assert all(event["origin"] == "simulation" for event in stream)
    assert any(event["type"] == "peer.received" for event in stream)
    assert any(event["type"] == "block.formed" for event in stream)
    with client.websocket_connect(path + "/stream?after=2") as socket:
        assert socket.receive_json() == stream[2]
    tx = result(client, path, identity)
    assert tx["stage"] == "confirmed"
    state = client.get(path).json()
    assert int(state["simulation"]["wallet"]) == int(original["simulation"]["wallet"]) - 5 * UNIT
    assert int(state["simulation"]["supply"]) == int(original["simulation"]["supply"])
    assert tx["receipt"]["origin"] == "simulation"
    assert tx["events"][0]["type"] == "transaction.created"


@pytest.mark.parametrize("scenario,status,text", [
    ("wrong_network", "rejected", "chain ID"),
    ("invalid_signature", "rejected", "signature"),
    ("insufficient_funds", "rejected", "balance"),
    ("no_quorum", "dropped", "quorum"),
])
def test_fault_scenarios_do_not_change_main_ledger(client, scenario, status, text):
    path, original = session(client)
    identity = client.post(path+"/lab", json={"scenario": scenario}).json()["id"]
    tx = result(client, path, identity)
    assert tx["stage"] == status
    assert text in tx["lastEvent"]["payload"]["reason"]
    assert tx["sandbox"] is True
    state = client.get(path).json()
    assert state["simulation"] == original["simulation"]
    assert state["simulatedNetworks"]["relay"]["height"] == 0
    assert state["attempts"][0]["id"] == identity
    assert state["attempts"][0]["stage"] == status
    assert state["attempts"][0]["lastEvent"]["payload"]["reason"] == tx["lastEvent"]["payload"]["reason"]


def test_explorer_lists_campaign_and_relay_blocks_with_transaction_links(client):
    path, original = session(client)
    assert original["recommendation"]["lesson"] == "safety"
    payment_id = submit(client, path, {"operation": "Deposit", "amount": "5"}).json()["id"]
    relay_id = client.post(path + "/lab", json={"scenario": "normal"}).json()["id"]
    payment, relay = [result(client, path, identity) for identity in (payment_id, relay_id)]
    state = client.get(path).json()
    networks = state["simulatedNetworks"]
    assert networks["chainId"] == 71337
    for name, transaction in (("campaign", payment), ("relay", relay)):
        assert networks[name]["height"] == 1
        block = networks[name]["blocks"][0]
        assert block["transactions"] == [{"hash": transaction["hash"], "id": transaction["id"]}]
        assert block["quorum"] == 3
        assert len(block["voters"]) >= block["quorum"]


def test_competing_proposals_publish_one_committed_branch(client):
    path, original = session(client)
    identity = client.post(path + "/lab", json={"scenario": "competing_proposals"}).json()["id"]
    tx = result(client, path, identity)
    assert tx["stage"] == "confirmed"
    branches = next(event["payload"] for event in tx["events"] if event["type"] == "consensus.branches")
    accepted, competing = branches["accepted"], branches["competing"]
    assert accepted["parentHash"] == competing["parentHash"]
    assert accepted["hash"] != competing["hash"]
    assert len(accepted["voters"]) == accepted["quorum"] == 3
    assert len(competing["voters"]) == 1
    view = client.get(path).json()
    assert view["simulatedNetworks"]["relay"]["blocks"][0]["hash"] == accepted["hash"]
    assert view["simulation"] == original["simulation"]


def test_api_rejects_bad_intents_and_isolates_sessions(client):
    path, original = session(client)
    other, _ = session(client)
    assert client.post(path+"/preview", json={"operation":"Wallet transfer", "amount":"2", "recipient":"invalid"}).status_code == 422
    assert submit(client, path, {"operation":"Deposit","amount":"0"}).status_code == 422
    assert submit(client, path, {"operation":"Token approval","amount":"1"}).status_code == 422
    assert submit(client, path, {"mode":"local_evm","operation":"Deposit","amount":"2"}).status_code == 409
    payload = {"operation":"Deposit","amount":"1000"}
    first = submit(client, path, payload).json()
    second = submit(client, path, payload).json()
    assert {result(client,path,item["id"])["stage"] for item in (first,second)} == {"confirmed","rejected"}
    assert client.get(other+"/transactions/"+first["id"]).status_code == 404
    assert client.get(other).json()["simulation"] == original["simulation"]


def test_retried_payment_uses_one_transaction_and_one_debit(client):
    path, original = session(client)
    key = uuid4().hex
    intent = {"operation": "Deposit", "amount": "1"}
    assert client.post(path + "/transactions", json=intent).status_code == 422
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: submit(client, path, intent, key), range(4)))
    assert all(response.status_code == 202 for response in responses)
    ids = {response.json()["id"] for response in responses}
    assert len(ids) == 1
    identifier = ids.pop()
    assert result(client, path, identifier)["stage"] == "confirmed"

    replay = submit(client, path, {**intent, "amount": "1.000"}, key)
    assert replay.json()["id"] == identifier
    assert replay.json()["stage"] == "confirmed"
    assert submit(client, path, {**intent, "amount": "2"}, key).status_code == 409
    assert submit(client, path, {**intent, "operation": "Withdrawal"}, key).status_code == 409
    assert sum(event["type"] == "transaction.created" for event in client.get(path + "/events").json()) == 1
    assert int(client.get(path).json()["simulation"]["wallet"]) == int(original["simulation"]["wallet"]) - UNIT

    new_payment = submit(client, path, intent).json()
    assert new_payment["id"] != identifier
    assert result(client, path, new_payment["id"])["stage"] == "confirmed"
    assert int(client.get(path).json()["simulation"]["wallet"]) == int(original["simulation"]["wallet"]) - 2 * UNIT

    other_path, _ = session(client)
    assert submit(client, other_path, intent, key).json()["id"] != identifier


def test_education_validates_review_and_rule_based_progress(client):
    path, _ = session(client)
    def exercise(action, choice, step=0):
        return client.post(path+"/exercises", json={"action":action,"choice":choice,"step":step})
    assert exercise("outpost_pay","wallet").status_code == 409
    assert not exercise("safety","match").json()["correct"]
    for step, choice in enumerate(("address","network","amount","fee","match")):
        assert exercise("safety",choice,step).json()["correct"]
    assert exercise("outpost_check","correct").json()["correct"]
    paid = exercise("outpost_pay","vault").json()
    assert paid["receipt"]["status"] == "Confirmed"
    assert paid["state"]["recommendation"]["method"] == "rules"
    assert exercise("outpost_pay","vault").status_code == 409
    assert exercise("approval","15").json()["allowance"] == 15
    assert exercise("approval","deposit").json()["allowance"] == 5
    assert exercise("approval","revoke").json()["allowance"] == 0


def test_invoice_and_refund_publish_complete_replay_receipts(client):
    path, original = session(client)

    def exercise(action, choice):
        response = client.post(path + "/exercises", json={"action": action, "choice": choice})
        assert response.status_code == 200, response.text
        return response.json()

    exercise("invoice", "request")
    partial = exercise("invoice", "collect")["receipt"]
    assert not exercise("invoice", "paid_in_full")["correct"]
    exercise("invoice", "reconcile")
    final = exercise("invoice", "collect")["receipt"]
    assert exercise("invoice", "reconcile")["state"]["demo"]["training"]["invoice"] == "closed"
    overpayment = exercise("refund", "receive")["receipt"]
    assert exercise("refund", "review")["correct"]
    refunded = exercise("refund", "return")
    assert refunded["receipt"]["relatedHash"] == overpayment["hash"]
    assert int(refunded["state"]["simulation"]["wallet"]) == int(original["simulation"]["wallet"]) + 40 * UNIT
    for receipt in (partial, final, refunded["receipt"]):
        replay = client.get(f'{path}/transactions/{receipt["id"]}').json()
        assert replay["events"][-1]["payload"]["receipt"] == receipt


@pytest.mark.skipif(os.getenv("POKENET_TEST_LOCAL") != "1", reason="requires the deployed disposable Hardhat chain")
def test_real_hardhat_receipt_is_labeled_separately(client):
    path, _ = session(client)
    response = client.post(path+"/local/connect")
    assert response.status_code == 200
    local = response.json()["local"]
    to = next(account for account in local["accounts"] if account != local["address"])
    intent = {"mode":"local_evm","operation":"Wallet transfer","amount":"2","recipient":to}
    assert int(client.post(path+"/local/estimate", json=intent).json()["feeWei"]) > 0
    key = uuid4().hex
    tx = result(client,path,submit(client, path, intent, key).json()["id"])
    assert tx["stage"] == "confirmed", tx
    assert tx["origin"] == "local_evm"
    assert all(event["origin"] == "local_evm" for event in tx["events"])
    assert tx["receipt"]["proof"]["status"] == 1
    assert tx["receipt"]["contractEvent"]["name"] == "Transfer"
    assert int(tx["receipt"]["proof"]["feeWei"]) > 0
    assert client.get(path+"/local/receipts/"+tx["hash"]).json() == tx["receipt"]["proof"]
    retried = submit(client, path, intent, key).json()
    assert retried["id"] == tx["id"] and retried["hash"] == tx["hash"]
    assert len(client.get(path).json()["localHistory"]) == 1

    before = client.get(path).json()["local"]["snapshot"]
    amount = str(int(before["allowance"]) // UNIT + 3)
    deposit = {"mode": "local_evm", "operation": "Deposit", "amount": amount}
    estimate_path = path + "/local/estimate"
    quote = client.post(estimate_path, json=deposit).json()
    assert quote["action"] == "Token approval" and quote["recipient"] == local["bank"]
    assert int(quote["feeWei"]) > 0

    blocked = result(client, path, submit(client, path, deposit).json()["id"])
    assert blocked["stage"] == "rejected" and blocked["hash"] is None
    assert client.post(path + "/local/connect").json()["local"]["snapshot"] == before

    approval = {**deposit, "operation": "Token approval", "recipient": quote["recipient"]}
    key = uuid4().hex
    approved = result(client, path, submit(client, path, approval, key).json()["id"])
    assert approved["stage"] == "confirmed", approved
    assert approved["receipt"]["contractEvent"]["name"] == "Approval"
    assert submit(client, path, approval, key).json()["hash"] == approved["hash"]
    approved_state = client.get(path).json()["local"]["snapshot"]
    assert approved_state["wallet"] == before["wallet"]
    assert approved_state["deposited"] == before["deposited"]
    assert int(approved_state["allowance"]) == int(amount) * UNIT
    assert approved_state["block"] == before["block"] + 1

    quote = client.post(estimate_path, json=deposit).json()
    assert quote["action"] == "Deposit" and int(quote["feeWei"]) > 0
    deposited = result(client, path, submit(client, path, deposit).json()["id"])
    assert deposited["stage"] == "confirmed", deposited
    assert deposited["receipt"]["contractEvent"]["name"] == "Deposited"
    final = client.get(path).json()["local"]["snapshot"]
    assert int(final["deposited"]) == int(before["deposited"]) + int(amount) * UNIT
    assert int(final["wallet"]) == int(before["wallet"]) - int(amount) * UNIT
    assert final["allowance"] == "0"

    for operation, amount, expected in (("Internal transfer", "1", "InternalTransfer"),
                                        ("Withdrawal", "2", "Withdrawn")):
        intent = {"mode": "local_evm", "operation": operation, "amount": amount, "recipient": to}
        quote = client.post(estimate_path, json=intent).json()
        assert quote["action"] == operation and int(quote["feeWei"]) > 0
        tx = result(client, path, submit(client, path, intent).json()["id"])
        assert tx["stage"] == "confirmed", tx
        assert tx["receipt"]["contractEvent"]["name"] == expected


@pytest.mark.skipif(os.getenv("POKENET_TEST_LOCAL") != "1", reason="requires the deployed disposable Hardhat chain")
def test_verified_hardhat_receipt_survives_balance_refresh_failure(client, monkeypatch):
    path, _ = session(client)
    other, _ = session(client)
    initial = client.post(path + "/local/connect").json()["local"]
    client.post(other + "/local/connect")
    target = next(address for address in initial["accounts"] if address != initial["address"])
    intent = {"mode": "local_evm", "operation": "Wallet transfer", "amount": "1", "recipient": target}

    def broken_refresh(_):
        raise OSError("Snapshot unavailable")

    with monkeypatch.context() as patch:
        patch.setattr(LocalEthereum, "state", broken_refresh)
        tx = result(client, path, submit(client, path, intent).json()["id"])
    assert tx["stage"] == "confirmed"
    assert tx["receipt"]["proof"]["status"] == 1
    for prefix in (path, other):
        stale = client.get(prefix).json()
        assert stale["localBalancesStale"] is True
        assert stale["local"]["snapshot"] == initial["snapshot"]
        refreshed = client.post(prefix + "/local/connect").json()
        assert refreshed["localBalancesStale"] is False
        assert int(refreshed["local"]["snapshot"]["wallet"]) == int(initial["snapshot"]["wallet"]) - UNIT

