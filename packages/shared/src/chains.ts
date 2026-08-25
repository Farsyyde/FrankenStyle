import { defineChain, type Chain } from "viem";
import { mainnet, base, arbitrum, baseSepolia, arbitrumSepolia } from "viem/chains";

/**
 * Robinhood Chain (destination chain) — an Arbitrum Orbit L2, gas in ETH, with
 * ERC-4337 account abstraction / gasless tx support.
 *
 * TODO: replace the placeholder id/urls below with Robinhood Chain's actual chain id
 * and RPC endpoints once they're finalized/public; this repo doesn't hardcode
 * unverified network parameters as if they were real. Testnet is a separate,
 * equally-placeholder entry until Robinhood publishes one.
 */
export const robinhoodChain = /* @__PURE__ */ defineChain({
  id: Number(process.env.ROBINHOOD_CHAIN_ID ?? 0),
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.ROBINHOOD_CHAIN_RPC_URL ?? "https://rpc.robinhoodchain.example"] },
  },
  blockExplorers: {
    default: { name: "Robinhood Chain Explorer", url: "https://explorer.robinhoodchain.example" },
  },
});

export const robinhoodChainTestnet = /* @__PURE__ */ defineChain({
  id: Number(process.env.ROBINHOOD_CHAIN_TESTNET_ID ?? 0),
  name: "Robinhood Chain Testnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: {
      http: [process.env.ROBINHOOD_CHAIN_TESTNET_RPC_URL ?? "https://testnet-rpc.robinhoodchain.example"],
    },
  },
  testnet: true,
});

export interface SourceChainConfig {
  chain: Chain;
  /** BurnVault deployment address on this chain, once deployed. */
  burnVaultAddress?: `0x${string}`;
  /** Block the BurnVault was deployed at — event-listener backfill starts here. */
  burnVaultDeployBlock?: bigint;
}

/** Supported source chains, per spec: start with Base, expand to Ethereum + Arbitrum. */
export const sourceChains: Record<string, SourceChainConfig> = {
  base: { chain: base },
  baseSepolia: { chain: baseSepolia },
  ethereum: { chain: mainnet },
  arbitrum: { chain: arbitrum },
  arbitrumSepolia: { chain: arbitrumSepolia },
};

export const destinationChain = {
  mainnet: robinhoodChain,
  testnet: robinhoodChainTestnet,
};
