from .ledger import LAB, OUTPOST, TRAINER, now
from .models import ExerciseRequest, Mode, Operation, UNIT
from .service import Service, TrainingSession

SAFETY = [
    ("address", "Compare the complete address with the one supplied by the recipient."),
    ("network", "The signed transaction must target the network named in the payment instructions."),
    ("amount", "The draft sends 250 PKC, while the invoice asks for 25 PKC."),
    ("fee", "The current estimate exceeds the expected fee. Review it before proceeding."),
    ("match", "The draft matches the training invoice. Review the final wallet details before confirming."),
]


def answer(correct: bool, feedback: str, **details) -> dict:
    return {"correct": correct, "feedback": feedback, **details}


def approval_lesson(session: TrainingSession, choice: str) -> dict:
    phase = session.lesson.get("approval", "request")
    correct = True
    if choice == "start":
        phase, feedback = "request", ""
    elif phase == "request" and choice == "15":
        phase, feedback = "approved", "The allowance is 15 PKC. Approval leaves the wallet balance unchanged."
    elif phase == "request":
        correct, feedback = False, "The request calls for permission to move up to 15 PKC."
    elif phase == "approved" and choice == "deposit":
        phase, feedback = "spent", "A 10 PKC deposit used part of the allowance. The spender can still move 5 PKC."
    elif phase == "spent" and choice == "revoke":
        phase, feedback = "revoked", "The allowance is zero. The completed deposit remains recorded."
        session.sim.ledger.training.setdefault("approval", now())
    elif phase == "spent":
        correct, feedback = False, "Leaving the permission in place keeps 5 PKC available to that spender."
    else:
        raise ValueError("That action is unavailable at the current approval step.")
    session.lesson["approval"] = phase
    return answer(correct, feedback, phase=phase, allowance={"approved": 15, "spent": 5}.get(phase, 0),
                  wallet=15 if phase in {"spent", "revoked"} else 25)


async def exercise(service: Service, session: TrainingSession, request: ExerciseRequest) -> dict:
    async with session.exercise_lock:
        result = await _apply(service, session, request)
        session.publish_state(Mode.SIMULATION)
        return {**result, "state": session.view()}


async def _apply(service: Service, session: TrainingSession, request: ExerciseRequest) -> dict:
    ledger = session.sim.ledger
    training = ledger.training
    action, choice = request.action, request.choice

    if action in {"explorer", "scholar"}:
        training.setdefault(action, now())
        return answer(True, "Explorer activity recorded.")

    if action == "starter":
        if choice not in {"0", "1", "2"} or ledger.starter != -1:
            raise ValueError("Choose one reference instrument for this training session.")
        ledger.starter = int(choice)
        return answer(True, "Reference instrument registered.")

    if action == "safety":
        if request.step >= len(SAFETY):
            raise ValueError("Unknown safety check.")
        expected, message = SAFETY[request.step]
        if choice != expected:
            return answer(False, "Compare every detail in the expected and draft columns.")
        credits = session.lesson.setdefault("safety", set())
        credits.add(request.step)
        if len(credits) == len(SAFETY):
            training.setdefault("safety", now())
        return answer(True, message, complete=len(credits) == len(SAFETY))

    if action == "approval":
        return approval_lesson(session, choice)

    if action == "record":
        correct = choice == "confirmed_demo"
        if correct:
            training.setdefault("record", now())
        messages = {
            "confirmed_demo": "The network and confirmed status agree with the training receipt.",
            "pending": "A pending record does not prove that the payment completed.",
            "wrong_network": "This record comes from a different network.",
        }
        if choice not in messages:
            raise ValueError("Select an explorer result.")
        return answer(correct, messages[choice])

    if action == "outpost_check":
        correct = choice == "correct"
        if correct:
            session.lesson["outpost"] = True
        return answer(correct, "The directory confirms the corrected recipient." if correct else
                      "One character in the middle of the request differs from the directory.")

    if action == "outpost_pay":
        if "outpost" in training or not session.lesson.get("outpost"):
            raise ValueError("Verify the corrected invoice before submitting a single payment.")
        source = {"wallet": Operation.TRANSFER, "vault": Operation.INTERNAL}.get(choice)
        if not source:
            raise ValueError("Select a wallet or vault balance.")
        receipt = await service.exercise_payment(session, source, "25", OUTPOST, "Ranger Outpost supplies")
        training["outpost"] = now()
        return answer(True, "The outpost received 25 PKC. The mission budget has 55 PKC remaining.", receipt=receipt)

    if action == "invoice":
        stage = training.get("invoice")
        if choice == "request" and stage is None:
            training["invoice"] = "open"
            return answer(True, "The Research Lab owes 40 practice PKC.")
        if choice == "paid_in_full" and stage == "partial":
            return answer(False, "The ledger shows 30 PKC received against a 40 PKC invoice.")
        if choice == "reconcile" and stage == "partial":
            training["invoice"] = "partial-verified"
            return answer(True, "10 PKC remains outstanding.")
        if choice == "reconcile" and stage == "paid":
            training.update(invoice="closed", invoiceClosed=now())
            return answer(True, "Both payments match the invoice. It is now settled.")
        if choice == "collect" and stage in {"open", "partial-verified"}:
            first = stage == "open"
            receipt = await service.exercise_payment(session, Operation.TRANSFER, "30" if first else "10",
                                                     TRAINER, "Research Lab invoice · " + ("first payment" if first else "final payment"), LAB,
                                                     receipt_context={"invoiceId": "research-field-notes"})
            training["invoice"] = "partial" if first else "paid"
            return answer(True, "The incoming transfer is recorded.", receipt=receipt)
        raise ValueError("That action is unavailable for the current invoice.")

    if action == "refund":
        if training.get("invoice") != "closed" or training.get("refund"):
            raise ValueError("A settled invoice and an outstanding overpayment are required.")
        original = training.get("overpayment")
        if choice == "receive" and not original:
            receipt = await service.exercise_payment(session, Operation.TRANSFER, "5", TRAINER, "Research Lab overpayment", LAB)
            training["overpayment"] = receipt["hash"]
            return answer(True, "The extra 5 PKC is recorded separately.", receipt=receipt)
        if original and choice in {"review", "all"}:
            correct = choice == "review"
            if correct:
                session.lesson["refund"] = True
            return answer(correct, "The verified refund is 5 PKC to the Research Lab." if correct else
                          "The settled invoice stays closed. Only the extra 5 PKC is due back.")
        if original and choice == "return" and session.lesson.get("refund"):
            receipt = await service.exercise_payment(session, Operation.TRANSFER, "5", LAB, "Research Lab refund",
                                                     receipt_context={"relatedHash": original})
            training["refund"] = now()
            return answer(True, "The refund is recorded separately and links to the original payment.", receipt=receipt)
        raise ValueError("Review the recorded overpayment before submitting the refund.")

    if action == "tutorial":
        phase = session.lesson.get("tutorial", False)
        if choice == "reset":
            phase = False
        elif choice == "deposit" and not phase:
            phase = True
        elif choice == "withdraw" and phase:
            phase = False
        else:
            raise ValueError("Choose an available tutorial action.")
        session.lesson["tutorial"] = phase
        return answer(True, "The tutorial balances have been updated.", wallet=50 if phase else 100, vault=50 if phase else 0)

    raise ValueError("Unknown lesson action.")

