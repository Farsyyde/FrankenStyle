import type { Address } from "viem";
import type { FusedTraitSet, FusionParent, Trait } from "@frankenstyle/shared";

interface ParentRef {
  chainId: number;
  collection: Address;
  tokenId: string;
}

/** Pulls each parent's traits from the indexer's internal API. */
export async function fetchParentTraits(indexerUrl: string, parents: ParentRef[]): Promise<FusionParent[]> {
  const results: FusionParent[] = [];

  for (const parent of parents) {
    const url = `${indexerUrl}/internal/traits/${parent.chainId}/${parent.collection}/${parent.tokenId}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(
        `Indexer has no traits for ${parent.collection}#${parent.tokenId} on chain ${parent.chainId} (${res.status})`
      );
    }
    const body = (await res.json()) as { traits: Trait[] };
    results.push({ ...parent, traits: body.traits });
  }

  return results;
}

const EPSILON = 0.01;

/**
 * v1 fusion logic ("trait inheritance" per spec): for every trait type present across
 * the parents, inherit one value, weighted so rarer parent traits are more likely to
 * survive into the child (weight = 1 / (rarity + epsilon); unknown rarity defaults to
 * a mid-value so it doesn't dominate or get starved).
 *
 * Randomness source: Math.random() for v1 scaffolding only. Before mainnet, replace
 * this with Chainlink VRF (if available on Robinhood Chain) or an off-chain
 * commit-reveal scheme so trait assignment can't be biased by the relayer operator
 * or predicted by users before locking their NFTs — see docs/ARCHITECTURE.md.
 */
export function deriveFusedTraits(parents: FusionParent[]): FusedTraitSet {
  const byTraitType = new Map<string, Array<{ value: string; weight: number }>>();

  for (const parent of parents) {
    for (const trait of parent.traits) {
      const rarity = trait.rarity ?? 0.5;
      const weight = 1 / (rarity + EPSILON);
      const bucket = byTraitType.get(trait.traitType) ?? [];
      bucket.push({ value: trait.value, weight });
      byTraitType.set(trait.traitType, bucket);
    }
  }

  const traitTypes: string[] = [];
  const traitValues: string[] = [];

  for (const [traitType, candidates] of byTraitType) {
    traitTypes.push(traitType);
    traitValues.push(weightedPick(candidates));
  }

  return {
    traitTypes,
    traitValues,
    sourceChainId: parents[0]?.chainId ?? 0,
    parentCollections: parents.map((p) => p.collection),
    parentTokenIds: parents.map((p) => p.tokenId),
  };
}

function weightedPick(candidates: Array<{ value: string; weight: number }>): string {
  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (roll <= 0) return candidate.value;
  }
  return candidates[candidates.length - 1].value;
}
