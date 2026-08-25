import { createPublicClient, http, type Address } from "viem";
import { sourceChains } from "@frankenstyle/shared";
import { pool } from "./db.js";
import { collectionWhitelist, type WhitelistedCollection } from "./collections.config.js";
import { resolveUri } from "./ipfs.js";
import { mapWithConcurrency } from "./concurrency.js";

/** Concurrent tokenURI-fetch + IPFS-gateway requests per collection while crawling. */
const CRAWL_CONCURRENCY = Number(process.env.CRAWL_CONCURRENCY ?? 8);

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

/** Maps sourceChains' record keys (packages/shared/src/chains.ts) to the env var
 * that carries that chain's RPC URL — keeps .env.example and this in sync manually. */
const RPC_ENV_VAR: Record<string, string> = {
  ethereum: "ETHEREUM_RPC_URL",
  base: "BASE_RPC_URL",
  baseSepolia: "BASE_SEPOLIA_RPC_URL",
  arbitrum: "ARBITRUM_RPC_URL",
  arbitrumSepolia: "ARBITRUM_SEPOLIA_RPC_URL",
};

function clientFor(chainId: number) {
  const chainKey = Object.keys(sourceChains).find((key) => sourceChains[key].chain.id === chainId);
  if (!chainKey) throw new Error(`No source chain configured for chainId ${chainId}`);

  const envVar = RPC_ENV_VAR[chainKey];
  const rpcUrl = envVar ? process.env[envVar] : undefined;
  if (envVar && !rpcUrl) {
    console.warn(`[crawler] ${envVar} is not set — falling back to ${chainKey}'s public default RPC.`);
  }

  return createPublicClient({ chain: sourceChains[chainKey].chain, transport: http(rpcUrl) });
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

/** Resolves the set of token ids to crawl: the whitelist's explicit list if given,
 * otherwise 1..totalSupply() read from the contract. */
async function resolveTokenIds(
  client: ReturnType<typeof clientFor>,
  entry: WhitelistedCollection,
  address: Address
): Promise<{ tokenIds: bigint[]; totalSupply: number | null }> {
  if (entry.tokenIds?.length) {
    const tokenIds = entry.tokenIds.map((id) => BigInt(id));
    return { tokenIds, totalSupply: tokenIds.length };
  }

  const totalSupply = await client
    .readContract({ address, abi: erc721Abi, functionName: "totalSupply" })
    .catch(() => null);

  if (totalSupply === null) {
    return { tokenIds: [], totalSupply: null };
  }

  return {
    tokenIds: Array.from({ length: Number(totalSupply) }, (_, i) => BigInt(i + 1)),
    totalSupply: Number(totalSupply),
  };
}

async function crawlToken(
  client: ReturnType<typeof clientFor>,
  entry: WhitelistedCollection,
  address: Address,
  tokenId: bigint
): Promise<void> {
  const tokenUri = await client
    .readContract({ address, abi: erc721Abi, functionName: "tokenURI", args: [tokenId] })
    .catch(() => null);
  if (!tokenUri) return;

  const metadata = await fetchMetadata(tokenUri);
  if (!metadata) return;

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

async function crawlCollection(entry: WhitelistedCollection): Promise<void> {
  const client = clientFor(entry.chainId);
  const address = entry.address as Address;

  const { tokenIds, totalSupply } = await resolveTokenIds(client, entry, address);

  if (tokenIds.length === 0) {
    console.warn(
      `[crawler] ${entry.name} (${address}) has no totalSupply() and no explicit tokenIds configured — skipping.`
    );
    return;
  }

  await pool.query(
    `INSERT INTO collections (chain_id, address, name, total_supply, last_crawled_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (chain_id, address)
     DO UPDATE SET name = $3, total_supply = $4, last_crawled_at = now()`,
    [entry.chainId, address.toLowerCase(), entry.name, totalSupply]
  );

  await mapWithConcurrency(tokenIds, CRAWL_CONCURRENCY, (tokenId) =>
    crawlToken(client, entry, address, tokenId).catch((err) =>
      console.error(`[crawler] error crawling ${entry.name} #${tokenId}:`, err)
    )
  );

  console.log(`[crawler] finished ${entry.name} (${address}) on chain ${entry.chainId} — ${tokenIds.length} tokens`);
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
