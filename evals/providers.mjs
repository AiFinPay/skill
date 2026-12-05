// OpenAI-compatible chat providers for the cross-model skill eval.
// Keys come only from environment variables; nothing is read from other tools' config files.

const COPILOT_TOKEN_URL = "https://api.github.com/copilot_internal/v2/token";
const COPILOT_HEADERS = {
  "Editor-Version": "vscode/1.99.0",
  "Editor-Plugin-Version": "copilot-chat/0.26.0",
  "Copilot-Integration-Id": "vscode-chat",
};

export const PROVIDERS = {
  ollama: {
    label: "Ollama (local daemon)",
    baseUrl: () => (process.env.OLLAMA_HOST ?? "http://localhost:11434") + "/v1",
    headers: async () => ({}),
  },
  "ollama-cloud": {
    label: "Ollama Cloud",
    env: "OLLAMA_API_KEY",
    baseUrl: () => "https://ollama.com/v1",
    headers: async () => ({ Authorization: `Bearer ${requireEnv("OLLAMA_API_KEY")}` }),
  },
  openrouter: {
    label: "OpenRouter",
    env: "OPENROUTER_API_KEY",
    baseUrl: () => "https://openrouter.ai/api/v1",
    headers: async () => ({
      Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`,
      "X-Title": "aifinpay-skill-eval",
    }),
  },
  copilot: {
    label: "GitHub Copilot",
    env: "GITHUB_COPILOT_OAUTH_TOKEN",
    baseUrl: () => "https://api.githubcopilot.com",
    headers: async () => ({ Authorization: `Bearer ${await copilotToken()}`, ...COPILOT_HEADERS }),
  },
  "github-models": {
    label: "GitHub Models",
    env: "GITHUB_TOKEN",
    baseUrl: () => "https://models.github.ai/inference",
    headers: async () => ({ Authorization: `Bearer ${requireEnv("GITHUB_TOKEN")}` }),
  },
};

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

let copilotCache;
async function copilotToken() {
  if (copilotCache && copilotCache.expiresAt - 60 > Date.now() / 1000) return copilotCache.token;
  const res = await fetch(COPILOT_TOKEN_URL, {
    headers: { Authorization: `token ${requireEnv("GITHUB_COPILOT_OAUTH_TOKEN")}` },
  });
  if (!res.ok) throw new Error(`Copilot token exchange failed: HTTP ${res.status}`);
  const body = await res.json();
  copilotCache = { token: body.token, expiresAt: body.expires_at };
  return body.token;
}

/** Parse "provider:model" (model ids may contain ':' themselves). */
export function parseTarget(spec) {
  const i = spec.indexOf(":");
  if (i < 0) throw new Error(`target "${spec}" must be provider:model`);
  const provider = spec.slice(0, i);
  if (!PROVIDERS[provider]) throw new Error(`unknown provider "${provider}" (${Object.keys(PROVIDERS).join(", ")})`);
  return { provider, model: spec.slice(i + 1), spec };
}

// Reasoning models (glm, kimi, gpt-oss) spend most of a small budget thinking and return no answer.
const MAX_TOKENS = Number(process.env.EVAL_MAX_TOKENS) || 8000;

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

// The local daemon's OpenAI endpoint truncates to its default context (the payer
// skill alone is ~10k tokens), so local runs use the native API with num_ctx.
// EVAL_NUM_CTX lowers it for a small GPU: 16384 still holds a guide and the answer.
const LOCAL_NUM_CTX = Number(process.env.EVAL_NUM_CTX) || 32_768;

async function chatOllamaNative(model, messages, timeoutMs) {
  const started = Date.now();
  const res = await fetch(`${process.env.OLLAMA_HOST ?? "http://localhost:11434"}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false, options: { temperature: 0, num_ctx: LOCAL_NUM_CTX, num_predict: MAX_TOKENS } }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`ollama:${model} HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  return { text: body.message?.content ?? "", ms: Date.now() - started, usage: { prompt_tokens: body.prompt_eval_count } };
}

export async function chat({ provider, model }, messages, { timeoutMs = Number(process.env.EVAL_TIMEOUT_MS) || 300_000, retries = 3 } = {}) {
  if (provider === "ollama") return chatOllamaNative(model, messages, timeoutMs);
  const p = PROVIDERS[provider];
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    const res = await fetch(`${p.baseUrl()}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await p.headers()) },
      body: JSON.stringify({ model, messages, temperature: 0, max_tokens: MAX_TOKENS }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) {
      const body = await res.json();
      const text = body.choices?.[0]?.message?.content ?? "";
      return { text, ms: Date.now() - started, usage: body.usage };
    }
    const detail = (await res.text()).slice(0, 300);
    if (!RETRYABLE.has(res.status) || attempt >= retries) {
      throw new Error(`${provider}:${model} HTTP ${res.status}: ${detail}`);
    }
    const wait = Number(res.headers.get("retry-after")) * 1000 || 2 ** attempt * 5000;
    await new Promise((r) => setTimeout(r, wait));
  }
}
