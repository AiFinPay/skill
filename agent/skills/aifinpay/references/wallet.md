# Which wallet the MCP server loads, init and encryption

Part of the `aifinpay` payer guide (`../SKILL.md`); its hard rules apply here. Backups, moving a wallet and several agents per seed are the `aifinpay-wallet` skill.

## Wallet source priority

The local server selects one identity in this order:

1. SEED_HASH environment variable: 32-byte hex seed, 64 hex characters,
   optionally prefixed with 0x. Passed directly to AiFinPayAgent.fromSeed;
   no second hash, no mnemonic conversion.
2. ./aifinpay/agents.json relative to the MCP process working directory.
   AIFINPAY_AGENTS_FILE may name an explicit absolute path.
3. Legacy AIFINPAY_AGENT_SECRET base58 secret.
4. Legacy ~/.aifinpay/agent.json (or AIFINPAY_HOME/agent.json).

The project-file schema is:

```json
{"agents":[{"id":"research-agent","seed_hash":"REDACTED"}]}
```

REDACTED is a placeholder, not a usable seed. With more than one record,
AIFINPAY_AGENT_ID must select exactly one id. Invalid configured sources stop
loading; they never silently generate a new wallet or fall back to another.
Keep secret files private (mode 600), outside Git and outside chat. Never ask
for a real seed, print it, or send it to the backend. Use agent_address to
confirm the public wallet selected. With no configured identity the server
uses an ephemeral wallet: do not fund it.

## Init and reconnect

`npx -y @aifinpay/mcp@latest init` creates the legacy keystore only when no configured
wallet exists, and only with `AIFINPAY_WALLET_PASSPHRASE` set
(encrypted) or `--plaintext` for a disposable test wallet. It preserves existing
wallets. After creating one, offer the owner the dashboard link ("After creating a wallet" in `../SKILL.md`). After init or a local wallet-file
update, call agent_reload in the existing MCP connection, then agent_address.
The reload returns only public addresses and preserves the old identity if
loading fails. This server does not require a new conversation.

Installing a new package or changing launch environment variables requires the
MCP host to launch/reconnect the server process. Shell exports cannot change an
already running process. Whether the host can reconnect in the same UI session
is client-specific; do not universally prescribe restarting the whole chat.

## Recovery and encryption

For a funded crawler or balance check, load the existing persistent identity
first with `AiFinPayAgent.fromEnvironment()` (or the wallet source priority
above). If no persistent identity is configured, stop and ask the operator to
configure one; never use `Agent.new()` or create a replacement wallet and then
fund it. An ephemeral agent is for inspection only and must never be funded.
`npx -y @aifinpay/mcp@latest init` creates the wallet only when no configured wallet
exists. On an interactive TTY it may print a one-time private-key recovery line
for the operator to back up offline; automated agents must never request,
capture, log or repeat that line. Non-interactive runs suppress it.

Encrypt the on-disk keystore by setting a passphrase before creating it:

```bash
AIFINPAY_WALLET_PASSPHRASE="…" npx -y @aifinpay/mcp@latest init
```

Then `~/.aifinpay/agent.json` is scrypt + AES-256-GCM ciphertext instead of
plaintext. Keep the passphrase — the wallet is unrecoverable without it. One
seed derives addresses on every supported chain (EVM, Solana, and more); you
do not need a seed per chain.
