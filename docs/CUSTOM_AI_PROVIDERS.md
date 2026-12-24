# Adding Custom AI Providers (OpenRouter, Groq, DeepSeek, Ollama & More)

You are never locked into a fixed list of AI providers in Nexora AI.

## Supported Custom Endpoints
- **OpenRouter:** `https://openrouter.ai/api/v1` (200+ models via one key)
- **Groq:** `https://api.groq.com/openai/v1` (fast Llama & Qwen inference)
- **DeepSeek:** `https://api.deepseek.com/v1` (`deepseek-chat`, `deepseek-reasoner`)
- **Local Ollama:** `http://127.0.0.1:11434` (free offline open-weight models)
- **Any OpenAI-Compatible Endpoint:** LM Studio, vLLM, Fireworks, Mistral, Together, or self-hosted HTTPS servers.

## Security Guarantees
- Remote endpoints require **HTTPS** (HTTP is only permitted on `127.0.0.1` / `localhost`).
- API keys are encrypted in your OS Keychain (**Windows DPAPI** / **Linux Secret Service**).
- Removing a model permanently wipes its encrypted API key.
