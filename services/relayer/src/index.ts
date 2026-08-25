import { loadSourceChains, relayerConfig } from "./config.js";
import { startListener } from "./listener.js";
import { processJobs } from "./worker.js";

async function main() {
  const sourceChains = loadSourceChains();
  const sourceChainsById = new Map(sourceChains.map((c) => [c.chain.id, c]));

  const unwatchers = sourceChains.map(startListener);

  console.log(`[relayer] worker polling every ${relayerConfig.pollIntervalMs}ms`);
  const workerLoop = setInterval(() => {
    processJobs(sourceChainsById).catch((err) => console.error("[worker] unexpected error:", err));
  }, relayerConfig.pollIntervalMs);

  const shutdown = () => {
    console.log("[relayer] shutting down...");
    clearInterval(workerLoop);
    unwatchers.forEach((unwatch) => unwatch());
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[relayer] fatal error:", err);
  process.exit(1);
});
