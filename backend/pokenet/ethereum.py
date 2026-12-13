import asyncio
import json
import logging
from pathlib import Path

from web3 import Web3
from web3.exceptions import MismatchedABI

from .ledger import now, resolve_recipient
from .models import LOCAL_CHAIN_ID, Operation, Stage, decimal

ROOT = Path(__file__).resolve().parents[2]
log = logging.getLogger(__name__)


class LocalEthereum:
    """Uses only the isolated Hardhat RPC and its disposable unlocked accounts."""

    def __init__(self, root: Path = ROOT):
        self.root = root
        self.w3 = Web3(Web3.HTTPProvider("http://127.0.0.1:8545", request_kwargs={"timeout": 4}))
        self.lock = asyncio.Lock()

    def _contract(self, name: str, address: str):
        path = self.root / "artifacts" / "contracts" / (name + ".sol") / (name + ".json")
        abi = json.loads(path.read_text(encoding="utf-8"))["abi"]
        return self.w3.eth.contract(address=Web3.to_checksum_address(address), abi=abi)

    def deployment(self):
        manifest = json.loads((self.root / ".local-runtime" / "local-deployment.json").read_text(encoding="utf-8"))
        if self.w3.eth.chain_id != LOCAL_CHAIN_ID or manifest["chainId"] != LOCAL_CHAIN_ID:
            raise ValueError("Hardhat chain 31337 is required.")
        bank = self._contract("PokeBank", manifest["bank"])
        token = self._contract("PokeCoin", manifest["token"])
        receipt = self.w3.eth.get_transaction_receipt(manifest["bankDeploymentHash"])
        if (
            receipt.contractAddress != bank.address
            or Web3.to_hex(receipt.blockHash).lower() != manifest["bankBlockHash"].lower()
            or not self.w3.eth.get_code(token.address)
            or bank.functions.token().call() != token.address
        ):
            raise ValueError("The deployment does not match the current Hardhat node.")
        sender = Web3.to_checksum_address(manifest["trainingAccount"])
        if sender not in self.w3.eth.accounts:
            raise ValueError("The disposable training account is unavailable.")
        return manifest, sender, token, bank

    def _balances(self, sender, token, bank, block: int) -> dict:
        def call(function):
            return function.call(block_identifier=block)
        return {
            "wallet": str(call(token.functions.balanceOf(sender))),
            "deposited": str(call(bank.functions.deposits(sender))),
            "total": str(call(bank.functions.totalDeposits())),
            "reserves": str(call(bank.functions.getBankReserves())),
            "allowance": str(call(token.functions.allowance(sender, bank.address))),
            "supply": str(call(token.functions.totalSupply())), "block": block,
            "solvent": call(bank.functions.isSolvent()),
        }

    def state(self) -> dict:
        manifest, sender, token, bank = self.deployment()
        block = self.w3.eth.block_number
        return {
            "address": sender, "bank": bank.address, "token": token.address,
            "chainId": LOCAL_CHAIN_ID, "accounts": self.w3.eth.accounts,
            "snapshot": self._balances(sender, token, bank, block),
            "deployment": manifest["bankBlockHash"],
        }

    def _prepare(self, operation: Operation, amount: int, recipient: str):
        _, sender, token, bank = self.deployment()
        target = bank.address if operation == Operation.APPROVAL else Web3.to_checksum_address(
            resolve_recipient(operation, recipient, sender, bank.address))
        if operation == Operation.APPROVAL and recipient and recipient.lower() != target.lower():
            raise ValueError("The reviewed vault address does not match this deployment.")
        if operation in {Operation.TRANSFER, Operation.INTERNAL} and target not in self.w3.eth.accounts:
            raise ValueError("Choose a disposable recipient from this Hardhat node.")
        if operation in {Operation.WITHDRAW, Operation.INTERNAL}:
            balance = bank.functions.deposits(sender).call()
        else:
            balance = token.functions.balanceOf(sender).call()
        if balance < amount:
            raise ValueError("The source balance is too low.")
        methods = {
            Operation.DEPOSIT: lambda: bank.functions.deposit(amount),
            Operation.WITHDRAW: lambda: bank.functions.withdraw(amount),
            Operation.TRANSFER: lambda: token.functions.transfer(target, amount),
            Operation.APPROVAL: lambda: token.functions.approve(bank.address, amount),
            Operation.INTERNAL: lambda: bank.functions.transferInternal(target, amount),
        }
        return sender, target, token, bank, methods[operation]()

    def estimate(self, operation: Operation, amount: int, recipient: str) -> dict:
        sender, target, token, bank, function = self._prepare(operation, amount, recipient)
        allowance = token.functions.allowance(sender, bank.address).call() if operation in {
            Operation.APPROVAL, Operation.DEPOSIT} else None
        action = operation
        if operation == Operation.DEPOSIT and allowance < amount:
            action = Operation.APPROVAL
            function = token.functions.approve(bank.address, amount)
        return {"action": action, "recipient": target,
                "allowance": str(allowance) if allowance is not None else None,
                "feeWei": str(function.estimate_gas({"from": sender}) * self.w3.eth.gas_price)}

    def receipt(self, tx_hash: str) -> dict:
        self.deployment()
        receipt = self.w3.eth.get_transaction_receipt(tx_hash)
        return self.describe_receipt(receipt)

    @staticmethod
    def describe_receipt(receipt) -> dict:
        return {
            "hash": Web3.to_hex(receipt.transactionHash), "block": receipt.blockNumber,
            "blockHash": Web3.to_hex(receipt.blockHash), "status": receipt.status,
            "feeWei": str(receipt.gasUsed * receipt.effectiveGasPrice), "gasUsed": receipt.gasUsed,
        }

    async def execute(self, tx, operation: Operation, amount: int, recipient: str, label: str | None):
        async with self.lock:
            sender, target, token, bank, function = await asyncio.to_thread(self._prepare, operation, amount, recipient)
            tx.move(Stage.VALIDATED, {"valid": True, "chainId": LOCAL_CHAIN_ID, "recipient": target})
            if operation in {Operation.APPROVAL, Operation.DEPOSIT}:
                allowance = await asyncio.to_thread(token.functions.allowance(sender, bank.address).call)
                if operation == Operation.DEPOSIT and allowance < amount:
                    tx.move(Stage.REJECTED, {"reason": "The vault allowance is too low. Review an approval first."})
                    return None
                if operation == Operation.APPROVAL and allowance >= amount:
                    tx.move(Stage.REJECTED, {"reason": "The current allowance already covers this deposit. Review the deposit again."})
                    return None
            submitted = await asyncio.to_thread(function.transact, {"from": sender})
            tx.hash = Web3.to_hex(submitted)
            tx.move(Stage.SUBMITTED, {"hash": tx.hash})
            receipt = await asyncio.to_thread(self.w3.eth.wait_for_transaction_receipt, submitted, 20)
            proof = self.describe_receipt(receipt)
            tx.move(Stage.INCLUDED, {"receipt": proof})
            if receipt.status != 1:
                tx.move(Stage.REVERTED, {"reason": "The local contract reverted.", "receipt": proof})
                return None

            event = {
                Operation.DEPOSIT: lambda: bank.events.Deposited(),
                Operation.WITHDRAW: lambda: bank.events.Withdrawn(),
                Operation.TRANSFER: lambda: token.events.Transfer(),
                Operation.APPROVAL: lambda: token.events.Approval(),
                Operation.INTERNAL: lambda: bank.events.InternalTransfer(),
            }[operation]()
            expected_contract = token.address if operation in {Operation.TRANSFER, Operation.APPROVAL} else bank.address
            matched = None
            for receipt_log in receipt.logs:
                if receipt_log.address != expected_contract:
                    continue
                try:
                    decoded = event.process_log(receipt_log)
                except MismatchedABI:
                    continue
                args = decoded.args
                if operation == Operation.APPROVAL:
                    actual_sender, actual_recipient = args["owner"], args["spender"]
                else:
                    actual_sender = args.get("from", args.get("sender", args.get("trainer")))
                    actual_recipient = args.get("to", args.get("receiver", args.get("trainer")))
                if (actual_sender == sender and actual_recipient == (sender if operation == Operation.DEPOSIT else target)
                        and args.get("amount", args.get("value")) == amount):
                    matched = {"name": decoded.event, "address": decoded.address, "logIndex": decoded.logIndex}
                    break
            if matched is None:
                tx.move(Stage.UNKNOWN, {"reason": "The receipt did not contain the expected contract event.", "receipt": proof})
                return None

            activity = {
                "id": tx.id, "hash": tx.hash, "type": operation.value, "amount": str(amount), "from": bank.address if operation == Operation.WITHDRAW else sender,
                "to": target, "time": now(), "status": "Confirmed", "origin": "local_evm", "label": label,
                "approval": {"to": target, "amount": decimal(amount), "type": operation.value}, "proof": proof,
                "contractEvent": matched,
            }
            try:
                tx.local_state = await asyncio.to_thread(self.state)
            except Exception:
                log.warning("Confirmed Hardhat transaction %s; balance refresh failed", tx.hash, exc_info=True)
            tx.move(Stage.CONFIRMED, {"receipt": activity, "chainId": LOCAL_CHAIN_ID})
            return activity

