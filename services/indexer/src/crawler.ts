import { createPublicClient, http, type Address } from "viem";
import { sourceChains } from "@frankenstyle/shared";
import { pool } from "./db.js";
import { collectionWhitelist, type WhitelistedCollection } from "./collections.config.js";

const erc721Abi = [
  {
    type: "function",
    name: "tokenURI",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "totalSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;

const IPFS_GATEWAY = process.env.IPFS_GATEWAY_URL ?? "https://ipfs.io/ipfs/";

function resolveUri(uri: string): string {
  if (uri.startsWith("ipfs://")) {
    return IPFS_GATEWAY + uri.slice("ipfs://".length).replace(/^ipfs\//, "");
  }
  return uri;
}

function clientFor(chainId: number) {
  const entry = Object.values(sourceChains).find((c) => c.chain.id === chainId);
  if (!entry) throw new Error(`No source chain configured for chainId ${chainId}`);
  return createPublicClient({ chain: entry.chain, transport: http() });
}

interface ParsedMetadata {
  name?: string;
  image?: string;
  attributes?: Array<{ trait_type: string; value: string | number }>;
}

async function fetchMetadata(tokenUri: string): Promise<ParsedMetadata | null> {
  try {
    const res = await fetch(resolveUri(tokenUri));
    if (!res.ok) return null;
    return (await res.json()) as ParsedMetadata;
  } catch (err) {
    console.error(`[crawler] failed to fetch metadata from ${tokenUri}:`, err);
    return null;
  }
}

async function crawlCollection(entry: WhitelistedCollection): Promise<void> {
  const client = clientFor(entry.chainId);
  const address = entry.address as Address;

  const totalSupply = await client
    .readContract({ address, abi: erc721Abi, functionName: "totalSupply" })
    .catch(() => null);

  if (totalSupply === null) {
    console.warn(
      `[crawler] ${entry.name} (${address}) has no totalSupply() — configure an explicit token id range instead.`
    );
    return;
  }

  await pool.query(
    `INSERT INTO collections (chain_id, address, name, total_supply, last_crawled_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (chain_id, address)
     DO UPDATE SET name = $3, total_supply = $4, last_crawled_at = now()`,
    [entry.chainId, address.toLowerCase(), entry.name, Number(totalSupply)]
  );

  for (let tokenId = 1n; tokenId <= totalSupply; tokenId++) {
    const tokenUri = await client
      .readContract({ address, abi: erc721Abi, functionName: "tokenURI", args: [tokenId] })
      .catch(() => null);
    if (!tokenUri) continue;

    const metadata = await fetchMetadata(tokenUri);
    if (!metadata) continue;

    await pool.query(
      `INSERT INTO tokens (chain_id, collection, token_id, token_uri, metadata, fetched_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (chain_id, collection, token_id)
       DO UPDATE SET token_uri = $4, metadata = $5, fetched_at = now()`,
      [entry.chainId, address.toLowerCase(), tokenId.toString(), tokenUri, metadata]
    );

    await pool.query(`DELETE FROM traits WHERE chain_id = $1 AND collection = $2 AND token_id = $3`, [
      entry.chainId,
      address.toLowerCase(),
      tokenId.toString(),
    ]);

    for (const attr of metadata.attributes ?? []) {
      await pool.query(
        `INSERT INTO traits (chain_id, collection, token_id, trait_type, value) VALUES ($1, $2, $3, $4, $5)`,
        [entry.chainId, address.toLowerCase(), tokenId.toString(), attr.trait_type, String(attr.value)]
      );
    }
  }

  console.log(`[crawler] finished ${entry.name} (${address}) on chain ${entry.chainId}`);
}

export async function crawlAll(): Promise<void> {
  for (const entry of collectionWhitelist) {
    await crawlCollection(entry).catch((err) =>
      console.error(`[crawler] error crawling ${entry.name}:`, err)
    );
  }
}

// Allow `pnpm crawl` to run a one-shot sweep directly.
if (import.meta.url === `file://${process.argv[1]}`) {
  crawlAll()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
