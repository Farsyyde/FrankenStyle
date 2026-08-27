import { generateNonce, SiweMessage } from "siwe";

const NONCE_TTL_MS = 5 * 60 * 1000;
// In-memory nonce store: fine for a single backend instance, won't survive
// restarts or work across multiple instances. Move to Redis before scaling out.
const nonces = new Map<string, number>();

export function issueNonce(): string {
  const nonce = generateNonce();
  nonces.set(nonce, Date.now() + NONCE_TTL_MS);
  cleanupExpired();
  return nonce;
}

function cleanupExpired() {
  const now = Date.now();
  for (const [nonce, expiresAt] of nonces) {
    if (expiresAt < now) nonces.delete(nonce);
  }
}

export async function verifySiwe(
  message: string,
  signature: string
): Promise<{ address: string }> {
  const siweMessage = new SiweMessage(message);
  const nonce = siweMessage.nonce;

  const expiresAt = nonces.get(nonce);
  if (!expiresAt || expiresAt < Date.now()) {
    throw new Error("Invalid or expired nonce");
  }

  const result = await siweMessage.verify({ signature, nonce });
  if (!result.success) {
    throw new Error("Signature verification failed");
  }

  nonces.delete(nonce);
  return { address: result.data.address.toLowerCase() };
}
