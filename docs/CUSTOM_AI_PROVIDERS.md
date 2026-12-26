# AI Providers & Local Ollama Guide (Community Preview)

> **Hosted & Custom External Endpoints: On `HOLD` in Community Preview.**  
> Hosted API keys (Google Gemini, OpenAI, Anthropic) and custom OpenAI-compatible gateways (OpenRouter, Groq, DeepSeek, Mistral, Grok, remote vLLM/LM Studio) fail closed in the Community Preview build pending provider compliance review.

## Optional Local Ollama (Loopback Only)
- **Endpoint Restriction:** Only loopback URLs (`http://127.0.0.1:11434`, `http://localhost:11434`, `http://[::1]:11434`) without embedded credentials, query strings, or fragments are accepted.
- **Local Metadata Guard:** Before dispatching a prompt, Nexora queries `/api/show` and blocks `:cloud` tags, remote-host aliases, and unverified metadata.
- **Operator Responsibility:** Live local Ollama hardware egress has not yet been independently certified. Set `OLLAMA_NO_CLOUD=1` on your local Ollama server and review each model's weights license before use.

## Credential Security Guarantees
- Windows Desktop encrypts local secrets with **Windows DPAPI (`safeStorage`)**.
- Linux Desktop uses **OS Secret Service (`gnome_libsecret` / KWallet)** and refuses insecure `basic_text` disk storage (using session-only RAM fallback while preserving existing encrypted records).
- Removing a model profile deletes only its dedicated local key slot; it does not revoke credentials at an upstream issuer.

See [docs/models-local-ollama.md](./models-local-ollama.md) and [docs/models-custom-providers.md](./models-custom-providers.md) for details.
