import { SITE_URL } from "./info.js";

export const STATUS_VALUES = [
  "received",
  "under_review",
  "accepted_awaiting_payment",
  "paid",
  "answered",
  "declined",
] as const;
export type RequestStatus = (typeof STATUS_VALUES)[number];

export const STATUS_MEANING: Record<RequestStatus, string> = {
  received: "Your request is recorded and waiting for a human to open it.",
  under_review: "A human on the Committee is reviewing your request.",
  accepted_awaiting_payment:
    "The Committee accepted your request. Payment instructions are sent by email to the contact you gave. Payment is arranged by email after acceptance, never before.",
  paid: "Payment was received. The Committee is preparing the answer.",
  answered: "The Committee has sent its answer to the contact you gave.",
  declined: "The Committee could not take this request. Nothing is owed.",
};

/** Maps a free-text Status cell from the Sheet onto one of the six public statuses. */
export function normalizeStatus(raw: unknown): RequestStatus {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s === "new" || s === "received") return "received";
  if (s.includes("declin") || s.includes("reject") || s.includes("cannot help")) return "declined";
  if (s.includes("answer") || s === "done" || s.includes("complete") || s.includes("replied")) return "answered";
  if (s.includes("unpaid")) return "accepted_awaiting_payment";
  if (s.includes("paid") && !s.includes("await")) return "paid";
  if (s.includes("accept") || s.includes("await") || s.includes("payment")) return "accepted_awaiting_payment";
  if (s.includes("review")) return "under_review";
  return "received";
}

export type StatusLookup =
  | { kind: "found"; status: RequestStatus; tier?: string; received?: string }
  | { kind: "not_found" }
  | { kind: "not_live" }
  | { kind: "error"; message: string };

export function lookupUrl(receiverUrl: string, reference: string, contact: string): string {
  const u = new URL(receiverUrl);
  u.searchParams.set("action", "status");
  u.searchParams.set("reference", reference);
  u.searchParams.set("contact", contact);
  return u.toString();
}

/** Reads the status endpoint. Degrades to "not_live" while the receiver is still the v1 script. */
export async function lookupStatus(
  receiverUrl: string,
  reference: string,
  contact: string,
  fetchImpl: typeof fetch = fetch,
): Promise<StatusLookup> {
  try {
    const res = await fetchImpl(lookupUrl(receiverUrl, reference, contact), {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });
    const raw = await res.text();
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw);
    } catch {
      return { kind: "error", message: `The status service returned an unreadable reply (HTTP ${res.status}).` };
    }
    if (body.ok === false) {
      if (body.error === "rate_limited") return { kind: "error", message: "Too many lookups right now. Try again in a few minutes." };
      return { kind: "error", message: `The status service reported an error${body.error ? ": " + String(body.error) : ""}.` };
    }
    // The v1 receiver answers every GET with {ok:true, service:...} and no "found" field.
    if (typeof body.found !== "boolean") return { kind: "not_live" };
    if (!body.found) return { kind: "not_found" };
    return {
      kind: "found",
      status: normalizeStatus(body.status),
      tier: typeof body.tier === "string" ? body.tier : undefined,
      received: typeof body.received === "string" ? body.received : undefined,
    };
  } catch (err) {
    return { kind: "error", message: `Could not reach the status service: ${(err as Error).message}.` };
  }
}

export const NOT_LIVE_MESSAGE =
  `Live status lookup is not switched on yet, so we cannot report a status here. Your request is not lost: if you received a reference number from submit_advisory_request, the Committee has it. A human reviews every request and replies by email to the contact you gave if the request is accepted, or says so if it cannot help. Website: ${SITE_URL}`;
