// Where did viewers leave, and what was on screen? Lays a platform retention curve (Douyin 创作者中心 → 作品数据 →
// 观看留存, or any "time, % still watching" series) over this video's own script and timeline.
// Curve file: one point per line, "seconds,percent" or "m:ss,percent" (comma, tab or space; a header line is fine;
// percent as 62 or 62%). With --x-percent the first column is % of the video's length instead of time.
// Usage: node tools/retention.ts <curve.csv> [--top=8] [--x-percent]
//   → prints the steepest drops with the line being spoken, the shot and its form, the loss per form, the flattest
//     stretches (what held people), and writes review/retention.md. Copy the lessons into the skill's
//     reference/retention.md so the next video starts from them.
import fs from "node:fs";
import path from "node:path";
import { LEAD, PROJECT, SCRIPT, alignment } from "../src/common.ts";
import type { Shot } from "../src/model.ts";

const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!file) { console.error("usage: node tools/retention.ts <curve.csv> [--top=8] [--x-percent]"); process.exit(1); }
const TOP = Number(process.argv.find((a) => a.startsWith("--top="))?.slice(6) ?? 8), xPct = process.argv.includes("--x-percent");
const { shots, END } = (await import("../src/timeline.ts")) as { shots: Shot[]; END: number };

const pts: Array<[number, number]> = [];
for (const raw of fs.readFileSync(path.resolve(file), "utf8").split(/\r?\n/)) {
  const m = raw.trim().match(/^(\d+:\d+(?:\.\d+)?|\d+(?:\.\d+)?)%?[\s,;\t]+(\d+(?:\.\d+)?)%?$/);
  if (!m) continue;
  let x = m[1].includes(":") ? Number(m[1].split(":")[0]) * 60 + Number(m[1].split(":")[1]) : Number(m[1]);
  if (xPct) x = (x / 100) * END;
  pts.push([x, Number(m[2])]);
}
pts.sort((a, b) => a[0] - b[0]);
if (pts.length < 3) { console.error(`[retention] need at least 3 points, read ${pts.length} from ${file}`); process.exit(1); }
if (pts[1][1] <= 1 && pts[0][1] <= 1) for (const p of pts) p[1] *= 100;   // fractions → percent

const formOf = (s: Shot) => s.form ?? (s.clip ? "scene" : "board");
const shotAt = (t: number) => shots.find((s) => t >= s.t0 && t < s.t1) ?? shots[shots.length - 1];
const lineAt = (t: number) => alignment.lines.filter((l) => LEAD + l.start <= t + 0.05).pop() ?? alignment.lines[0];
const mmss = (t: number) => `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, "0")}`;

// each segment between two curve points: points lost per second, relative to who was still there
interface Seg { a: number; b: number; lost: number; rel: number; rate: number }
const segs: Seg[] = [];
for (let i = 1; i < pts.length; i++) {
  const [a, ya] = pts[i - 1], [b, yb] = pts[i];
  if (b <= a) continue;
  segs.push({ a, b, lost: ya - yb, rel: ya > 0 ? ((ya - yb) / ya) * 100 : 0, rate: (ya - yb) / (b - a) });
}
// the first seconds always fall off a cliff (people swiping past); judge them apart from the body
const body = segs.filter((s) => s.a >= 5);
const describe = (s: Seg) => { const mid = (s.a + s.b) / 2, sh = shotAt(mid), l = lineAt(mid); return `${mmss(s.a)}–${mmss(s.b)}  −${s.lost.toFixed(1)} pts (${s.rel.toFixed(1)}% of those still watching)  shot ${sh.id} [${formOf(sh)}]  ${l.id} "${l.text.slice(0, 26)}${l.text.length > 26 ? "…" : ""}"`; };
const drops = [...body].sort((x, y) => y.rate - x.rate).slice(0, TOP).sort((x, y) => x.a - y.a);
const holds = [...body].filter((s) => s.b - s.a >= 2).sort((x, y) => x.rate - y.rate).slice(0, Math.min(5, TOP)).sort((x, y) => x.a - y.a);

// loss per second while each form is on screen (sampled every 0.5 s along the curve)
const at = (t: number) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return ya + ((yb - ya) * (t - a)) / Math.max(1e-6, b - a); } return pts[pts.length - 1][1]; };
const byForm = new Map<string, { sec: number; lost: number }>();
for (let t = 5; t + 0.5 <= Math.min(END, pts[pts.length - 1][0]); t += 0.5) {
  const f = formOf(shotAt(t)), e = byForm.get(f) ?? { sec: 0, lost: 0 };
  e.sec += 0.5; e.lost += at(t) - at(t + 0.5); byForm.set(f, e);
}
const first5 = at(0) - at(5), endPct = at(Math.min(END, pts[pts.length - 1][0]));
const out = [
  `# Retention: ${SCRIPT.title}`, "",
  `${pts.length} curve points over ${mmss(pts[pts.length - 1][0])} (video ${mmss(END)}). Lost in the first 5 s: ${first5.toFixed(1)} pts. Still watching at the end: ${endPct.toFixed(1)}%.`, "",
  "## Steepest drops (after the first 5 s)", ...drops.map((s) => `- ${describe(s)}`), "",
  "## What held (flattest stretches)", ...holds.map((s) => `- ${describe(s)}`), "",
  "## Loss per minute on screen, by form", "| form | seconds | pts lost | pts per minute |", "|---|---|---|---|",
  ...[...byForm].sort((x, y) => y[1].lost / y[1].sec - x[1].lost / x[1].sec).map(([f, e]) => `| ${f} | ${e.sec.toFixed(0)} | ${e.lost.toFixed(1)} | ${((e.lost / e.sec) * 60).toFixed(1)} |`), "",
  "A form with few seconds on screen has a noisy figure; one video is an anecdote, a pattern across several is a rule.", "",
].join("\n");
console.log(out);
const dst = path.join(PROJECT, "review", "retention.md");
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, out, "utf8");
console.log(`[retention] ${dst}`);
