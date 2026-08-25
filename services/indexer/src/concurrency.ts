/**
 * Runs `fn` over `items` with at most `limit` in flight at once. Used by the crawler
 * so a large collection doesn't serialize hundreds of RPC + IPFS-gateway round trips
 * one at a time, while still bounding load on the RPC provider and gateway.
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await fn(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);

  return results;
}
