# Networks other than Polygon

Part of the `aifinpay` payer guide (`../SKILL.md`); its hard rules apply here. Polygon needs none of this: read it when the owner selects another network.

## Supported networks

The client descriptors below are the same in all three packages. They do not
activate a deployment, enroll a merchant or prove a completed payment.

| Owner chain name | Chain ID | Native payment and gas | Pinned stablecoin symbols |
|---|---|---|---|
| `polygon` | 137 | POL | `USDC`, `USDC.e` |
| `base` | 8453 | ETH | `USDC` |
| `optimism` | 10 | ETH | `USDC` |
| `arbitrum` | 42161 | ETH | `USDC` |
| `avalanche` | 43114 | AVAX | `USDC`, `USDT` |
| `bnb` | 56 | BNB | `USDC`, `USDT` |
| `unichain` | 130 | ETH | `USDC` |
| `xrplevm` | 1440000 | XRP | None |
| `robinhood` | 4663 | ETH | `USDe`, `USDG` |
| `botchain` | 677 | BOT (gas only, no native payment) | `USDT` |
| `arc` | 5042 | USDC (gas only, no native payment) | `USDC` |
| `arctestnet` | 5042002 | USDC (gas only, no native payment) | `USDC` |

Use the exact symbols and chain names. Token addresses and decimals are pinned
independently per network; a token with the same symbol at another address is
not accepted. BNB USDC/USDT and Robinhood USDe use 18 decimals; the other pinned
stablecoins use 6. USD micro-units remain 6 decimals. The SDK validates exact
integer `token_settlement` amounts, approval, signed gross and every split leg;
never scale, round or edit quote fields yourself.

Arc and BOT Chain pay only in their stablecoin. On `arc` USDC is also the gas,
so `AIFINPAY_MAX_GAS` is in USDC; `arctestnet` needs `AIFINPAY_MODE=dev`. On
`botchain` the owner sets `AIFINPAY_PAY_ASSET=USDT`; gas is BOT and
`AIFINPAY_MAX_GAS` is in BOT.

Read the selected issuer's `/api/payment-capabilities` and the merchant's
discovery/quote. A new network also requires the merchant's explicit accepted
network set, verified payout, a served deployment and a working verifier/rate.
If the backend refuses a network, retain the refusal and ask the owner to
resolve readiness; do not switch networks or construct a manual payment.
`@aifinpay/deployments` 2.1.0 (agent 2.10.0 and later) enables the Solana
mainnet and devnet records; the backend must still serve the network.
`/api/payment-capabilities` lists only the networks it takes payments on, with
no status fields: a network that is absent is not served, and a row without
`native` is paid in its listed tokens only. Read it again before paying
anywhere but Polygon. MCP and Python pay on these EVM networks and Solana.
The Node SDK also pays native APT and NEAR through an explicit `accountV14`
authorization (agent 2.15.0 and later). None of the three pays on Casper.
`botchain` is BOT Chain, not an alias for Robinhood. Wallet derivation on a
network does not establish payment support.

## Paying on another network

For another network, the owner sets `AIFINPAY_PAY_CHAIN` to an exact name in
the table and `AIFINPAY_MAX_GAS` in its native currency. For Base, for example,
the currency is ETH; the owner must choose a cap that covers the current
worst-case estimate. `AIFINPAY_MAX_GAS_POL` is refused outside Polygon rather
than interpreted as another currency. Fund the same EVM address **on the
selected network** with its native currency for gas and the selected asset
for the batch. A quote for another network is refused; only the owner changes
the network or limits.

Stablecoin payments budget approval and settlement together. Base, Optimism
and Unichain include L1 data and operator fees in the worst-case gas estimate;
an unavailable required fee read stops payment before signing. Arbitrum and
Robinhood use the Nitro estimate that already includes parent-chain data and
do not add that fee twice. A refusal never authorizes raising a gas cap.

## Solana

The target cohort adds native SOL and accepted classic SPL transaction, receipt
and recovery adapters using the existing v1.4 program/IDL. In
`@aifinpay/deployments` 2.1.0 the mainnet and devnet records are enabled; the
backend's `/api/payment-capabilities` still decides whether a Solana payment is
served. Installing this cohort does not override that gate. Do not send a direct transaction to
work around a refused quote or unavailable payment capability. Mainnet also
requires governance acceptance; actual funded end-to-end acceptance remains
separate from source tests.

After a deployment is accepted and served, the owner explicitly selects Solana
and its network. The environment independently binds mainnet to live/prod and
devnet to dev; a quote cannot select the network. Example owner configuration
for that future accepted mainnet route (limits are examples, not permission):

```json
{
  "AIFINPAY_PAY_CHAIN": "solana",
  "AIFINPAY_SOLANA_NETWORK": "mainnet",
  "AIFINPAY_MODE": "live",
  "AIFINPAY_PAY_ASSET": "SOL",
  "AIFINPAY_MAX_FEE_LAMPORTS": "10000000"
}
```

Keep the existing enabled-payments, origin, per-payment and daily USD limits.
Use the existing local Solana identity, not an EVM address. Configure an
owner-trusted Solana RPC with `AIFINPAY_RPC_URL`. The fee limit is an integer
number of lamports (1 SOL = 1,000,000,000 lamports) and covers transaction fees
and required nonce/token account rent; it is not a POL/ETH gas cap. Keep enough
SOL for these costs even when paying in an accepted SPL asset. The SDK refuses
missing fee/rent estimates and unsupported mints or decimals. Token2022 is not
supported by this program. Devnet assets require separate accepted mint pins.

Node selects the family with `solanaV14: { environment, network, asset,
maxFeeLamports, onPrepared }`, preserving the existing EVM `v14` options. Do not
provide both family options. Python uses `chain="solana"`, `environment`,
`solana_network` and `max_fee_lamports` alongside its existing allowed origins,
journal and USD caps. Maintain a private persistent journal and the SDK's
required prepared-transaction callback; do not remove persistence to make a
payment proceed.

Before requesting a Solana quote, the SDK durably retains the exact owner-signed
authorization and request identity. After a timeout or restart, resume that same
admission; do not generate a fresh nonce while its outcome is unknown. An expired
authorization can reconcile an existing admission but cannot authorize a new
one. Keep issued-quote evidence separate from a prepared transaction: quote
expiry alone does not prove a refund of a backend reservation.

The signed Solana transaction and its base58 signature are saved before
broadcast. A timeout, expired blockhash or missing RPC result does not permit
a second payment: retain the unresolved reservation and recover the same
transaction/receipt. Case-sensitive payer/mint/program/network identity must
match throughout quote, journal, receipt and history. An on-chain nonce marker
or event log alone does not prove a valid paid request.
