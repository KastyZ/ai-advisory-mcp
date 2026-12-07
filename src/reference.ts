// Reference numbers look like AA-2026-K7QM. The 4 characters avoid look-alikes (no I, O, 0, 1).
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 characters

export const REFERENCE_PATTERN = /^AA-\d{4}-[2-9A-HJ-NP-Z]{4}$/;

export function generateReference(now: Date = new Date()): string {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = "";
  for (const b of bytes) suffix += ALPHABET[b & 31];
  return `AA-${now.getUTCFullYear()}-${suffix}`;
}

export function normalizeReference(input: string): string {
  return input.trim().toUpperCase();
}

export function isValidReference(input: string): boolean {
  return REFERENCE_PATTERN.test(normalizeReference(input));
}
