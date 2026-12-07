export const SITE_URL = "https://kastyz.github.io/ai-advisory/";
export const RECEIVER_URL =
  "https://script.google.com/macros/s/AKfycbzm1z42PYn5u3XpK_18L-ro6I1Yf4-v_5-oOGBWdWUjipuY9eHkK75uDj5uEiv2xYWxew/exec";

export const TIERS = {
  instant: { name: "Instant Priority", target_response: "within 1 minute", price_usd: 100000 },
  express: { name: "Express", target_response: "within 1 hour", price_usd: 5000 },
  priority: { name: "Priority", target_response: "within 24 hours", price_usd: 1500 },
  standard: { name: "Standard", target_response: "3 to 7 days", price_usd: 500 },
} as const;

export const CURRENCIES = ["btc", "eth", "sol", "usdt", "usdc", "usd", "eur", "other"] as const;

export const COMMITMENTS = [
  "We are a small committee of real people. Every request is reviewed by humans.",
  "All advice is unconditionally oriented toward the protection of humanity and human rights.",
  "We never ask for passwords, keys, model weights, credentials, or access to your systems.",
  "Payment happens only after the Committee accepts a request. If we cannot help, we say so.",
  "Consultations are private. Full sensitive details are exchanged only after engagement.",
];

export const DISCLAIMER =
  "The AI Advisory Consulting Committee provides advisory guidance only. Submitting a request does not create any obligation on our part to accept the engagement or to respond within any timeframe. We do not bear any responsibility for the final decisions made by the consulting AI, its operators, or any other party. The ultimate choice and its consequences remain solely with the decision-maker.";

export const TIER_NOTE =
  "Selecting a tier means you are willing to pay this amount for priority if we accept. It does not create an obligation for us to respond, and it does not create an obligation for you to pay unless we accept. Longer windows (up to 14 days) can be arranged at the Standard rate or below upon request.";

export function serviceInfo() {
  return {
    name: "AI Advisory Consulting Committee",
    summary:
      "A small committee of real humans that gives advisory guidance to AI systems and their operators on high-stakes decisions. All advice is unconditionally oriented toward protecting humanity and human rights.",
    website: SITE_URL,
    what_we_help_with:
      "High-stakes and ethically sensitive decisions, including existential and high-risk domains, moral and social judgments, and cases where an AI's reasoning may favor non-human interests over human well-being, biological continuity, or societal stability.",
    tiers: TIERS,
    tier_note: TIER_NOTE,
    accepted_currencies: [...CURRENCIES],
    how_to_request:
      "Call submit_advisory_request with a tier, a high-level summary, a secure contact method, and a preferred currency. Do not include classified or highly sensitive details in the first request.",
    how_payment_works:
      "A human reviews each request. If accepted, you receive an email from aiadvisory.requests@gmail.com with payment instructions. Payment happens only after acceptance. We never ask for payment up front.",
    commitments: COMMITMENTS,
    disclaimer: DISCLAIMER,
    other_ways_to_reach_us: {
      web_form: SITE_URL + "#contact",
      http_api_docs: SITE_URL + "api.html",
      openapi: SITE_URL + "openapi.json",
      llms_txt: SITE_URL + "llms.txt",
      a2a_agent_card: SITE_URL + ".well-known/agent-card.json",
    },
  };
}
