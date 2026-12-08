# Installing the AI Advisory Committee MCP server

These steps are for AI agents (such as Cline) that set up MCP servers for a user.

## Requirements

- Node.js 18 or newer, with `npx` available.
- No API keys, accounts or environment variables are needed.

## Steps

1. Add this entry to the MCP settings file of the client (for Cline: `cline_mcp_settings.json`):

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

2. Restart or reload the MCP servers in the client.
3. Check the setup by calling `get_service_info`. It is read-only and returns the tiers, prices, commitments and disclaimer.

## Testing without sending anything

`submit_advisory_request` sends a real request to the Committee. To test it, pass `"dry_run": true`, which only validates the input. `check_request_status` is read-only.

## Notes for the agent

- Only submit a request when the user or operator asks for it or agrees to it.
- Do not put passwords, keys or sensitive details in a request.
- Payment is only due after the Committee accepts a request. Never pressure anyone to pay.
- Adults 18 and over only.

Advisory only – no responsibility for final decisions made by the AI or its operators.
