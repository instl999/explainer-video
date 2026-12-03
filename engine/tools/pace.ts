// Would a viewer drift away? A check of the plan (script.json + scenes.ts + timeline.ts), run before the full render:
//   - dead spots: stretches where nothing new is scheduled (no cut, no anchored beat, no impact);
//   - flat runs: the same visual form held too long (forms.ts has the others);
//   - long videos: a cold open, chapter cards, and a re-hook line often enough;
//   - sound: effects so dense they stop meaning anything;
//   - voice: every line at one speed, no beat of silence anywhere;
//   - captions: lines with no key word, English lines that don't match the caption phrases.
// It reads the schedule, not the pixels: an anchor in `T` that no painter uses still counts as a beat, so the contact
// sheets remain the final judge. Exit code 1 when it finds problems.
// Usage: node tools/pace.ts [--gap=4] [--run=20] [--scene-run=45] [--rehook=75] [--chapter=150] [--sfx=4] [--cues]
import fs from "node:fs";
import path from "node:path";
import { LEAD, PROJECT, VOICE_END, alignment } from "../src/common.ts";
import { CUES } from "../src/captions.ts";
import type { Impact, Overlay, Shot } from "../src/model.ts";

const num = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d);
const GAP = num("gap", 4), RUN = num("run", 20), SCENE_RUN = num("scene-run", 45), REHOOK = num("rehook", 75), CHAPTER = num("chapter", 150), SFX = num("sfx", 4);
interface Line { id: string; text: string; pause?: number; rate?: number; holds?: unknown[]; keys?: string[]; en?: string | string[]; hook?: boolean; cold?: boolean }
const script = JSON.parse(fs.readFileSync(path.join(PROJECT, "script.json"), "utf8")) as { lines: Line[]; locked?: boolean };

if (process.argv.includes("--cues")) {
  // the caption phrases of each line, for writing "en" (one English string per phrase) and choosing "keys"
  for (const l of script.lines) console.log(`${l.id}  ${CUES.filter((c) => c.line === l.id).map((c) => `[${c.s}]`).join(" ")}`);
  process.exit(0);
}

const TL = (await import("../src/timeline.ts")) as { shots: Shot[]; overlays: Overlay[]; impacts: Impact[]; sfx: Array<{ t: number; k: string }>; END: number };
const S = (await import("../src/scenes.ts")) as { T?: unknown };
const { shots, impacts, sfx, END } = TL;
const mmss = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const lineAt = (t: number) => alignment.lines.filter((l) => LEAD + l.start <= t + 0.05).pop() ?? alignment.lines[0];
const problems: string[] = [], notes: string[] = [];

// ---------- dead spots ----------
const beats: number[] = [];
const walk = (v: unknown) => { if (typeof v === "number" && Number.isFinite(v)) beats.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.values(v).forEach(walk); };
walk(S.T); shots.forEach((s) => beats.push(s.t0)); impacts.forEach((m) => beats.push(m.t));
const ev = [...new Set(beats.filter((t) => t >= 0 && t <= VOICE_END).map((t) => +t.toFixed(2)))].sort((a, b) => a - b);
ev.push(VOICE_END);
for (let i = 1; i < ev.length; i++) if (ev[i] - ev[i - 1] > GAP) {
  const l = lineAt(ev[i - 1] + 0.3);
  problems.push(`dead spot ${mmss(ev[i - 1])}–${mmss(ev[i])} (${(ev[i] - ev[i - 1]).toFixed(1)} s with nothing new scheduled), from ${l.id} "${l.text.slice(0, 18)}…"`);
}

// ---------- flat runs ----------
const formOf = (s: Shot) => s.form ?? (s.clip ? "scene" : "board");
let r0 = 0;
for (let i = 1; i <= shots.length; i++) {
  if (i < shots.length && formOf(shots[i]) === formOf(shots[r0])) continue;
  const f = formOf(shots[r0]), a = shots[r0].t0, b = shots[i - 1].t1, cuts = i - r0;
  const lim = f === "scene" ? SCENE_RUN : RUN;
  if (b - a > lim) problems.push(`flat run: ${(b - a).toFixed(0)} s of "${f}" from ${mmss(a)} (${cuts} shot${cuts > 1 ? "s" : ""}, ${shots[r0].id}→${shots[i - 1].id}); break it with another form`);
  r0 = i;
}
const used = new Map<string, number>();
for (const s of shots) used.set(formOf(s), (used.get(formOf(s)) ?? 0) + (s.t1 - s.t0));
notes.push(`forms: ${[...used].sort((a, b) => b[1] - a[1]).map(([f, d]) => `${f} ${((d / END) * 100).toFixed(0)}%`).join(", ")}`);
if (END > 60 && used.size < 3) problems.push(`only ${used.size} visual form(s) in ${END.toFixed(0)} s; use at least three (scene, board, data, slam, collage, chapter)`);

