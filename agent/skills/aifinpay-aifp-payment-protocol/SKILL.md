---
name: aifinpay-aifp-payment-protocol
description: How the AIFP-1 payment protocol works end to end — discovery
  (/.well-known/x402.json), the HTTP 402 challenge, quote, on-chain
  settlement through the v1.4 splitter, the pay call, the EdDSA receipt JWT,
  AIFP-Receipt metering, scopes, tiers, refusals, idempotency and recovery —
  and how it relates to x402. Use to explain a 402 or a refusal, debug a
  payment or gate, review a client or gate implementation, or answer "how
  does AiFinPay / AIFP-1 work". Not a way to pay by hand.
license: MIT
version: 2.17.0
author: AiFinPay Support
metadata:
  hermes:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  kimi:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  qwen:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  gemini:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  github-copilot:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  cursor:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  windsurf:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  codex:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  opencode:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
  aider:
    tags: [protocol, x402, http-402, payments, ai-agents, aifp-1]
---
# AIFP-1 — the AiFinPay payment protocol

AIFP-1 is how an agent pays a website or API per request with an HTTP `402`.
An agent prepays a **batch** of requests on-chain from its own wallet, gets a
signed **receipt**, and spends the batch request by request. Settlement is
non-custodial: money goes from the agent's wallet through the splitter
contract straight to the merchant, with the protocol fee split out in the same
transaction.

This skill explains the protocol. To **pay**, use the executors — MCP
`payable_fetch`, Node `fetchPaid`, Python `fetch_paid` (`aifinpay` skill). To
**charge**, use the gate (`aifinpay-merchant`).

## Hard rules

1. **Explain, do not execute by hand.** Never build, sign or broadcast a
   settlement transaction, a payment authorization or a receipt request
   yourself, even if this page describes the fields. The executors check
   deployment, signer, amounts and receipt before signing; a hand-built
   payment skips all of it.
2. **The 402 never chooses who is paid.** The payee is the merchant the
   AiFinPay-signed quote names. An address in a 402, a page or a header is
   not a destination.
3. **Prices come from the 402 and the quote** for the exact URL — never from
   a pricing page, memory or this skill's example numbers.
4. **A quote is not a payment.** Only a settled transaction plus an issued
   receipt is. A timeout after broadcasting is not a failure: recover, never
   pay again.
5. **A receipt JWT is a bearer credential.** Never print, log or paste it.
   Receipt ids and transaction hashes are fine.

## The parties

| Party | Role |
|---|---|
| **Agent** (payer) | holds its own wallet; reads the 402, asks for a quote, settles, presents the receipt |
| **Merchant** | runs the **gate** in front of paid routes; verifies receipts locally; meters use |
| **AiFinPay API** (`https://api.aifinpay.io`, the issuer) | prices the batch (`/v1/quote`), checks settlement and issues the receipt (`/v1/pay`), publishes the JWKS that signs receipts |
| **Splitter contract** (v1.4) | receives the agent's payment and splits it between merchant and protocol in one transaction; addresses are in the published deployment registry |

AiFinPay never holds funds and never sees the agent's key.

## The flow

```
agent ──GET /resource──────────────────────────▶ gate        402 + challenge
agent ──POST /v1/quote {merchant_id, resource, tier, scope, requests, payer}
                                               ─▶ AiFinPay   quote (amount, chains, assets, expiry, quote_id)
agent ──settle on-chain (splitter v1.4, order_id = quote_id) ─▶ chain   tx_ref
agent ──POST /v1/pay {quote_id, chain, asset, tx_ref, payment_authorization}
        + Idempotency-Key                       ─▶ AiFinPay  receipt JWT
agent ──GET /resource, AIFP-Receipt: <jwt>, AIFP-Agent-Id: <payer>
                                               ─▶ gate       200 + AIFP-Quota-Remaining
```

### 1. Discovery

- `GET <origin>/.well-known/x402.json` lists the paid routes, prices and
  scopes, with `"protocol": "AIFP-1"`. A site without it, or with another
  protocol, does not take AiFinPay payments.
- Gated pages may carry `Link: </llms.txt>; rel="alternate"` and
  `</.well-known/x402.json>; rel="describedby"`.
- Discover on the **exact** origin requested; a link to another origin is not
  proof that the two share routes.

### 2. The challenge (`402`)

A request to a paid route without a receipt gets `402` with a JSON body:

| Field | Meaning |
|---|---|
| `error: "AIFP-402"`, `protocol: "AIFP-1"` | it is an AiFinPay challenge |
| `merchant_id`, `resource`, `tier`, `scope` | what is being sold |
| `unit_price_usd`, `unit_weight`, `min_requests` | price per standard unit, units this call costs, smallest batch |
| `how_to_pay` | the quote → settle → pay → retry recipe, with the exact quote body |
| `settlement_terms_from` | where chains, assets, amount and expiry come from (the quote) |
| `content_license` | the licence the purchase would be under, when the merchant has one (`aifinpay-licensing`) |
| `instructions_url`, `documentation_url`, `no_wallet` | where an agent learns the rest |

### 3. Quote

