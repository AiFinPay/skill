# Payment history, receipts and economics

Part of the `aifinpay` payer guide (`../SKILL.md`); its hard rules apply here.

## Economics

Canonical AIFP-1 economics are gross-inclusive: the agent pays the quoted
price. A protocol fee is included in that price, and each quote
(`fee_policy`) and the on-chain transaction show the exact split between the
merchant and the protocol. The networks production serves are the rows
of the issuer's `/api/payment-capabilities`. Client descriptors
do not prove production activation; check issuer capabilities and merchant
authorization. This source cohort adds a Solana v1.4 adapter with explicit
network, asset and fee/rent limits; its published deployment records are
enabled; whether the backend serves Solana is in the same capabilities read. The smallest paid batch is $0.02, plus network fees and any
required account rent.

(The legacy v1.2 bridge added its fee on top of the price. Splitter v1.2 and
v1.3 are deprecated and not recommended for use; pay through v1.4.)

## History routes

Routes:

- GET /v1/agents/:address/transactions?chain=polygon&limit=25&offset=0:
  public facts from indexed AiFinPay settlements in the durable ledger on
  backends with that network's indexer. Select the configured network with
  `chain`; a source descriptor does not prove indexing coverage. Excludes
  arbitrary wallet transfers and may lag the chain.
- GET /v1/agents/:address/receipts?limit=25&offset=0: retained prepaid-batch
  metadata, including test payments. Never includes the spendable receipt JWT.
- GET /v1/agents/:address/statement?days=7: retained billing statement.
- GET /api/agent/resolve/:identifier: public verified passport wallet bindings,
  only on backends with the Agent Passport service installed.

## Amounts and paging

Amounts from the ledger are integer strings in token base units. Do not turn
uint256 amounts into JavaScript numbers. Use next_offset for the next page.
Receipt history is retained metadata, not a full blockchain explorer. External
merchants may meter quotas locally; AiFinPay's remaining count can lag.

Node SDK: getAgentHistory({address, passport, source, network, limit, offset,
baseUrl}) uses the same route flow. Retrieve a paid bearer receipt separately
with the signed recovery API; never put it in a public history report.
