// The finish: one look laid over every frame after the shots, transitions and graphics are composed and before the
// captions go on, so mixed footage, boards and cards read as one film. Set it once per video in script.json:
//   "finish": { "contrast": 0.22, "sat": 0.9, "tint": "#16283A", "tintA": 0.2, "vignette": 0.34, "grain": 0.1,
//               "logo": { "file": "assets/logo.png", "corner": "tl", "w": 150, "a": 0.92 } }
// Every key is optional; leave "finish" out for no finishing pass. Captions stay clean (they are drawn after it).
import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage, type Canvas, type Image } from "@napi-rs/canvas";
import { H, PROJECT, SCRIPT, W, hash } from "./common.ts";
import type { Ctx } from "./draw.ts";

export interface FinishSpec {
  /** 0–0.5: the frame soft-lit onto itself (deeper blacks, brighter highlights). */
  contrast?: number;
  /** 0–1: 1 keeps the colour, lower pulls every shot toward the same muted palette. */
  sat?: number;
  /** A colour washed over the frame in soft light (a cool blue-grey reads as "cinema"); tintA 0–0.4. */
  tint?: string; tintA?: number;
  /** 0–0.6: darkened corners. */
  vignette?: number;
  /** 0–0.25: moving film grain. */
  grain?: number;
  /** A corner mark on every frame. `file` is relative to the project folder (or absolute). */
  logo?: { file: string; corner?: "tl" | "tr"; x?: number; y?: number; w?: number; a?: number };
}
export const FINISH = (SCRIPT as { finish?: FinishSpec }).finish;

let logo: Image | null = null;
if (FINISH?.logo?.file) {
  const f = path.resolve(PROJECT, FINISH.logo.file);
  if (fs.existsSync(f)) logo = await loadImage(f);
  else console.warn(`[finish] logo not found: ${f}`);
}
let vign: Canvas | null = null;
const grains: Canvas[] = [];
function grainTile(k: number): Canvas {
  if (grains[k]) return grains[k];
  const n = 512, c = createCanvas(n, n), x = c.getContext("2d"), img = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = 128 + (hash(i, k + 41) - 0.5) * 150;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return (grains[k] = c);
}

/** Lays the finish over `ctx` (whose canvas is `frame`). No-op when script.json has no "finish". */
export function applyFinish(ctx: Ctx, frame: Canvas, frameNo: number) {
  const f = FINISH;
  if (!f) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (f.contrast) { ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = Math.min(0.6, f.contrast); ctx.drawImage(frame, 0, 0); }
  if (f.sat !== undefined && f.sat < 1) { ctx.globalCompositeOperation = "saturation"; ctx.globalAlpha = 1 - f.sat; ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, W, H); }
  if (f.tint) { ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = f.tintA ?? 0.2; ctx.fillStyle = f.tint; ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  if (f.vignette) {
    if (!vign) {
      vign = createCanvas(W, H);
      const v = vign.getContext("2d"), g = v.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.08);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
      v.fillStyle = g; v.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = f.vignette; ctx.drawImage(vign, 0, 0); ctx.globalAlpha = 1;
  }
  if (f.grain) {
    const tile = grainTile(frameNo % 3), ox = Math.floor(hash(frameNo, 51) * 512), oy = Math.floor(hash(frameNo, 52) * 512);
    ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = Math.min(0.3, f.grain);
    for (let y = -oy; y < H; y += 512) for (let x = -ox; x < W; x += 512) ctx.drawImage(tile, x, y);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  if (logo && f.logo) {
    const w = f.logo.w ?? 150, h = (w * logo.height) / logo.width;
    const x = f.logo.x ?? (f.logo.corner === "tr" ? W - w - 150 : 150), y = f.logo.y ?? 44;   // inside the 9:16 trim (x 140–1700)
    ctx.globalAlpha = f.logo.a ?? 0.92; ctx.drawImage(logo, x, y, w, h);
  }
  ctx.restore();
}
