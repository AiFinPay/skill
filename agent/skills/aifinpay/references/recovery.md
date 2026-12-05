# Pending payments, journals and recovery

Part of the `aifinpay` payer guide (`../SKILL.md`); its hard rules apply here.

A pending result retains the original signed transaction and network.
Retrying recovers its receipt without sending a replacement transaction.
Unknown broadcasts keep their budget reservation indefinitely; confirmed
spend is never refunded by a later receipt or HTTP failure. Daily confirmed
spend uses a rolling 24-hour window. Unresolved access stays guarded even if
the owner later changes networks. Use one shared local filesystem for the
wallet's ledger/journal across local processes; this is not a multi-host lock.
Do not delete journals, remove an unknown lock, replace a wallet, bypass a
reservation or downgrade with unresolved state. Reconcile with the original
transaction and verified receipt/revert evidence first. A legacy journal
without its network can be adopted only when actual signed bytes match the
owner-selected chain, payer, pinned target and exact call. Insufficient
evidence requires manual receipt reconciliation. Quote signing expiry does
not itself require a second settlement. Raw transactions and receipt JWTs
remain private.

After any actual settlement, retain its quote and transaction reference.
Retry receipt issuance on temporary errors without paying again. Inspect
agent_history(source:"receipts") and agent_quota to report the result.
