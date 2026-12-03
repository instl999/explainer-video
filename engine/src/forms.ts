// Full-frame visual forms beyond the paper board and annotated footage: chapter card, keyword slam, data card (big
// number / bars), torn-paper collage and the "next video" end card. Rotate them: a long video that stays on one form
// goes flat (tools/pace.ts flags long runs). Tag each shot with its `form` in timeline.ts.
//   chapter  board shot (no clip), paint: (ctx, {t}) => chapterCard(ctx, t, T.ch1, { no: 1, title: "切掉表演税" })
//   slam     hud over footage:      (ctx, {t}) => keywordSlam(ctx, t, A("s07", "不顺路"), { word: "不顺路", gloss: "Not on the way" })
//   data     board shot, paint:     darkCard(ctx); bigNumber(...); barChart(...)
//   collage  board shot, paint:     collage(ctx, t, T.c0, [{ img: still(12.4, 900), x: 520, y: 470, w: 620, label: "房产本" }, …])
// All of them keep text above y≈900 (the caption band) and inside x 140–1700 (the 9:16 trim).
import { createCanvas, type Canvas } from "@napi-rs/canvas";
import { C, E, H, W, clamp, hash, lerp, prog } from "./common.ts";
import { countUp, measure, text, type Ctx, type TextOpt } from "./draw.ts";

export type Form = "scene" | "board" | "collage" | "data" | "slam" | "chapter" | "end";
const SH = { color: "rgba(0,0,0,0.6)", blur: 22, dy: 4 };
/** Font size that keeps `s` within maxW. */
const fit = (ctx: Ctx, s: string, o: TextOpt, maxW: number) => Math.min(o.size, (o.size * maxW) / Math.max(1, measure(ctx, s, o)));

// ---------- backgrounds ----------
const bgCache = new Map<string, Canvas>();
function cached(key: string, make: (c: Ctx) => void): Canvas {
  let cv = bgCache.get(key);
  if (!cv) { cv = createCanvas(W, H); make(cv.getContext("2d")); bgCache.set(key, cv); }
  return cv;
}
/** Near-black card with a soft centre glow and fine speckle: the ground for data cards and collages. */
export function darkCard(ctx: Ctx, tone = "#0D0E11") {
  ctx.drawImage(cached(`dark|${tone}`, (c) => {
    c.fillStyle = tone; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H * 0.45, 80, W / 2, H * 0.45, H * 0.95);
    g.addColorStop(0, "rgba(255,255,255,0.07)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(255,255,255,${0.03 + hash(i, 5) * 0.09})`;
      c.fillRect(hash(i, 1) * W, hash(i, 2) * H, 1 + hash(i, 3) * 1.6, 1 + hash(i, 4) * 1.6);
    }
  }), 0, 0);
}

// ---------- chapter card ----------
/** A quiet breather between sections: soft two-tone wash, a small chapter label, the section title rising in.
 *  Also the place for the section's open question (`ask`), which is what makes the viewer stay for the answer. */
export function chapterCard(ctx: Ctx, t: number, t0: number, o: { no?: number | string; title: string; ask?: string; tones?: [string, string] }) {
  const [a, b] = o.tones ?? ["#B7AE9E", "#566C86"];
  ctx.drawImage(cached(`chapter|${a}|${b}`, (c) => {
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const v = c.createRadialGradient(W * 0.3, H * 0.35, 60, W * 0.3, H * 0.35, H * 1.1);
    v.addColorStop(0, "rgba(255,255,255,0.35)"); v.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  }), 0, 0);
  const u = prog(t, t0, 0.55), drift = (t - t0) * 6;
  if (u <= 0) return;
  if (o.no !== undefined) text(ctx, typeof o.no === "number" ? `Chapter ${o.no}` : o.no, W / 2, 400 - drift * 0.4, { size: 44, fam: "Display", color: C.ink, alpha: clamp(u * 2) * 0.7, align: "center" });
  const to: TextOpt = { size: 150, fam: "Display", color: "#fff", align: "center", shadow: { color: "rgba(40,45,60,0.35)", blur: 26, dy: 6 } };
  to.size = fit(ctx, o.title, to, 1400);
  text(ctx, o.title, W / 2, 560 + (1 - E.out5(u)) * 50 - drift * 0.4, { ...to, alpha: clamp(u * 1.6) });
  if (o.ask) {
    const ua = prog(t, t0 + 0.5, 0.5), ao: TextOpt = { size: 54, fam: "Sans", color: C.ink, align: "center" };
    ao.size = fit(ctx, o.ask, ao, 1400);
    if (ua > 0) text(ctx, o.ask, W / 2, 690 - drift * 0.4, { ...ao, alpha: clamp(ua * 1.6) * 0.86 });
  }
}

