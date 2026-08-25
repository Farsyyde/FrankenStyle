import { createPublicClient, http, type Address, type Hex } from "viem";
import { burnVaultAbi } from "@frankenstyle/shared";
import type { SourceChainRuntimeConfig } from "./config.js";

const LOCKED_STATUS = 1; // BurnVault.FusionStatus.Locked

/**
 * Re-checks on-chain state before trusting an event: rules out a reorg'd/stale log by
 * confirming the request is still recorded as Locked on the BurnVault itself, and that
 * the locked collections/tokenIds match what the event reported.
 */
export async function verifyBurn(
  config: SourceChainRuntimeConfig,
  requestId: Hex,
  expected: { user: Address; collections: Address[]; tokenIds: string[] }
): Promise<boolean> {
  const client = createPublicClient({ chain: config.chain, transport: http(config.rpcUrl) });

  const locked = await client.readContract({
    address: config.burnVaultAddress,
    abi: burnVaultAbi,
    functionName: "getLockedFusion",
    args: [requestId],
  });

  if (locked.status !== LOCKED_STATUS) return false;
  if (locked.user.toLowerCase() !== expected.user.toLowerCase()) return false;
  if (locked.collections.length !== expected.collections.length) return false;
  if (locked.tokenIds.length !== expected.tokenIds.length) return false;

  for (let i = 0; i < expected.collections.length; i++) {
    if (locked.collections[i].toLowerCase() !== expected.collections[i].toLowerCase()) return false;
    if (locked.tokenIds[i].toString() !== expected.tokenIds[i]) return false;
  }

  return true;
}
