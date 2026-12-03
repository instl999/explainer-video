---
name: explainer-video
description: Turn the user's footage plus copy (文案) into a finished 16:9 Chinese 财经/知识 explainer short video — rewrite the script around a strong hook, fact-check it, voice it with Volcano Engine Doubao Speech Synthesis 2.0 (豆包语音合成模型2.0, 默认 解说小明2.0), cut the footage with canvas motion graphics, auto-pick BGM and sound effects from the user's own libraries, mix, QA and deliver. Use whenever the user gives a video file (usually with copy or a topic) and asks to 精剪/剪成讲解短视频, 做动效, 合成配音, 横屏16:9, or to choose bgm/音效 from their folders.
---

# 16:9 explainer: footage + copy → final.mp4

You are director, writer, animator and mixer. The engine in this folder renders everything; each video is its own
project folder, and per video you write only four files: `script.json`, `src/clips.ts`, `src/scenes.ts`, `src/timeline.ts`.

**Hard rules**
- Never print, read aloud or copy the TTS credentials anywhere; never go looking for keys in other folders. They live in
  `~/.explainer-video/.env` (`VOLC_TTS_API_KEY=`, or `VOLC_TTS_APP_ID=` + `VOLC_TTS_ACCESS_TOKEN=`; `ARK_API_KEY=` is
  an Agent Plan fallback), see `.env.example`. If none is set, ask the user to add one.
- Never invent facts. Every number, study, quote or name on screen is verified (WebSearch/WebFetch) or shown as an
  example with its assumptions ("按年利率3%估算", "示意价格"). Hedge what cannot be verified; drop what is wrong.
- The video must read as an **explainer, not a promo**: build the look from the mechanism (paper boards, ink diagrams,
  annotated footage). No gold/glass/light-leak styling, no epic trailer music. See `reference/style.md`.