// ---------- keyword slam ----------
/** The one word the viewer should remember: huge, slammed in over dimmed footage, with an optional yellow gloss under
 *  it (English or a short paraphrase). Call from a footage shot's `hud`. Hide the caption while it shows. */
export function keywordSlam(ctx: Ctx, t: number, t0: number, o: { word: string; gloss?: string; color?: string; dim?: number; cy?: number; until?: number }) {
  const u = prog(t, t0, 0.22);
  if (u <= 0) return;
  const out = o.until !== undefined ? 1 - prog(t, o.until, 0.18) : 1;
  if (out <= 0) return;
  ctx.save(); ctx.globalAlpha *= out;
  ctx.fillStyle = `rgba(0,0,0,${(o.dim ?? 0.5) * clamp(u * 2)})`; ctx.fillRect(0, 0, W, H);
  const cy = o.cy ?? (o.gloss ? 500 : 560);
  const wo: TextOpt = { size: 330, fam: "Sans", color: o.color ?? "#fff", align: "center", shadow: SH, mixNum: true };
  wo.size = fit(ctx, o.word, wo, 1360);
  const s = u < 1 ? lerp(1.55, 0.97, E.in(u)) : 1 - 0.03 * Math.exp(-(t - t0 - 0.22) * 12) * Math.cos((t - t0 - 0.22) * 34);
  ctx.save(); ctx.translate(W / 2, cy); ctx.scale(s, s);
  text(ctx, o.word, 0, wo.size * 0.36, { ...wo, alpha: clamp(u * 3) });
  ctx.restore();
  if (o.gloss) {
    const ug = prog(t, t0 + 0.2, 0.3), go: TextOpt = { size: 96, fam: "Display", color: C.marker, align: "center", shadow: SH };
    go.size = fit(ctx, o.gloss, go, 1360);
    if (ug > 0) text(ctx, o.gloss, W / 2, cy + wo.size * 0.5 + go.size * 0.9 + (1 - E.out(ug)) * 24, { ...go, alpha: clamp(ug * 2) });
  }
  ctx.restore();
}

// ---------- data card ----------
/** One number, as big as the frame allows, counting up to its value. Draw `darkCard` first (or use it over a shade).
 *  Red = loss / debt / alarm, blue-white = kept / calm, as everywhere else. */
