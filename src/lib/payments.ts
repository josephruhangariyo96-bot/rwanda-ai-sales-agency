export type PaymentStatus = "awaiting_payment" | "submitted" | "verified" | "rejected";

// A payment can only become "verified" after the payer submitted a transaction ID
// and an admin checked it. Nothing marks a payment paid automatically.
const ALLOWED: Record<PaymentStatus, PaymentStatus[]> = {
  awaiting_payment: ["submitted", "rejected"],
  submitted: ["verified", "rejected"],
  verified: [],
  rejected: ["submitted"],
};

export function canAdminSet(from: PaymentStatus, to: PaymentStatus, hasTransactionId: boolean): boolean {
  if (to === "verified") return from === "submitted" && hasTransactionId;
  if (to === "submitted") return false; // only the payer submits proof
  return ALLOWED[from].includes(to);
}

export function canPayerSubmitProof(status: PaymentStatus): boolean {
  return status === "awaiting_payment" || status === "rejected";
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeReference(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[(bytes[i] ?? 0) % ALPHABET.length];
  return `RAS-${s}`;
}

export type PaymentMethod = "momo" | "crypto";
// Crypto (USDT on TRON/TRC20) stays disabled until the owner saves a real receiving
// wallet. Nothing verifies blockchain transactions automatically.
export const TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
export const TX_HASH = /^(0x)?[0-9a-fA-F]{64}$/;
export function cryptoAvailable(enabled: boolean, wallet: string | null | undefined): boolean {
  return enabled && !!wallet && TRON_ADDRESS.test(wallet);
}