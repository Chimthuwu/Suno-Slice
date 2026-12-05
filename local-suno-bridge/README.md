# Local Suno connector

This small localhost proxy lets the hosted Suno Slice page call the local REST adapter without exposing the Suno OAuth session to the browser. It does not log in to Suno, scrape cookies, solve CAPTCHAs, or call private Suno web endpoints.

## One-time setup (Windows PowerShell)

1. Install Node.js 22 or newer.
2. Clone the selected official-MCP REST bridge:

   `git clone https://github.com/hndrr/suno-mcp-rest-bridge.git`

3. In that folder:

   `npm install`

4. Copy `.env.example` to `.env`. Generate a random local bridge API key:

   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`

   Put it in `.env` as `API_KEY=...`. Keep the default host as `127.0.0.1` and port as `8787`.

5. Authenticate with the official Suno MCP OAuth flow:

   `npm run auth`

   Complete the browser authorization. The bridge uses the Suno account you authorize and may spend that account's Suno credits when you generate.

6. In a second terminal, start the bridge:

   `npm run dev`

7. In this Suno Slice repository, run the local CORS proxy:

   `node local-suno-bridge/cors-proxy.mjs`

   It listens only on `127.0.0.1:8788` and forwards a narrow set of routes to the bridge on `127.0.0.1:8787`.

8. In Suno Slice, open **Connect Suno**, enter the local `API_KEY`, and connect. The key is held in the current browser tab's session storage and sent only to localhost.

## Safety

- Never put the Suno OAuth token or local bridge API key in Cloudflare environment variables.
- Never expose the bridge or proxy on `0.0.0.0` or forward their ports publicly.
- The proxy accepts only the Suno Slice production origin and localhost development origins.
- The proxy only forwards selected read/generate endpoints and only accepts GET/POST.
- A generation request consumes Suno credits. The UI asks for confirmation before submitting; Suno determines how many clips a request creates.
