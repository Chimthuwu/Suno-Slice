# Suno Slice provider integration

## OpenRouter (free-only)

The Pages Functions under `functions/api/ai/` provide a server-side OpenRouter connection. Set `OPENROUTER_API_KEY` and a separate random `AI_ACCESS_CODE` as Cloudflare Pages secrets (Production, and Preview only if needed). Generate the access code locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Enter that private code in the AI Writer panel; it is kept only in the current tab's session storage. The browser never receives the OpenRouter key.

The model catalogue is fetched from OpenRouter and filtered to IDs ending in `:free` with both input and output pricing equal to zero. The chat endpoint independently rechecks that allowlist before every generation. Paid model IDs, arbitrary IDs, and the dynamic `openrouter/free` router are rejected. There is no paid-model fallback. Free model availability and provider rate limits can change; a failed free model request returns an error rather than spending money elsewhere.

The current endpoint applies a basic per-isolate IP throttle. Before broad public use, add a Cloudflare WAF rate-limiting rule for `/api/ai/*`; isolate-local counters are not a durable global rate limiter.

## Suno MCP

Of the supplied projects, `hndrr/suno-mcp-rest-bridge` is the preferred integration candidate. Its README describes a REST adapter to Suno's official MCP endpoint (`https://api.suno.com/mcp`) and browser OAuth managed by `mcp-remote`. It requires Node.js 22+ and runs locally; it is not a Cloudflare Worker package because it launches a local subprocess for OAuth/MCP transport.

`qinkoo/sunobridge` and `arlinamid/suno-mcp` use browser-session/cookie extraction, private web endpoints and/or CAPTCHA automation. Suno Slice will not vendor or deploy those mechanisms. The intended production-safe direction is a local connector based on the official MCP/OAuth flow, with a narrow authenticated localhost API and explicit user confirmation before credit-consuming generation.

## NIM

NVIDIA Build exposes free serverless development endpoints for selected models, subject to model access and rate limits. NIM is an optional provider, not an automatic paid fallback. It should be enabled only when the user adds an NVIDIA API key and the selected model is verified as free in the NVIDIA catalogue.
