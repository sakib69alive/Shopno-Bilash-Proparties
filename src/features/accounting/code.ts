import { createHash } from "node:crypto";

/**
 * A short fingerprint of the figures on a printed sheet. The same records always give the same number, so a doubtful copy can be
 * checked by printing again from the system and comparing the number and the totals.
 */
export function verificationCode(figures: unknown): string {
  const hex = createHash("sha256").update(JSON.stringify(figures)).digest("hex").slice(0, 8).toUpperCase();
  return `SB-${hex.slice(0, 4)}-${hex.slice(4)}`;
}
