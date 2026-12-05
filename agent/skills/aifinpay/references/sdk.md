# Paying from code: Node and Python SDKs

Part of the `aifinpay` payer guide (`../SKILL.md`); its hard rules apply here. An MCP client needs none of this.

## Crawling or calling a paid API from code

When asked to pay for a paid API or crawl a paywalled site:

1. **Discover:** `GET {baseUrl}/.well-known/x402.json` — lists paid routes.
   **Protocol:** AIFP-1 (AiFinPay x402).
2. **Price:** read `Available Resources & Pricing` from the discovery doc +
   the HTTP 402 challenge (`how_to_pay`, price, scope), never the site's
   own pricing pages. Prioritize high-value
   endpoints; batch where possible.
3. **Budget:** follow the operator's budget cap (e.g. max $1.00 per site).
   Track spend per request; stop and save partial results when exhausted.
4. **Wallet:** load the existing persistent identity first
   (`AiFinPayAgent.fromEnvironment()` / the MCP wallet source priority in `wallet.md`, using
   `@aifinpay/agent`). Generate a wallet only if none is configured, then
   check limit and balance via `agent_quota` / `agent_history`.
5. **Fund:** if balance is insufficient, report the public address and amount
   needed and ask the operator to deposit. Never fund an ephemeral wallet.
6. **Limit:** max **1000 USD equivalent per account per transaction**.
   Above that, stop and require KYC — do not split across accounts to evade it.

## Native/USD rate in the Node SDK

With the Node SDK, pass your
own `nativeUsdPrice`: Chainlink POL/USD on Polygon, Coinbase `POL-USD`, or
CoinGecko `polygon-ecosystem-token` (never `matic-network`, frozen since
February 2026); on Base, ETH/USD from Chainlink on Base, Coinbase `ETH-USD` or
CoinGecko `ethereum`.

## Code examples (Node + Python)

Payer-side code lives in the SDK repo (not in this package) — point the
agent at these instead of inventing snippets:

- `QUICKSTART.md` (Path 1 = Python, Path 2 = Node, Path 4 = frameworks):
  `https://github.com/AiFinPay/sdk/blob/main/QUICKSTART.md`
- Node SDK surface: `node/README.md`; receipt shape:
  `node/PAYMENT_RECEIPTS.md`
- Python SDK surface: `python/README.md` (`Agent.pay`,
  `PayOptions(max_amount_usd=…)`)
- Runnable: `examples/new-wallet/new-wallet.mjs`,
  `examples/echo-x402-server/test-client.js`,
  `examples/exa-x402-bridge/test-client.js` (Node);
  `examples/langchain/agent.py`, `examples/openai-agent/agent.py`,
  `examples/crewai/crew.py`, `examples/autogpt/loop.py` (Python).
  Browse: `https://github.com/AiFinPay/sdk/tree/main/examples`

## Ready snippets (wallet, budget, paid call)

Runnable code lives in `examples/agent-snippets/` — read the files, never
retype from memory:

- `wallet-budget-paid.ts` (TypeScript): `fromEnvironment()` / `fromSeed`,
  `setBudget({ per_call_usd, daily_usd })`, discovery + `fetchPaid`
- `wallet-budget-paid.mjs` (JavaScript, ESM): same flow, no types
- `wallet-budget-call.py` (Python): `from_seed(os.environ["SEED_HASH"])`,
  `call(provider, body, cost=…)` cap; this legacy snippet fails closed on paid
  402s. For a paid purchase use the current SDK `fetch_paid` guide or Node
  `fetchPaid`, with explicit origin, amount and gas limits.

Browse: `https://github.com/AiFinPay/sdk/tree/main/examples/agent-snippets`

Never log or print seeds, secrets, or keystore JSON — public addresses only.

## Knowing what a payment buys

Before settling, `describeQuote(quote)` turns the raw amount into the terms —
so an agent (or a human watching it) sees what the money buys, not just a
number:

```
Pay 0.211075111078277 POL ($0.02) for 40 requests to /api/agent/genres
(incl. <fee>% fee), valid until 2026-09-04T13:00:00Z.
```

It states the on-chain figure and the USD, the fee as a rate, and the scope in
words. After a settlement error, retain the original quote, transaction
reference and idempotency context and use the recovery path before another
attempt. A new quote or a new `fetchPaid` call may charge again.
