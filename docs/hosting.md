# Hosted (remote) option

Two entry points exist next to stdio:

- `build/http.js` (`npm run start:http`): plain Node server, `POST /mcp`, `GET /health`, stateless Streamable HTTP, 60 requests per minute per IP. Runs on any Node host.
- `src/worker.ts` + `wrangler.toml`: the same server as a Cloudflare Worker (Web Standard fetch handler). Bundled size about 1.3 MB, about 1 to 2 ms CPU per call measured locally.

The hosted server never enables the internal `test` tier.

## Free hosting compared (checked December 2026)

| Host | Free tier | Accounts needed | Notes |
| --- | --- | --- | --- |
| **Cloudflare Workers (recommended)** | 100,000 requests per day, 10 ms CPU per request | 1 new account, no card | No sleeping, global, `*.workers.dev` URL, fetch handler already written |
| Deno Deploy | 1M requests per month | Sign in with GitHub (KastyZ), no new password | Good second choice, needs a small Deno entry |
| Vercel Hobby | 1M invocations per month | Sign in with GitHub, or `vercel deploy --temporary` with no sign-up that expires | Needs a serverless wrapper |
| Render free web service | 750 hours per month | 1 new account | Sleeps after 15 minutes, about 1 minute cold start, bad for agents |

## Deploy to Cloudflare Workers (Z does steps 1 and 2, then I can do the rest)

1. Create a free Cloudflare account at dash.cloudflare.com/sign-up (aiadvisory.requests@gmail.com).
2. On a computer: `npx wrangler login` and approve in the browser.
3. In this repo: `npx wrangler deploy`. Pick a `workers.dev` subdomain when asked.
4. Result: `https://ai-advisory-committee-mcp.<subdomain>.workers.dev/mcp`. Test with `npx @modelcontextprotocol/inspector` or any Streamable HTTP client.
5. Then add a `remotes` entry (`streamable-http`, that URL) to `server.json` and republish to the MCP registry (separate approval).

Abuse note: a public `submit_advisory_request` can be spammed, each call sends one email. The Node entry rate limits per IP. On Workers add a Cloudflare rate limiting rule (free dashboard setting) on `/mcp` before listing it publicly.
