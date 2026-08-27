import { pool } from "../db/pool.js";

export const CHAINS = [
  "ethereum",
  "solana",
  "base",
  "bsc",
  "arbitrum",
  "polygon",
  "other",
] as const;
export type Chain = (typeof CHAINS)[number];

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
}

export interface ProjectWithSubmitter extends Project {
  submitter_username: string | null;
  submitter_wallet: string;
}

export async function createProject(input: {
  name: string;
  chain: Chain;
  contractAddress: string;
  socials: Socials;
  submittedBy: string;
}): Promise<Project> {
  const result = await pool.query<Project>(
    `INSERT INTO projects (name, chain, contract_address, socials, submitted_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [input.name, input.chain, input.contractAddress, JSON.stringify(input.socials), input.submittedBy]
  );
  return result.rows[0];
}

export async function listProjects(): Promise<ProjectWithSubmitter[]> {
  const result = await pool.query<ProjectWithSubmitter>(
    `SELECT p.*, u.username AS submitter_username, u.wallet_address AS submitter_wallet
     FROM projects p
     JOIN users u ON u.id = p.submitted_by
     ORDER BY p.created_at DESC`
  );
  return result.rows;
}

export async function getProjectById(id: string): Promise<ProjectWithSubmitter | null> {
  const result = await pool.query<ProjectWithSubmitter>(
    `SELECT p.*, u.username AS submitter_username, u.wallet_address AS submitter_wallet
     FROM projects p
     JOIN users u ON u.id = p.submitted_by
     WHERE p.id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findByChainAndContract(
  chain: Chain,
  contractAddress: string
): Promise<Project | null> {
  const result = await pool.query<Project>(
    "SELECT * FROM projects WHERE chain = $1 AND contract_address = $2",
    [chain, contractAddress]
  );
  return result.rows[0] ?? null;
}
