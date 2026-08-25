const DEFAULT_GATEWAY = "https://ipfs.io/ipfs/";

/**
 * Resolves an `ipfs://` (or `ipfs://ipfs/`) tokenURI/image URI to a fetchable HTTPS
 * gateway URL. Non-IPFS URIs (already HTTPS, or `data:`) pass through unchanged.
 */
export function resolveUri(uri: string, gateway: string = process.env.IPFS_GATEWAY_URL ?? DEFAULT_GATEWAY): string {
  if (uri.startsWith("ipfs://")) {
    const normalizedGateway = gateway.endsWith("/") ? gateway : `${gateway}/`;
    return normalizedGateway + uri.slice("ipfs://".length).replace(/^ipfs\//, "");
  }
  return uri;
}