- The **first 20 seconds decide everything** (the user's own rule): the whole opening is hook, background comes later.
  And the hook is not the only one: past ~2.5 minutes a video needs a cold open, chapter cards and a re-hook about
  every minute (step 3), or people leave in the middle however good the opening was.
- **Rotate the visual forms.** Footage scene, paper board, data card, keyword slam, torn-paper collage, chapter card
  (`src/forms.ts`). No form twice in a row for long; tag every shot's `form`; `npm run pace` must pass before a full render.
- **Copy handed over as final is final.** When the user gives the copy to use as written (or says not to change it), set
  `"locked": true` in script.json and change nothing but line breaks: the cold open repeats one of its own lines, and
  re-hooks the copy lacks are carried on screen (a chapter card's `ask`, a slam) and reported, not written in.
- BGM and effects come **only** from the user's folders (BGM_DIR, SFX_DIR), picked automatically.
- Paid steps are cheap (TTS ≈ ¥0.1 per minute, cached); previews and re-renders are free — iterate on those.

## 0 · Machine ready?
On first use on a machine, or if anything fails: scaffold (step 1) then run `npm run check` in the project (and
`npm run check -- --tts` once to prove the key works). Fix what it reports with `reference/setup.md`.

## 1 · New project
```
node "<this skill folder>/scripts/new-project.mjs" "<workdir>/<english-slug>" "<footage.mp4>" --title=<中文标题>
```
Copies engine + template, points `script.json` at the footage, creates `~/.explainer-video/.env` if missing, runs
`npm install`. Put the project next to the user's other videos (OUTPUT_DIR's folder) unless told otherwise.

## 2 · Study the footage (free)
`npm run scan` → `review/scan.txt` (duration, hard cuts, dissolves) and `review/src_00.jpg…` (1 frame/s). Look at
**every** sheet. Then `node tools/scan.ts --frames=t1,t2,…` for full-size frames of the clips you will annotate.
Write `src/clips.ts`: one entry per usable stretch, with what it shows. Exclude burned-in subtitles, watermarks
(or crop them out with the camera), ghosting dissolves inside a clip and off-topic shots. Note each clip's mood and
any strong image (a loop, an hourglass, a stamp, a before/after) — those become the motion-graphic ideas.

## 3 · Facts and script (`script.json`)
- Keep the user's key lines (verbatim when they ask to keep the hook); you may rewrite the rest — they always say
  "别让现有的文案和视频限制住你的思路".
- Hook: open on the most concrete, surprising, relatable thing — a real study, a worked number, a test the viewer can
  do at home. Turn to the viewer ("你是不是也…") inside 20 s. Then the mechanism, then the fix, then the CTA the user gave.
- Check every claim now (WebSearch, standard mode; extended only if thin). Keep the source URLs for the final report.
- One sentence or clause per line; ~5.5 字/s at rate 10, so 60–75 s ≈ 320–380 characters. Numbers as digits are fine
  (2014年→二零一四, 25年→二十五年, 2%→百分之二, 4200多→四千二百多).
- **Cold open** (`"cold": true` on the line): the first 3–5 s is the single strongest number or image of the whole
  video, shown before anything is explained, on a hard cut inside 2.5 s. Then the hook proper. With locked copy, repeat
  that line verbatim as the opener.
- **Re-hooks** (`"hook": true`): about once a minute a line must open a question or land a surprise ("但真正的问题不在
  这儿", a number that contradicts the last one, "第三个最要命"). Promise something early that pays off late, and open
  each chapter with the question it answers. Structure for long videos: `reference/style.md`.
- **Direct the voice line by line**, it is free: `rate` 12–24 through the hook and lists, 4–8 on the line before a
  payoff, a `pause` of 0.6–0.9 s after the payoff itself (silence is what makes a number land), `instruction` for
  the stressed word. One speed from start to finish is the surest way to sound like a machine.
- **Captions**: per line `"keys": ["表演税"]` marks the one word or phrase that carries the meaning (yellow in the
  caption, like digits), so the video reads with the sound off. When the user wants a second English line, add
  `"en": ["…", "…"]`, one string per caption phrase — `node tools/pace.ts --cues` lists the phrases (run after voice).
- Per line: `pause` (s), optional `rate` (−50…100; 12–24 for a fast hook), `instruction` (tone, e.g. "重读'三分之二'"),
  `holds: [["phrase", 0.25]]` to stretch the gap after a phrase for free. Fields: `reference/engine.md`.

## 4 · Voice (paid, cached)
`npm run voice -- --times` → `vo/voice.wav`, `vo/alignment.json`, `vo/times.txt` (every character's video time).
Use `npm run draft` (silent, free) only to rough out timing before the script is final. Re-running with the same
text is free; changing pauses/holds is free; changing text/rate/instruction re-buys only those lines.

## 5 · Shots and graphics (`src/scenes.ts`, `src/timeline.ts`)
Plan a shot list against `vo/times.txt` before coding: for each line, footage or paper board, what the viewer must
understand, the picture that shows it, what moves. Then write anchors and painters.
- Anchor everything to words: `A("s03","乱糟糟")` (first char; `{end:true}` for last), `ct(line, phrase)` for
  voice-synced type (`say`/`sayC`), cuts with `cutAt("s04")` (just before a line's first word).
- **Choose the form from what the line says**, and write it in the shot list: a figure → data card (`bigNumber`,
  `barChart` on `darkCard`); the phrase people should repeat → `keywordSlam` over footage (hide the caption there);
  a comparison or an abstract idea → `collage` of two or three torn photos with tags; a new section → `chapterCard`
  with the question it answers; a mechanism → paper board; a person, place or moment → footage. Tag each shot
  (`form: "data"` …). Limits `npm run pace` enforces: no gap over 4 s with nothing new, no form held over 20 s
  (footage 45 s), at least three forms in any video over a minute, a chapter card at least every 2.5 minutes.
- Hook: hard cuts every 1.5–2.5 s, a kinetic word or stamp on each key word, an impact (flash/shake) on frame 0.
- Something new every second; one idea per shot; a payoff (stamp, big number, ✗) needs 0.4–0.8 s on screen before
  the cut — lengthen the line's `pause` or add a `hold` rather than rushing it.
- Keep text and boards above y≈900 (the burned-in captions live at the bottom); hide captions where big kinetic type
  already says the words (`captionOverlay([[t0,t1]])`).
- Forms: `src/forms.ts` (darkCard, bigNumber, barChart, source, keywordSlam, collage, chapterCard, nextUp).
- Reuse: `src/kit.ts` (say, pill, callout, plate, shades, xMark, photo, cutAt…), `src/props.ts` (coins, clock,
  price tag, bell, lock, eye, brain, piggy bank, banknote, car…), `src/draw.ts` (stamp, ring, strike, marker, arrow,
  card, inkPath, countUp…). Recipes and where each is used: `examples/README.md`.

## 6 · Music and effects
- Beds: usually three — hook / explanation / turn-to-solution — chosen by the mood label at the start of each file name.
  Vary from recent videos (`reference/audio.md` has the catalogue, measured accents and what was used where).
- Measure a candidate: `node tools/onsets.ts "<file>" 0 60`. Solve the entry so an accent lands on a word:
  `from: accent - (wordTime - bed.t0)`. A tape-stop (`tapeStop: 0.5`) under a twist line then silence works well.
- Effects: cue roles from `src/sfx-roles.ts` (`{ t, k: "stamp" }`). Land hits just **after** the keyword, not on it.
  **Sparingly after the hook**: the hook can be dense, but from 20 s on at most ~4 in any 10 s, and only where the sound
  means something (a number landing, a slam, a chapter turn, an object making its own noise). A whoosh on every cut and
  a pop on every word turns into wallpaper over ten minutes and cheapens the picture.
- Long videos: one bed per chapter (change at the chapter card), and leave 0.5–1 s of near-silence under each chapter card.
  New file? `node tools/sfxinfo.ts --find=关键词`, then measure it and add a role in `timeline.ts` `roles`.

## 7 · Preview loop (free)
`node src/render.ts --sheet=0.5,2.4,3.9,…` (16 per sheet) or `--stills=…` (full size), then Read the jpgs.
Check: every shot reads at a glance, something moves, nothing overlaps captions or runs off-frame, glyphs render
(SmileySans lacks some characters; Japanese needs `fam: "JP"`), stamps don't cover the words they comment on.

## 7b · Pace check (free, before any full render)
`npm run pace` reads the plan and fails on dead spots, flat runs of one form, a missing cold open, chapter cards or
re-hooks in a long video, effects packed too densely, a voice read at one speed, and captions without key words or with
mismatched English. Fix the plan until it prints "nothing flagged" (thresholds are flags: `--gap --run --rehook --sfx`;
loosen one only with a reason you can state). It reads the schedule, not the pixels — the sheets still decide.

## 8 · Mix check
`node src/audio.ts && node tools/vob.ts` — voice over background median ≥ 14 dB in every bed (hook especially).
If low: lower that bed's `level`, trim long hit tails (`slice`/`fade`), move hits off words.

## 9 · Render, QA, review
`npm run render && npm run mix && npm run qa` (≈2–3 min for 70 s), then `npm run review` and **look at every sheet
of the final encode** (2.5 frames/s): empty boards, late payoffs, text clashes, transitions. Fix, re-render, re-check.

## 9b · 9:16 vertical (when the user wants 竖版 / 抖音 9:16)
The engine renders 16:9; `npm run vertical` (after `npm run mix`) renders a captionless pass and composes
`out/final_9x16.mp4`: blurred fill, the picture 15 % larger than full width at the centre, a fixed title block above
(`cover.lines` / `cover.hook`, `cover.font`), captions under it, clear of the app's right-hand buttons and bottom
description area. Plan for it from the start: **keep every scene's text inside x 140–1700** (outside is trimmed) and
make key words big (they show at ~65 % size). Check frames of `final_9x16.mp4` before delivering.

## 10 · Deliver
Set the look once in script.json `"finish"` (grade, grain, vignette, corner logo — `reference/engine.md`; the template
carries a default) so mixed footage, boards and cards read as one film. Offer **five titles** built on the patterns in
`reference/titles.md` and say which you would post; end the video on `nextUp` (what the next one answers) whenever the
user has a next topic or the piece is one of a series.
`npm run deliver` → `<OUTPUT_DIR>/<title>_16比9讲解版.mp4` + `.srt`, plus the covers `<title>_封面横版.jpg` (4:3, 1440×1080)
and `<title>_封面竖版.jpg` (3:4, 1080×1440), made by default (`--no-covers` skips them). Look at both covers first: the title
must not cross a face. Set `"cover": { "focus": <0..1 where the subject is> }` in script.json (≥ 0.58 puts the landscape
title on the left with the subject kept right; otherwise it sits in a low band; both crops follow it), or `frame`,
`lines`, `hook`, `tag` (see `reference/engine.md`), then `npm run cover`. A finance/commentary look: `"font": "Serif"` (heavy 宋体, no outline;
`SERIF_FONT`). `deliver` also copies `<title>_9比16竖版.mp4` when `npm run vertical` made one. Send the videos,
subtitles and both covers with SendUserFile.
Report: length, specs, QA numbers, TTS cost, the structure (what happens when), how the copy changed and why, music
picks, anything assumed or hedged, and Sources (markdown links).

## 11 · After it is posted: the retention curve
When the user sends the video's retention data (the per-second curve from Douyin's creator analytics: numbers or a screenshot — read
the points off a screenshot yourself), save it as `review/curve.csv` (`seconds,percent` per line) and run
`npm run retention -- review/curve.csv`. It names the line, shot and form at each steep drop, what held, and the loss
per form. Tell the user what it shows, then add the video to the log in `reference/retention.md` and change a rule there
only when the same thing has shown up in more than one video. Read that file before planning every new video.

## References
- `reference/titles.md` — title patterns, the series habit, the end card.
- `reference/retention.md` — what the retention curves of past videos showed; rules earned from them.
- `reference/setup.md` — new computer: Node, FFmpeg, libraries, the `.env` (location, every key), smoke test.
- `reference/style.md` — look, hook and pacing rules, writing and fact rules, what the user has rejected.
- `reference/engine.md` — script.json fields, anchors, the shot/camera/transition model, overlays, impacts, render flags.
- `reference/audio.md` — BGM catalogue with measured accents and past use; sound-role catalogue; mix targets.
- `reference/tts.md` — Doubao Speech Synthesis 2.0 facts (and the Agent Plan fallback) (endpoint, headers, rates, timestamps, errors, cost).
- `reference/pitfalls.md` — gotchas met so far and their fixes.
- `examples/` — four finished videos' script, clips, scenes, timeline and beds; `examples/README.md` indexes the recipes.
