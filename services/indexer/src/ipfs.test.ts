import { describe, expect, it } from "vitest";
import { resolveUri } from "./ipfs.js";

describe("resolveUri", () => {
  it("rewrites ipfs:// URIs through the configured gateway", () => {
    expect(resolveUri("ipfs://bafybeigdyrzt/1.json", "https://ipfs.io/ipfs/")).toBe(
      "https://ipfs.io/ipfs/bafybeigdyrzt/1.json"
    );
  });

  it("strips a redundant ipfs/ segment after the scheme", () => {
    expect(resolveUri("ipfs://ipfs/bafybeigdyrzt/1.json", "https://ipfs.io/ipfs/")).toBe(
      "https://ipfs.io/ipfs/bafybeigdyrzt/1.json"
    );
  });

  it("normalizes a gateway URL missing a trailing slash", () => {
    expect(resolveUri("ipfs://bafybeigdyrzt", "https://ipfs.io/ipfs")).toBe(
      "https://ipfs.io/ipfs/bafybeigdyrzt"
    );
  });

  it("passes non-ipfs URIs through unchanged", () => {
    expect(resolveUri("https://example.com/1.json", "https://ipfs.io/ipfs/")).toBe(
      "https://example.com/1.json"
    );
  });
});
