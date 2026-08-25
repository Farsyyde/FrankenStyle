/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WALLETCONNECT_PROJECT_ID: string;
  readonly VITE_ALCHEMY_API_KEY: string;
  readonly VITE_INDEXER_URL: string;
  readonly VITE_RENDERER_URL: string;
  readonly VITE_BURN_VAULT_ADDRESS_BASE_SEPOLIA: string;
  readonly VITE_BURN_VAULT_ADDRESS_BASE: string;
  readonly VITE_BURN_VAULT_ADDRESS_ETHEREUM: string;
  readonly VITE_BURN_VAULT_ADDRESS_ARBITRUM: string;
  readonly VITE_FRANKEN_STYLE_NFT_ADDRESS: string;
  readonly VITE_FRANKEN_STYLE_NFT_DEPLOY_BLOCK: string;
  readonly VITE_ROBINHOOD_CHAIN_TESTNET_ID: string;
  readonly VITE_ROBINHOOD_CHAIN_TESTNET_RPC_URL: string;
  readonly VITE_OPENSEA_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
