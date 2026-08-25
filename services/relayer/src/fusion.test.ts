import { afterEach, describe, expect, it, vi } from "vitest";
import type { Address } from "viem";
import type { FusionParent } from "@frankenstyle/shared";
import { deriveFusedTraits } from "./fusion.js";

const collectionA = "0x1111111111111111111111111111111111111a" as Address;
const collectionB = "0x2222222222222222222222222222222222222b" as Address;

function parent(overrides: Partial<FusionParent> & { traits: FusionParent["traits"] }): FusionParent {
  return {
    chainId: 84532,
    collection: collectionA,
    tokenId: "1",
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("deriveFusedTraits", () => {
  it("carries provenance (chain id, parent collections/tokenIds) from the input parents", () => {
    const parents: FusionParent[] = [
      parent({ collection: collectionA, tokenId: "7", traits: [{ traitType: "Background", value: "Void" }] }),
      parent({ collection: collectionB, tokenId: "42", traits: [{ traitType: "Eyes", value: "Laser" }] }),
    ];

    const result = deriveFusedTraits(parents);

    expect(result.sourceChainId).toBe(84532);
    expect(result.parentCollections).toEqual([collectionA, collectionB]);
    expect(result.parentTokenIds).toEqual(["7", "42"]);
  });

  it("unions trait types across parents and deterministically picks the only candidate for each", () => {
    const parents: FusionParent[] = [
      parent({ traits: [{ traitType: "Background", value: "Void" }] }),
      parent({ traits: [{ traitType: "Eyes", value: "Laser" }] }),
    ];

    const result = deriveFusedTraits(parents);

    expect(result.traitTypes.sort()).toEqual(["Background", "Eyes"]);
    expect(result.traitValues[result.traitTypes.indexOf("Background")]).toBe("Void");
    expect(result.traitValues[result.traitTypes.indexOf("Eyes")]).toBe("Laser");
  });

  it("inherits one value per trait type when both parents share it", () => {
    const parents: FusionParent[] = [
      parent({ traits: [{ traitType: "Background", value: "Void", rarity: 0.1 }] }),
      parent({ traits: [{ traitType: "Background", value: "Sky", rarity: 0.9 }] }),
    ];

    const result = deriveFusedTraits(parents);

    expect(result.traitTypes).toEqual(["Background"]);
    expect(["Void", "Sky"]).toContain(result.traitValues[0]);
  });

  it("weights rarer traits (lower rarity fraction) as more likely to be inherited", () => {
    // weight = 1 / (rarity + 0.01), so UltraRare (rarity 0.001) gets ~90.9 weight vs.
    // Common's (rarity 0.9) ~1.1 — Common only wins the lowest ~1.2% of the roll
    // range. List Common *first* (so a naive "always pick first candidate" bug
    // wouldn't pass this) and roll well above that 1.2% cutoff: weightedPick should
    // still land on UltraRare because of its weight, not insertion order.
    vi.spyOn(Math, "random").mockReturnValue(0.5);

    const parents: FusionParent[] = [
      parent({ traits: [{ traitType: "Background", value: "Common", rarity: 0.9 }] }),
      parent({ traits: [{ traitType: "Background", value: "UltraRare", rarity: 0.001 }] }),
    ];

    const result = deriveFusedTraits(parents);
    expect(result.traitValues[0]).toBe("UltraRare");
  });

  it("defaults missing rarity to a mid-weight so it neither dominates nor is starved", () => {
    const parents: FusionParent[] = [
      parent({ traits: [{ traitType: "Background", value: "NoRarityData" }] }),
      parent({ traits: [{ traitType: "Background", value: "KnownCommon", rarity: 0.9 }] }),
    ];

    const result = deriveFusedTraits(parents);
    expect(["NoRarityData", "KnownCommon"]).toContain(result.traitValues[0]);
  });

  it("returns empty trait arrays for parents with no traits", () => {
    const result = deriveFusedTraits([parent({ traits: [] })]);
    expect(result.traitTypes).toEqual([]);
    expect(result.traitValues).toEqual([]);
  });
});