// ---------- cold open, chapters, re-hooks (long videos) ----------
const start = (id: string) => LEAD + (alignment.lines.find((l) => l.id === id)?.start ?? 0);
const cold = script.lines.filter((l) => l.cold);
if (!cold.length) notes.push('no cold open marked: tag the opening teaser line(s) with "cold": true');
else { const e = alignment.lines.find((l) => l.id === cold[cold.length - 1].id); if (e && LEAD + e.end > 7) problems.push(`cold open runs to ${mmss(LEAD + e.end)}; keep it under ~6 s`); }
if (shots[0] && shots[0].t1 - shots[0].t0 > 4) problems.push(`first shot holds ${(shots[0].t1 - shots[0].t0).toFixed(1)} s; cut within ~2.5 s at the very start`);
if (END > 150) {
  const ch = shots.filter((s) => s.form === "chapter").map((s) => s.t0);
  const marks = [0, ...ch, END];
  for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > CHAPTER) problems.push(`no chapter card between ${mmss(marks[i - 1])} and ${mmss(marks[i])} (${(marks[i] - marks[i - 1]).toFixed(0)} s)`);
  const hooks = [0, ...script.lines.filter((l) => l.hook).map((l) => start(l.id)), VOICE_END];
  for (let i = 1; i < hooks.length; i++) if (hooks[i] - hooks[i - 1] > REHOOK) problems.push(`no re-hook between ${mmss(hooks[i - 1])} and ${mmss(hooks[i])} (${(hooks[i] - hooks[i - 1]).toFixed(0)} s): tag a line that opens a question or lands a surprise with "hook": true${script.locked ? ", or carry it on screen (chapter card `ask`, a slam) since the copy is locked" : ""}`);
}

// ---------- sound ----------
const fx = (sfx ?? []).map((c) => c.t).sort((a, b) => a - b);
let worst = 0, worstAt = 0;
for (const t of fx) { if (t < 20) continue; const n = fx.filter((x) => x >= t && x < t + 10).length; if (n > worst) { worst = n; worstAt = t; } }
if (worst > SFX) problems.push(`${worst} effects in the 10 s from ${mmss(worstAt)} (limit ${SFX} after the hook): keep the ones that mean something`);
notes.push(`effects: ${fx.length} (${((fx.length / END) * 60).toFixed(1)} per minute; ${fx.filter((t) => t < 20).length} in the first 20 s)`);

// ---------- voice ----------
if (script.lines.length >= 12) {
  const rates = new Set(script.lines.map((l) => l.rate ?? 10));
  if (rates.size < 2) problems.push("every line is read at the same rate: speed up the hook and lists, slow the line before a payoff");
  if (!script.lines.some((l) => (l.pause ?? 0) >= 0.55 || (l.holds?.length ?? 0) > 0)) problems.push("no pause ≥ 0.55 s and no hold anywhere: give each payoff a beat of silence");
}

// ---------- captions ----------
const noKeys = script.lines.filter((l) => !l.keys?.length && !/[0-9]/.test(l.text));
if (noKeys.length > script.lines.length * 0.4) problems.push(`${noKeys.length} of ${script.lines.length} lines have no key word for the captions ("keys": ["…"]); mark the one that carries the meaning`);
const withEn = script.lines.filter((l) => l.en !== undefined);
if (withEn.length && withEn.length < script.lines.length) problems.push(`English captions on ${withEn.length} of ${script.lines.length} lines: all or none`);
for (const l of withEn) {
  const n = CUES.filter((c) => c.line === l.id).length, m = Array.isArray(l.en) ? l.en.length : 1;
  if (m !== n) problems.push(`${l.id}: ${m} English string(s) for ${n} caption phrase(s) (see --cues)`);
}

console.log(`[pace] ${END.toFixed(1)} s, ${shots.length} shots, ${ev.length - 1} scheduled beats (one every ${(VOICE_END / Math.max(1, ev.length - 1)).toFixed(1)} s on average)`);
for (const n of notes) console.log(`[pace] ${n}`);
console.log(problems.length ? `[pace] PROBLEMS:\n  - ${problems.join("\n  - ")}` : "[pace] nothing flagged");
process.exit(problems.length ? 1 : 0);
