import express from "express";
import { getTraits } from "./api/getTraits.js";
import { crawlAll } from "./crawler.js";
import { pool } from "./db.js";

const app = express();
app.use(express.json());

app.get("/healthz", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (err) {
    res.status(503).json({ ok: false, error: String(err) });
  }
});

// Internal API — called by the relayer, not exposed publicly.
app.get("/internal/traits/:chainId/:collection/:tokenId", getTraits);

const port = Number(process.env.PORT ?? 4001);
app.listen(port, () => {
  console.log(`[indexer] listening on :${port}`);
});

const crawlIntervalMs = Number(process.env.CRAWL_INTERVAL_MS ?? 3_600_000);
if (crawlIntervalMs > 0) {
  crawlAll().catch((err) => console.error("[indexer] initial crawl failed:", err));
  setInterval(() => {
    crawlAll().catch((err) => console.error("[indexer] scheduled crawl failed:", err));
  }, crawlIntervalMs);
}
