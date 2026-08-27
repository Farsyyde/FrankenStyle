import { pool } from "../db/pool.js";

export interface User {
  id: string;
  wallet_address: string;
  username: string | null;
  fud_score: number;
  created_at: string;
}

export async function findOrCreateUserByWallet(walletAddress: string): Promise<User> {
  const existing = await pool.query<User>(
    "SELECT * FROM users WHERE wallet_address = $1",
    [walletAddress]
  );
  if (existing.rows[0]) return existing.rows[0];

  const created = await pool.query<User>(
    "INSERT INTO users (wallet_address) VALUES ($1) RETURNING *",
    [walletAddress]
  );
  return created.rows[0];
}

export async function getUserById(id: string): Promise<User | null> {
  const result = await pool.query<User>("SELECT * FROM users WHERE id = $1", [id]);
  return result.rows[0] ?? null;
}

export async function getUserByWallet(walletAddress: string): Promise<User | null> {
  const result = await pool.query<User>(
    "SELECT * FROM users WHERE wallet_address = $1",
    [walletAddress.toLowerCase()]
  );
  return result.rows[0] ?? null;
}

export async function setUsername(userId: string, username: string): Promise<User> {
  const result = await pool.query<User>(
    "UPDATE users SET username = $2 WHERE id = $1 RETURNING *",
    [userId, username]
  );
  if (!result.rows[0]) throw new Error("User not found");
  return result.rows[0];
}

export async function isUsernameTaken(username: string, excludeUserId: string): Promise<boolean> {
  const result = await pool.query(
    "SELECT 1 FROM users WHERE username = $1 AND id <> $2",
    [username, excludeUserId]
  );
  return (result.rowCount ?? 0) > 0;
}