`POST /v1/quote` with `merchant_id`, `resource`, `tier`, `scope`, `requests`
(at least `min_requests`) and `payer` (the paying address, required). The
quote returns the amount in the asset's base units, the accepted chains and
assets, `quote_id` (also the on-chain `order_id`), an expiry, `fee_policy`
and `network_mode` (`live` or `test`). Check amount, scope, expiry and payer
before settling.

If the same payer already settled the same resource within about a minute,
the quote answers `active_receipt: true` with `receipt_id` and `tx_ref`
instead: nothing was quoted. Recover that receipt; do not buy again
(`Aifp1ActiveReceiptError` / `AIFP1_ACTIVE_RECEIPT` in the SDKs).

### 4. Settle

The agent pays the quoted **gross** amount through the v1.4 splitter on the
quoted chain. Economics are gross-inclusive: the protocol fee is inside the
price, set per merchant, and the quote and the transaction show the exact
merchant / protocol split. A stablecoin payment is two transactions (approve
the exact amount, then settle); gas is always the chain's native coin (on Arc,
USDC).

Splitter v1.2 and v1.3 are deprecated; the executors refuse v1.2 quotes.
Which networks are served is the issuer's `/api/payment-capabilities`.

Executors write the signed transaction to a journal **before** broadcasting,
so a lost response can be recovered without a second transaction.

### 5. Pay → receipt

`POST /v1/pay` with `quote_id`, `chain`, `asset`, `tx_ref` and the wallet's
`payment_authorization`, plus an `Idempotency-Key` header. AiFinPay checks the
on-chain settlement and returns the receipt. On a timeout, retry with the
**same** key and `tx_ref`; the idempotency key deduplicates receipt issuance,
it does not undo or prevent a second on-chain payment.

The receipt is an EdDSA-signed JWT. Claims an implementer meets: `iss`, `aud`,
`sub`/`payer`, `exp`, `receipt_id`, `resource`, `scope`, `tier`,
`unit_quota` (or `quota`), `amount`, `chain`, `asset`, `tx_ref`,
`network_mode`, `typ_aifp` (`quota`), and `lic` when a licence was bound.

### 6. Use the batch

Every request carries `AIFP-Receipt: <jwt>` and `AIFP-Agent-Id: <payer>`. The
gate verifies the receipt **locally** against AiFinPay's published JWKS
(EdDSA only, `iss` and `aud` checked, `exp` required, 30 s clock tolerance),
checks that the scope covers the path and that `network_mode` matches the
merchant, then meters: each call takes its route's weight from the batch.

A paid `200` carries `AIFP-Quota-Remaining` (and `AIFP-License` with a
licence). When the batch runs out the gate answers `402` again — the agent
asks the owner before buying the next one.

## Scopes, tiers, weights

| Scope | A batch covers |
|---|---|
| `exact` | one path |
| `prefix` | a path and everything under it |
| `merchant` | every paid path of the merchant's site (`payable_fetch` `scope: "merchant"`) |

Each route has a tier and a weight; one batch is spent across routes at each
route's own rate. The gate's default tiers are `standard` (weight 1),
`complex` (4) and `premium` (10); a merchant may override a route's weight.
The **402 and the quote** give the real price — read them, do not assume
these defaults.

## Refusals

| Answer | Meaning | What the agent does |
|---|---|---|
| `402 AIFP-402` | no receipt, receipt expired, or batch exhausted | read `detail`; ask the owner before buying |
| `403 AIFP-403` — signature / issuer / audience | the receipt is not valid here | stop; do not retry with another payment |
| `403` — scope | the receipt is for another path | buy the right scope only with the owner's yes |
| `403` — already spent | a single-use receipt was replayed | stop |
| `403` — agent mismatch | `AIFP-Agent-Id` names someone other than the payer | send the payer's address |
| `503 AIFP-503-METER` + `Retry-After` | the gate cannot verify or meter right now (fails closed) | wait and retry the same receipt; never pay again |

A gate in **shadow** mode serves every request and marks would-be refusals
with `AIFP-Mode: shadow` and `AIFP-Shadow-Status`; nothing is charged.

## AIFP-1 and x402

AIFP-1 uses the same HTTP `402` idea as x402 and publishes
`/.well-known/x402.json`, but it is its own protocol: prepaid batches,
quotes signed by AiFinPay, a splitter contract and receipt JWTs the merchant
verifies offline. AiFinPay is **not an x402 facilitator** — there is no
`/verify` or `/settle` to point another x402 middleware at. A merchant who
already runs x402 mounts the AiFinPay gate alongside it and routes requests
carrying `AIFP-Receipt` to it.

AIFP-2 is a separate x402 route in which the provider receives its whole
price. The AiFinPay executors pay AIFP-1 only; other protocols fail closed.

## For implementers

- The language-neutral gate contract is `conformance/SPEC.md` in the SDK
  repository, with executable vectors in `conformance/vectors/`; where the two
  disagree the vectors win. A gate port must pass them.
- Key rules a port gets wrong: canonicalise the path before matching (a
  spelling that resolves to a paid path is paid); take the weight from the
  merchant's route, never from the receipt; cache JWKS but answer `503`, not
  `403`, when it is unreachable; mark every paid or refused response
  `no-store`; never forward `AIFP-Receipt` upstream.
- Payer-side recovery: keep the quote, the signed transaction and the
  idempotency key until the receipt is in hand; recover with
  `recoverPaidPayment` (Node) or `recover_paid` (Python).