export function bigNumber(ctx: Ctx, t: number, t0: number, o: { value: number; decimals?: number; prefix?: string; suffix?: string; label?: string; note?: string;
                           color?: string; x?: number; y?: number; size?: number; align?: "left" | "center"; from?: number; dur?: number }) {
  const u = prog(t, t0, 0.3);
  if (u <= 0) return;
  const v = countUp(t, t0, o.dur ?? 0.9, o.from ?? 0, o.value), d = o.decimals ?? 0;
  const body = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const s = `${o.prefix ?? (o.value < 0 ? "−" : "")}${body}`, x = o.x ?? W / 2, y = o.y ?? 600, align = o.align ?? "center";
  const no: TextOpt = { size: o.size ?? 300, fam: "Num", color: o.color ?? "#F3EFE6", align: "left" };
  const so: TextOpt = { size: no.size * 0.34, fam: "Sans", color: no.color, align: "left" };
  // width from the final value so the number does not jitter sideways while it counts
  const fin = `${o.prefix ?? (o.value < 0 ? "−" : "")}${Math.abs(o.value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
  const wn = measure(ctx, fin, no), ws = o.suffix ? measure(ctx, o.suffix, so) + no.size * 0.06 : 0;
  const x0 = align === "center" ? x - (wn + ws) / 2 : x;
  ctx.save(); ctx.globalAlpha *= clamp(u * 2.5);
  if (o.label) text(ctx, o.label, align === "center" ? x : x0, y - no.size * 0.92, { size: 46, fam: "Sans", color: "rgba(255,255,255,0.72)", align });
  text(ctx, s, x0 + wn - measure(ctx, s, no), y, no);
  if (o.suffix) text(ctx, o.suffix, x0 + wn + no.size * 0.06, y, so);
  if (o.note) { const un = prog(t, t0 + (o.dur ?? 0.9), 0.4); if (un > 0) text(ctx, o.note, align === "center" ? x : x0, y + 92, { size: 40, fam: "Sans", color: "rgba(255,255,255,0.6)", align, alpha: un }); }
  ctx.restore();
}
/** Bars growing from a shared baseline (negative values hang below it), each labelled with its value. `at` staggers
 *  a bar so it can land on the word that names it. Draw `darkCard` or paper first; `onDark` picks the ink. */
export function barChart(ctx: Ctx, t: number, t0: number, bars: Array<{ label: string; value: number; color?: string; at?: number; show?: string }>,
                         o: { x?: number; y?: number; w?: number; h?: number; onDark?: boolean; unit?: string; title?: string } = {}) {
  const x = o.x ?? 360, w = o.w ?? 1200, h = o.h ?? 520, top = o.y ?? 220, dark = o.onDark !== false;
  const ink = dark ? "#F3EFE6" : C.ink, soft = dark ? "rgba(255,255,255,0.55)" : C.ink3;
  const max = Math.max(0, ...bars.map((b) => b.value)), min = Math.min(0, ...bars.map((b) => b.value)), span = max - min || 1;
  const base = top + (h * max) / span, slot = w / bars.length, bw = Math.min(190, slot * 0.56);
  const ut = prog(t, t0, 0.4);
  if (ut <= 0) return;
  if (o.title) text(ctx, o.title, x, top - 60, { size: 48, fam: "Sans", color: ink, alpha: ut });
  ctx.save(); ctx.globalAlpha *= ut; ctx.strokeStyle = soft; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + w * E.out(ut), base); ctx.stroke(); ctx.restore();
  bars.forEach((b, i) => {
    const u = prog(t, b.at ?? t0 + 0.15 + i * 0.18, 0.5);
    if (u <= 0) return;
    const e = E.out5(u), bh = (h * Math.abs(b.value)) / span * e, cx = x + slot * (i + 0.5), up = b.value >= 0;
    ctx.fillStyle = b.color ?? (up ? (dark ? "#F3EFE6" : C.ink) : C.red);
    ctx.fillRect(cx - bw / 2, up ? base - bh : base, bw, bh);
    const val = b.show ?? `${b.value > 0 ? "+" : b.value < 0 ? "−" : ""}${Math.abs(b.value)}${o.unit ?? ""}`;
    text(ctx, val, cx, up ? base - bh - 22 : base + bh + 62, { size: 58, fam: "Num", color: b.color ?? (up ? ink : C.red), align: "center", alpha: clamp(u * 2) });
    text(ctx, b.label, cx, up ? base + 56 : base - 24, { size: 38, fam: "Sans", color: soft, align: "center", alpha: clamp(u * 2) });
  });
}
/** Small grey source line for a data card (bottom-left, clear of the caption band). */
export function source(ctx: Ctx, s: string, t: number, t0: number, onDark = true) {
  const a = prog(t, t0, 0.4);
  if (a > 0) text(ctx, s, 150, 880, { size: 28, fam: "Sans", color: onDark ? "rgba(255,255,255,0.5)" : C.ink3, alpha: a });
}

// ---------- torn-paper collage ----------
const tornCache = new Map<string, Canvas>();
function torn(img: Canvas, w: number, seed: number): Canvas {
  const key = `${seed}|${w}|${img.width}x${img.height}`;
  let cv = tornCache.get(key);
  if (cv) return cv;
  const h = Math.round((w * img.height) / img.width), pad = 26;
  cv = createCanvas(w + 2 * pad, h + 2 * pad);
  const c = cv.getContext("2d");
  const edge = (inset: number, k: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [], step = 26;
    const j = (i: number) => (hash(seed, i, k) - 0.5) * 2;
    let i = 0;
    for (let x = inset; x < w - inset; x += step) pts.push([pad + x, pad + inset + j(i++) * 7]);
    for (let y = inset; y < h - inset; y += step) pts.push([pad + w - inset + j(i++) * 7, pad + y]);
    for (let x = w - inset; x > inset; x -= step) pts.push([pad + x, pad + h - inset + j(i++) * 7]);
    for (let y = h - inset; y > inset; y -= step) pts.push([pad + inset + j(i++) * 7, pad + y]);
    return pts;
  };
  const trace = (pts: Array<[number, number]>) => { c.beginPath(); pts.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  c.save(); c.shadowColor = "rgba(0,0,0,0.6)"; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = "#F4F1EA"; trace(edge(0, 1)); c.fill(); c.restore();   // the torn white paper edge
  c.save(); trace(edge(11, 2)); c.clip(); c.drawImage(img, pad, pad, w, h); c.restore();
  tornCache.set(key, cv);
  return cv;
}
export interface Piece { img: Canvas; x: number; y: number; w: number; rot?: number; label?: string; at?: number; labelAt?: number }
/** Photos torn out and laid on black, each dropping in on its word (`at`), with a small paper tag (`label`). Use it
 *  for comparisons and abstract ideas: two or three pieces, the thing itself plus what it is set against.
 *  `img` is a footage frame (`still(sourceSeconds, width)` from footage.ts) or any canvas. */
export function collage(ctx: Ctx, t: number, t0: number, pieces: Piece[], o: { bg?: boolean } = {}) {
  if (o.bg !== false) darkCard(ctx);
  pieces.forEach((p, i) => {
    const at = p.at ?? t0 + i * 0.35, u = prog(t, at, 0.34);
    if (u <= 0) return;
    const cv = torn(p.img, p.w, i * 17 + Math.round(p.x)), rot = (p.rot ?? (hash(i, 9) - 0.5) * 0.12), s = lerp(1.18, 1, E.out5(u));
    ctx.save(); ctx.globalAlpha *= clamp(u * 3);
    ctx.translate(p.x, p.y + Math.sin((t - at) * 0.7 + i) * 4); ctx.rotate(rot + (1 - E.out(u)) * 0.08); ctx.scale(s, s);
    ctx.drawImage(cv, -cv.width / 2, -cv.height / 2);
    if (p.label) {
      const ul = prog(t, p.labelAt ?? at + 0.25, 0.25);
      if (ul > 0) {
        const lo: TextOpt = { size: 44, fam: "Sans", color: C.ink, align: "center" }, lw = measure(ctx, p.label, lo) + 44, ly = cv.height / 2 - 40;
        ctx.save(); ctx.globalAlpha *= clamp(ul * 3); ctx.translate(0, ly); ctx.rotate(-rot * 1.6 - 0.03); ctx.scale(0.7 + 0.3 * E.back(ul), 0.7 + 0.3 * E.back(ul));
        ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
        ctx.fillStyle = "#F4F1EA"; ctx.fillRect(-lw / 2, -36, lw, 66);
        ctx.shadowColor = "transparent";
        text(ctx, p.label, 0, 12, lo);
        ctx.restore();
      }
    }
    ctx.restore();
  });
}

// ---------- end card ----------
/** The last seconds: what the next video answers. A series gives people a reason to follow, not just to finish. */
export function nextUp(ctx: Ctx, t: number, t0: number, o: { kicker?: string; title: string }) {
  darkCard(ctx);
  const u = prog(t, t0, 0.5);
  if (u <= 0) return;
  text(ctx, o.kicker ?? "下一期", W / 2, 430, { size: 50, fam: "Sans", color: C.marker, align: "center", alpha: clamp(u * 2) });
  const to: TextOpt = { size: 120, fam: "Display", color: "#fff", align: "center", shadow: SH };
  to.size = fit(ctx, o.title, to, 1400);
  text(ctx, o.title, W / 2, 600 + (1 - E.out5(u)) * 40, { ...to, alpha: clamp(u * 1.6) });
}
