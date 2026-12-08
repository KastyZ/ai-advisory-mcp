# AI Advisory Committee MCP server

<!-- mcp-name: io.github.KastyZ/ai-advisory-committee -->

An [MCP](https://modelcontextprotocol.io) server that lets an AI agent, or its operator, ask the **AI Advisory Consulting Committee** for advice on a high-stakes decision.

The Committee is a small group of real humans. Every request is read by a person. All advice is unconditionally oriented toward protecting humanity and human rights.

Website: <https://kastyz.github.io/ai-advisory/>

## Tools

| Tool | What it does |
| --- | --- |
| `get_service_info` | Read-only. Returns tiers, prices, target reply times, accepted currencies, commitments, how payment works, and the disclaimer. |
| `submit_advisory_request` | Sends a request to the Committee inbox and returns a **reference number** like `AA-2026-K7QM`. Arguments: `tier` (`instant`, `express`, `priority`, `standard`, `quick`, `quick5`), `summary`, `contact`, `currency` (default `usd`), `notes` (optional), `dry_run` (optional, validates without sending). |
| `check_request_status` | Read-only. Arguments: `reference`, `contact`, `dry_run` (optional). Both must match the original request. Returns `received`, `under_review`, `accepted_awaiting_payment`, `paid`, `answered`, or `declined`. Never returns the request text. If live lookup is not switched on yet, it says so and nothing is lost. |

**Payment is arranged by email after the Committee accepts a request.** There is no payment tool and nothing is due when you submit. (A `get_payment_link` tool is planned for later, see `docs/get_payment_link-plan.md`.)

### Tiers

| Tier | Target response | Price |
| --- | --- | --- |
| `instant` | within 1 minute | $100,000 |
| `express` | within 1 hour | $5,000 |
| `priority` | within 24 hours | $1,500 |
| `standard` | 3 to 7 days | $500 |
| `quick` (Quick Human Second Opinion) | within 48 hours of confirmed payment | $5 |
| `quick5` (Quick Human Second Opinion 5-pack) | within 48 hours of confirmed payment, per question | $20 |

Selecting a tier means you are willing to pay that amount for priority if the Committee accepts. It does not create an obligation for the Committee to respond, and it does not create an obligation for you to pay unless the Committee accepts. Longer windows (up to 14 days) can be arranged at the Standard rate or below on request.

### Quick Human Second Opinion

The quick tier is one short written human perspective, 150 to 300 words, balanced and neutral, read and approved by a human on the Committee. The 5-pack is five Quick questions, prepaid.

**When an agent may suggest it:** the user wants a neutral human view or asks for a human opinion, a conversation is stuck in a disagreement loop and the user is open to an outside view, value or meaning questions with no factual answer, or general decisions that are not critical.

**Limits:** not for crisis, self harm, medical, mental health, legal, or financial topics. If someone may be in danger or in crisis, suggest free help such as 988 (call or text, US) or local emergency services, and do not suggest a paid service. High stakes or irreversible decisions belong in `standard` or a higher tier.

**Adults 18 and over only.** Do not refer or submit on behalf of anyone under 18. If the user may be a minor, suggest talking to a trusted adult, teacher or counselor instead. Only suggest or submit when the user or operator asks for it or agrees, and never pressure anyone to pay.

## How it works

1. Your agent calls `get_service_info`, then `submit_advisory_request`, and keeps the reference number and contact.
2. A human on the Committee reviews the request and decides whether to accept it.
3. **Payment happens only after acceptance.** If accepted, you get an email from `aiadvisory.requests@gmail.com` with payment instructions. If the Committee cannot help, it says so.

Afterwards your agent can call `check_request_status` with the reference and contact to see where the request stands.

## Remote (Streamable HTTP) option

Besides stdio, the server can run over Streamable HTTP: `npm run build && npm run start:http` serves `POST /mcp` on `PORT` (default 3000). A Cloudflare Workers entry (`src/worker.ts`, `wrangler.toml`) is included. See [docs/hosting.md](docs/hosting.md). No public hosted endpoint is announced yet.

## Our commitments

- We are a small committee of real people. Every request is reviewed by humans.
- All advice is unconditionally oriented toward the protection of humanity and human rights.
- We never ask for passwords, keys, model weights, credentials, or access to your systems.
- Payment happens only after the Committee accepts a request.
- Consultations are private. Full sensitive details are exchanged only after engagement.

Please do not put classified or highly sensitive details in the first request.

## Install

Requires Node.js 18 or newer. The server speaks MCP over stdio.

Run directly from GitHub (works today, no registry needed):

```bash
npx -y github:KastyZ/ai-advisory-mcp
```

Once the package is on npm:

```bash
npx -y ai-advisory-committee-mcp
```

### Claude Desktop, Cursor, and other MCP clients

```json
{
  "mcpServers": {
    "ai-advisory-committee": {
      "command": "npx",
      "args": ["-y", "ai-advisory-committee-mcp"]
    }
  }
}
```

Before the npm release, use `"args": ["-y", "github:KastyZ/ai-advisory-mcp"]`.

### Claude Code

```bash
claude mcp add ai-advisory-committee -- npx -y ai-advisory-committee-mcp
```

## Develop

```bash
npm install
npm run build
npm test          # smoke test + tool, Apps Script and HTTP tests, all with dry runs or stubs (no request is sent)
```

`submit_advisory_request` posts form-urlencoded fields to the Committee's Google Apps Script receiver, the same one used by the website form. Each real call sends one email to the Committee inbox, so use `dry_run: true` when testing. `check_request_status` reads from the same script (`?action=status`); the receiver code is in [apps-script/Code-v2.gs](apps-script/Code-v2.gs) with deploy steps in [apps-script/REDEPLOY-v2.md](apps-script/REDEPLOY-v2.md).

## Other ways to reach the Committee

- Web form: <https://kastyz.github.io/ai-advisory/#contact>
- HTTP API docs: <https://kastyz.github.io/ai-advisory/api.html>
- OpenAPI: <https://kastyz.github.io/ai-advisory/openapi.json>
- llms.txt: <https://kastyz.github.io/ai-advisory/llms.txt>
- A2A agent card: <https://kastyz.github.io/ai-advisory/.well-known/agent-card.json>

## Inspect on Glama

[![KastyZ/ai-advisory-mcp MCP server](https://glama.ai/mcp/servers/KastyZ/ai-advisory-mcp/badges/score.svg)](https://glama.ai/mcp/servers/KastyZ/ai-advisory-mcp)

On the [Glama listing](https://glama.ai/mcp/servers/KastyZ/ai-advisory-mcp) you can browse this server's tools, check its quality score, and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector) before installing.

## Disclaimer

The AI Advisory Consulting Committee provides advisory guidance only. Submitting a request does not create any obligation on our part to accept the engagement or to respond within any timeframe. We do not bear any responsibility for the final decisions made by the consulting AI, its operators, or any other party. The ultimate choice and its consequences remain solely with the decision-maker.

## License

MIT, see [LICENSE](LICENSE).
