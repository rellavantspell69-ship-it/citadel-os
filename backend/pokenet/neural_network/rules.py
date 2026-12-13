def recommend(training: dict) -> dict[str, str]:
    lessons = (
        ("safety", "Spot the mistake", "Practice checking a full address before a transfer."),
        ("outpost", "Ranger Outpost", "Apply those checks to an invoice and review its receipt."),
        ("relay", "Relay Station", "Follow validation, propagation and block inclusion."),
        ("invoiceClosed", "Research Lab invoice", "Compare partial payments against the agreed amount."),
        ("refund", "Research Lab refund", "Return the separate overpayment and link its receipt."),
        ("approval", "Vault approval", "Practice checking the scope of an ERC-20 allowance."),
        ("record", "Explorer Desk", "Verify the network and receipt status together."),
    )
    for key, title, reason in lessons:
        if not training.get(key):
            return {"method": "rules", "lesson": key, "objective": title, "reason": reason}
    return {"method": "rules", "lesson": "replay", "objective": "Replay a failed transaction",
            "reason": "Compare rejection and dropped transactions with a confirmed transfer."}

