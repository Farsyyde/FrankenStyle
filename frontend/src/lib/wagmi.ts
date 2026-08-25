import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { base, baseSepolia, mainnet, arbitrum } from "wagmi/chains";
import { defineChain } from "viem";

// TODO: replace with Robinhood Chain's real chain id/RPC once published — see
// packages/shared/src/chains.ts for the same placeholder used by the backend services.
const robinhoodChainTestnet = defineChain({
  id: Number(import.meta.env.VITE_ROBINHOOD_CHAIN_TESTNET_ID || 0),
  name: "Robinhood Chain Testnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [import.meta.env.VITE_ROBINHOOD_CHAIN_TESTNET_RPC_URL || "https://testnet-rpc.robinhoodchain.example"] },
  },
  testnet: true,
});

export const wagmiConfig = getDefaultConfig({
  appName: "FrankenStyle",
  projectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "",
  chains: [base, baseSepolia, mainnet, arbitrum, robinhoodChainTestnet],
  ssr: false,
});

export { robinhoodChainTestnet };
