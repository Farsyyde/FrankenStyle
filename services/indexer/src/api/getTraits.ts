import type { Request, Response } from "express";
import { z } from "zod";
import type { Trait } from "@frankenstyle/shared";
import { pool } from "../db.js";

const paramsSchema = z.object({
  chainId: z.coerce.number().int().positive(),
  collection: z.string().min(1),
  tokenId: z.string().min(1),
});

/** GET /internal/traits/:chainId/:collection/:tokenId -> Trait[] */
export async function getTraits(req: Request, res: Response): Promise<void> {
  const parsed = paramsSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid params", details: parsed.error.flatten() });
    return;
  }
  const { chainId, collection, tokenId } = parsed.data;
  const address = collection.toLowerCase();

  const traitsResult = await pool.query<{ trait_type: string; value: string }>(
    `SELECT trait_type, value FROM traits WHERE chain_id = $1 AND collection = $2 AND token_id = $3`,
    [chainId, address, tokenId]
  );

  if (traitsResult.rowCount === 0) {
    res.status(404).json({ error: "token not indexed", chainId, collection: address, tokenId });
    return;
  }

  const supplyResult = await pool.query<{ total_supply: number | null }>(
    `SELECT total_supply FROM collections WHERE chain_id = $1 AND address = $2`,
    [chainId, address]
  );
  const totalSupply = supplyResult.rows[0]?.total_supply ?? null;

  const traits: Trait[] = [];
  for (const row of traitsResult.rows) {
    let rarity: number | undefined;
    if (totalSupply) {
      const countResult = await pool.query<{ count: string }>(
        `SELECT count(*) FROM traits WHERE chain_id = $1 AND collection = $2 AND trait_type = $3 AND value = $4`,
        [chainId, address, row.trait_type, row.value]
      );
      rarity = Number(countResult.rows[0]?.count ?? 0) / totalSupply;
    }
    traits.push({ traitType: row.trait_type, value: row.value, rarity });
  }

  res.json({ chainId, collection: address, tokenId, traits });
}
