# Dev paid-content inspection (AIFINPAY_MODE=dev)

Part of the `aifinpay` payer guide (`../SKILL.md`); its hard rules apply here.

Configure AIFINPAY_MODE=dev and a separate AIFINPAY_BASE_URL. The backend must
have AIFP_DEV_MODE=true and AIFP_DEV_MERCHANT_ID pointing to an existing test
merchant. GET /v1/dev/paid/data then uses the real receipt gate. Live merchants
are rejected; a missing config cannot enable free access.

`dev.ratersapp.com` is only a hostname; it does not prove testnet or dev
settlement. Validate the 402 challenge and quote's `network_mode`, chain and
deployed contract before any approved executor could settle.

Call dev_payment_quote({contract_version:"1.4", units:1000}). The tool still
accepts "1.2" for the deprecated splitter; do not use it. It reads
the 402 and requests a batch quote. The quote must name only Amoy, test mode,
the same merchant/resource and the requested deployed contract version.
Changing a requested version does not redeploy a contract or relabel its ABI;
a mismatch stops the flow. The operator must configure the corresponding
verified SPLITTER_ADDRESS_AMOY deployment first. Minimum-unit or cap errors are
terminal for that request: do not lower units below the server minimum, edit
quotes, or construct a manual nonce, receipt or transaction workaround.

This dev quote tool never broadcasts. The new low-level SDK executor supports
native Amoy v1.4; this MCP exposes no Amoy paid receipt executor.
A full paid testnet receipt flow is not claimed. A prepaid batch means one settlement funding
multiple API calls, not an arbitrary batch of on-chain transfers.
