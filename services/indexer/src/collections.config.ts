import type { Address } from "viem";

/**
 * Curated, per-chain collection whitelist. Only collections listed here are crawled
 * and eligible as fusion inputs (BurnVault's on-chain allowlist should mirror this).
 * Start small and expand deliberately — every entry here is a promise that the
 * indexer has good trait data for it.
 */
export interface WhitelistedCollection {
  chainId: number;
  address: Address;
  name: string;
  /**
   * Explicit token ids to crawl, for collections that aren't sequentially numbered
   * from 1 (or don't implement ERC721Enumerable's `totalSupply()` at all). When
   * omitted, the crawler falls back to reading `totalSupply()` and walking 1..supply.
   */
  tokenIds?: string[];
}

export const collectionWhitelist: WhitelistedCollection[] = [
  // Example placeholder entries for Base Sepolia — replace with real test collections
  // before running the crawler, or add real mainnet collections when going live.
  // { chainId: 84532, address: "0x0000000000000000000000000000000000dEaD", name: "Example Collection" },
];
