import type { Address } from "viem";
import { base, baseSepolia, mainnet, arbitrum } from "wagmi/chains";
import type { Chain } from "viem";

export interface ConfiguredSourceChain {
  chain: Chain;
  burnVaultAddress: Address;
}

/**
 * Source chains the frontend can actually fuse from — only chains with a deployed
 * BurnVault address configured show up in the picker. Starts with Base Sepolia per
 * the spec's suggested build order; add the corresponding VITE_BURN_VAULT_ADDRESS_*
 * env var here as each additional chain's BurnVault is deployed.
 */
function loadConfiguredSourceChains(): ConfiguredSourceChain[] {
  const candidates: Array<{ chain: Chain; address: string | undefined }> = [
    { chain: baseSepolia, address: import.meta.env.VITE_BURN_VAULT_ADDRESS_BASE_SEPOLIA },
    { chain: base, address: import.meta.env.VITE_BURN_VAULT_ADDRESS_BASE },
    { chain: mainnet, address: import.meta.env.VITE_BURN_VAULT_ADDRESS_ETHEREUM },
    { chain: arbitrum, address: import.meta.env.VITE_BURN_VAULT_ADDRESS_ARBITRUM },
  ];

  return candidates
    .filter((c): c is { chain: Chain; address: string } => Boolean(c.address))
    .map((c) => ({ chain: c.chain, burnVaultAddress: c.address as Address }));
}

export const configuredSourceChains = loadConfiguredSourceChains();
