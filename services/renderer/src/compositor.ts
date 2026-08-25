import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { TokenTraits } from "./traits.js";

const CANVAS_SIZE = 1000;
const layersDir = process.env.LAYER_ASSETS_DIR ?? "./assets/layers";

function layerPath(traitType: string, value: string): string {
  return path.join(layersDir, traitType, `${value}.png`);
}

async function placeholderImage(tokenId: bigint, traits: TokenTraits): Promise<Buffer> {
  const label = traits.traitTypes.map((t, i) => `${t}: ${traits.traitValues[i]}`).join("\n");
  const svg = `
    <svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6d28d9"/>
          <stop offset="100%" stop-color="#db2777"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)"/>
      <text x="50" y="80" font-family="monospace" font-size="36" fill="white">FrankenStyle #${tokenId}</text>
      <text x="50" y="140" font-family="monospace" font-size="20" fill="white" xml:space="preserve">${label
        .split("\n")
        .map((line, i) => `<tspan x="50" dy="${i === 0 ? 0 : 28}">${line}</tspan>`)
        .join("")}</text>
    </svg>
  `;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * Composites the final token image by stacking one PNG layer per trait, in trait
 * declaration order (background first). Falls back to a generated placeholder for
 * any trait whose layer asset doesn't exist yet, so this endpoint works before the
 * real art pipeline is in place — see LAYER_ASSETS_DIR in .env.example.
 */
export async function renderImage(tokenId: bigint, traits: TokenTraits): Promise<Buffer> {
  const layers = traits.traitTypes
    .map((traitType, i) => layerPath(traitType, traits.traitValues[i]))
    .filter((p) => existsSync(p));

  if (layers.length === 0) {
    return placeholderImage(tokenId, traits);
  }

  const base = sharp({
    create: {
      width: CANVAS_SIZE,
      height: CANVAS_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });

  return base.composite(layers.map((input) => ({ input }))).png().toBuffer();
}
