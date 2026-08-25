const PINATA_PIN_FILE_URL = "https://api.pinata.cloud/pinning/pinFileToIPFS";

export function pinningEnabled(): boolean {
  return Boolean(process.env.PINATA_JWT);
}

/**
 * Pins a composited image to IPFS via Pinata so the final asset survives independent
 * of this renderer staying up, per the spec ("S3/IPFS pinning for the final asset").
 * Returns an `ipfs://<cid>` URI on success, or `null` if PINATA_JWT isn't configured
 * or the upload fails — callers should fall back to serving the image directly from
 * this service's own `/image/:tokenId` route in that case.
 */
export async function pinImage(buffer: Buffer, filename: string): Promise<string | null> {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) return null;

  try {
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: "image/png" }), filename);
    form.append("pinataMetadata", JSON.stringify({ name: filename }));

    const res = await fetch(PINATA_PIN_FILE_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}` },
      body: form,
    });

    if (!res.ok) {
      console.error(`[renderer] Pinata upload failed (${res.status}): ${await res.text()}`);
      return null;
    }

    const { IpfsHash } = (await res.json()) as { IpfsHash: string };
    return `ipfs://${IpfsHash}`;
  } catch (err) {
    console.error("[renderer] Pinata upload error:", err);
    return null;
  }
}

/** In-memory cache of tokenId -> pinned ipfs:// URI. A minted token's traits/image never
 * change, so once pinned there's no reason to re-upload on subsequent requests. This is
 * process-local and resets on restart — fine for v1, back it with a small DB table
 * (or just re-derive: check Pinata's pinList for a matching name) if that matters. */
const pinnedImageCache = new Map<string, string>();

export async function getOrPinImage(
  tokenId: bigint,
  renderIfMissing: () => Promise<Buffer>
): Promise<string | null> {
  if (!pinningEnabled()) return null;

  const cached = pinnedImageCache.get(tokenId.toString());
  if (cached) return cached;

  const buffer = await renderIfMissing();
  const uri = await pinImage(buffer, `frankenstyle-${tokenId}.png`);
  if (uri) pinnedImageCache.set(tokenId.toString(), uri);
  return uri;
}
