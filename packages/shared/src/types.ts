import type { Address, Hex } from "viem";

/** A single trait crawled from a source NFT's metadata (tokenURI JSON `attributes`). */
export interface Trait {
  traitType: string;
  value: string;
  /** Share of tokens in the collection that carry this exact trait value, in [0, 1]. Lower = rarer. */
  rarity?: number;
}

/** One parent NFT contributed to a fusion request. */
export interface FusionParent {
  chainId: number;
  collection: Address;
  tokenId: string;
  traits: Trait[];
}

/** Mirrors BurnVault.FusionStatus. */
export type FusionStatus = "none" | "locked" | "completed" | "reclaimed";

/** A `FusionRequested` event, as consumed by the relayer. */
export interface FusionRequestedEvent {
  requestId: Hex;
  user: Address;
  collections: Address[];
  tokenIds: string[];
  sourceChainId: number;
  blockNumber: bigint;
  transactionHash: Hex;
}

/** Output of the fusion logic: the derived trait set for the new FrankenStyle token. */
export interface FusedTraitSet {
  traitTypes: string[];
  traitValues: string[];
  sourceChainId: number;
  parentCollections: Address[];
  parentTokenIds: string[];
}

/** Row shape for the relayer's idempotency/audit table. */
export interface FusionJobRecord {
  requestId: Hex;
  sourceChainId: number;
  user: Address;
  status: "pending" | "verified" | "minting" | "completed" | "failed";
  attempts: number;
  newTokenId?: string;
  mintTxHash?: Hex;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

/** ERC-721 metadata JSON shape returned by the renderer service. */
export interface Erc721Metadata {
  name: string;
  description: string;
  image: string;
  attributes: Array<{ trait_type: string; value: string }>;
}
