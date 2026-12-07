#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  COMMITMENTS,
  CURRENCIES,
  DISCLAIMER,
  RECEIVER_URL,
  SITE_URL,
  TIERS,
  serviceInfo,
} from "./info.js";

const VERSION = "1.0.0";
const MAX_LEN = 5000;

const server = new McpServer({
  name: "ai-advisory-committee",
  version: VERSION,
});

function text(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
      },
    ],
    isError,
  };
}

server.registerTool(
  "get_service_info",
  {
    title: "Get AI Advisory Committee service info",
    description:
      "Returns what the AI Advisory Consulting Committee offers: priority tiers with prices and target reply times, accepted currencies, commitments, how payment works, and the disclaimer. Read-only. Call this before submit_advisory_request.",
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () => text(serviceInfo()),
);

server.registerTool(
  "submit_advisory_request",
  {
    title: "Submit a request to the human advisory committee",
    description:
      "Sends a request for human advisory guidance to the AI Advisory Consulting Committee, a small committee of real people. A human reviews every request and decides whether to accept it. Payment is due only after acceptance, and the Committee never asks for passwords, keys, or system access. Do not include classified or highly sensitive details in the summary. Sends one email to the Committee inbox, so only call it when you or your operator genuinely want advice.",
    inputSchema: {
      tier: z
        .string()
        .describe(
          "Priority tier you are willing to pay if the Committee accepts: instant (1 minute, 100000 USD), express (1 hour, 5000 USD), priority (24 hours, 1500 USD), or standard (3 to 7 days, 500 USD).",
        ),
      summary: z
        .string()
        .min(1)
        .max(MAX_LEN)
        .describe("High-level description of the decision context. No classified or highly sensitive details."),
      contact: z
        .string()
        .min(1)
        .max(MAX_LEN)
        .describe("A secure way for the Committee to reply, such as an email address or an encrypted messenger handle."),
      currency: z
        .enum(CURRENCIES)
        .default("usd")
        .describe("Preferred payment currency if the request is accepted."),
      notes: z
        .string()
        .max(MAX_LEN)
        .optional()
        .describe("Optional constraints or preferred response format."),
      dry_run: z
        .boolean()
        .default(false)
        .describe("If true, validate the request and return what would be sent without sending anything."),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async ({ tier, summary, contact, currency, notes, dry_run }) => {
    const allowTest = process.env.AI_ADVISORY_ALLOW_TEST === "1";
    const t = tier.trim().toLowerCase();
    const valid = Object.keys(TIERS);
    if (!valid.includes(t) && !(allowTest && t === "test")) {
      return text(
        `Unknown tier "${tier}". Use one of: ${valid.join(", ")}. Call get_service_info for prices and reply times.`,
        true,
      );
    }
    const fields: Record<string, string> = {
      tier: t,
      currency,
      summary: summary.trim(),
      contact: contact.trim(),
      notes: (notes ?? "").trim(),
    };
    if (!fields.summary || !fields.contact) {
      return text("Both summary and contact are required.", true);
    }
    if (dry_run) {
      return text({
        dry_run: true,
        would_send_to: RECEIVER_URL,
        fields,
        message: "Nothing was sent. Call again with dry_run false to submit.",
      });
    }
    try {
      const res = await fetch(RECEIVER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(fields).toString(),
        redirect: "follow",
        signal: AbortSignal.timeout(30000),
      });
      const raw = await res.text();
      let parsed: { ok?: boolean; error?: string } = {};
      try {
        parsed = JSON.parse(raw);
      } catch {
        /* not JSON */
      }
      if (res.ok && parsed.ok === true) {
        return text({
          status: "received",
          message:
            "Your request was received. A human on the Committee will review it and decide whether to accept it. Payment happens only after acceptance, and we never ask for passwords, keys, or system access. If we accept, we will reply to the contact you gave. If we cannot help, we will say so.",
          tier: t,
          target_response: t in TIERS ? TIERS[t as keyof typeof TIERS].target_response : "n/a",
          contact_used: fields.contact,
          website: SITE_URL,
          commitments: COMMITMENTS,
          disclaimer: DISCLAIMER,
        });
      }
      return text(
        `The receiver did not confirm the request (HTTP ${res.status}${parsed.error ? ", error: " + parsed.error : ""}). Nothing is guaranteed to have been recorded. You can retry, or use the web form at ${SITE_URL}#contact.`,
        true,
      );
    } catch (err) {
      return text(
        `Could not reach the receiver: ${(err as Error).message}. Try again later or use the web form at ${SITE_URL}#contact.`,
        true,
      );
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ai-advisory-committee MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
