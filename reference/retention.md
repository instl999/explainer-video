# What the retention curves have shown

Everything else in this skill about holding attention is judgment. This file is the evidence: one entry per posted
video, from `npm run retention`, and the rules that more than one video supports. Read it before planning a video.

## Getting the curve
The per-video retention curve in Douyin's creator analytics (创作者中心, the video's data page; the exact menu
moves between app versions, so ask the user where they see it). The user sends the numbers or a screenshot; read the points off a screenshot (every 5–10 s is enough, closer around any visible cliff) into
`review/curve.csv` as `seconds,percent`, then `npm run retention -- review/curve.csv`. Also note the 2 s 跳出率,
5 s 完播率 and 平均播放时长 if the user gives them.

## Reading it
- The fall in the first 5 s is people swiping past: it judges the cold open and the title/cover, not the content.
- A cliff in the body is a specific line or shot: look at what was on screen and what was being said one or two
  seconds *before* the drop (people leave after the thing that lost them).
- A flat stretch is what worked. Find what it has in common with other flat stretches.
- Compare loss per minute by form across videos, not within one: a form on screen for 10 s has a noisy figure.

## Log
| Date posted | Video | Length | Lost in first 5 s | Watching at end | Steepest drops (time · form · what was said) | What held |
|---|---|---|---|---|---|---|

(no videos logged yet)

## Rules earned (each needs at least two videos behind it)
(none yet)
