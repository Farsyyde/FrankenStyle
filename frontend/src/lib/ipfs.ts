/** Resolves an `ipfs://` URI (as returned by the renderer once Pinata pinning is
 * configured — see services/renderer/src/pinning.ts) to a browser-fetchable gateway
 * URL. Non-IPFS URIs pass through unchanged. */
export function resolveIpfsUri(uri: string, gateway = "https://ipfs.io/ipfs/"): string {
  if (uri.startsWith("ipfs://")) {
    return gateway + uri.slice("ipfs://".length).replace(/^ipfs\//, "");
  }
  return uri;
}
