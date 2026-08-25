import express from "express";
import type { Erc721Metadata } from "@frankenstyle/shared";
import { getOnChainTraits, type TokenTraits } from "./traits.js";
import { renderImage } from "./compositor.js";
import { getOrPinImage } from "./pinning.js";

const app = express();

app.get("/healthz", (_req, res) => res.json({ ok: true }));

app.get("/metadata/:tokenId", async (req, res) => {
  try {
    const tokenId = BigInt(req.params.tokenId);
    const traits = await getOnChainTraits(tokenId);

    // Prefer a permanently pinned IPFS image when Pinata is configured, so the asset
    // survives independent of this service staying up; otherwise fall back to serving
    // the composited image directly from /image/:tokenId.
    const pinnedImage = await getOrPinImage(tokenId, () => renderImage(tokenId, traits as TokenTraits));
    const image = pinnedImage ?? `${req.protocol}://${req.get("host")}/image/${tokenId}`;

    const metadata: Erc721Metadata = {
      name: `FrankenStyle #${tokenId}`,
      description: "A fused NFT, forged from burned parent NFTs on the FrankenStyle platform.",
      image,
      attributes: traits.traitTypes.map((traitType, i) => ({
        trait_type: traitType,
        value: traits.traitValues[i],
      })),
    };

    res.json(metadata);
  } catch (err) {
    console.error(`[renderer] metadata error for token ${req.params.tokenId}:`, err);
    res.status(404).json({ error: "token not found or not yet minted" });
  }
});

app.get("/image/:tokenId", async (req, res) => {
  try {
    const tokenId = BigInt(req.params.tokenId);
    const traits = await getOnChainTraits(tokenId);
    const image = await renderImage(tokenId, traits);

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(image);
  } catch (err) {
    console.error(`[renderer] image error for token ${req.params.tokenId}:`, err);
    res.status(404).json({ error: "token not found or not yet minted" });
  }
});

const port = Number(process.env.PORT ?? 4002);
app.listen(port, () => {
  console.log(`[renderer] listening on :${port}`);
});
