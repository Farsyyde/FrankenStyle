import "dotenv/config";
import { type Address, type Chain } from "viem";
import { baseSepolia } from "viem/chains";
import { robinhoodChainTestnet } from "@frankenstyle/shared";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export interface SourceChainRuntimeConfig {
  chain: Chain;
  rpcUrl: string;
  burnVaultAddress: Address;
}

/**
 * v1 wires a single source chain (Base Sepolia) end-to-end per the suggested build
 * order in the spec. Add Ethereum/Arbitrum mainnet+testnet entries here as they're
 * deployed — the listener/worker are already chain-agnostic.
 */
export function loadSourceChains(): SourceChainRuntimeConfig[] {
  const chains: SourceChainRuntimeConfig[] = [];

  if (process.env.BURN_VAULT_ADDRESS_BASE_SEPOLIA) {
    chains.push({
      chain: baseSepolia,
      rpcUrl: requireEnv("BASE_SEPOLIA_RPC_URL"),
      burnVaultAddress: process.env.BURN_VAULT_ADDRESS_BASE_SEPOLIA as Address,
    });
  }

  if (chains.length === 0) {
    throw new Error(
      "No source chains configured. Set BURN_VAULT_ADDRESS_BASE_SEPOLIA (+ BASE_SEPOLIA_RPC_URL) at minimum."
    );
  }

  return chains;
}

export const destinationConfig = {
  chain: robinhoodChainTestnet,
  rpcUrl: requireEnv("ROBINHOOD_CHAIN_TESTNET_RPC_URL"),
  frankenStyleNftAddress: requireEnv("FRANKEN_STYLE_NFT_ADDRESS") as Address,
};

export const relayerConfig = {
  privateKey: requireEnv("RELAYER_PRIVATE_KEY") as `0x${string}`,
  indexerUrl: process.env.INDEXER_URL ?? "http://localhost:4001",
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS ?? 15_000),
  maxMintAttempts: Number(process.env.MAX_MINT_ATTEMPTS ?? 5),
  bundlerRpcUrl: process.env.BUNDLER_RPC_URL,
  paymasterUrl: process.env.PAYMASTER_URL,
};
