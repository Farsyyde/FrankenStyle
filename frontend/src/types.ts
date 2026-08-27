export interface User {
  id: string;
  wallet_address: string;
  username: string | null;
  fud_score: number;
  created_at: string;
}

export type Chain = "ethereum" | "solana" | "base" | "bsc" | "arbitrum" | "polygon" | "other";

export const CHAINS: { value: Chain; label: string }[] = [
  { value: "ethereum", label: "Ethereum" },
  { value: "base", label: "Base" },
  { value: "arbitrum", label: "Arbitrum" },
  { value: "polygon", label: "Polygon" },
  { value: "bsc", label: "BSC" },
  { value: "solana", label: "Solana" },
  { value: "other", label: "Other" },
];

export interface Socials {
  website?: string;
  twitter?: string;
  telegram?: string;
  discord?: string;
}

export interface Project {
  id: string;
  name: string;
  chain: Chain;
  contract_address: string;
  socials: Socials;
  submitted_by: string;
  created_at: string;
  submitter_username: string | null;
  submitter_wallet: string;
}
