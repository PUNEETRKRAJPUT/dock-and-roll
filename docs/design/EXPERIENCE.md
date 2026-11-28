# Dock and Roll: the experience brief

Task P0-05, written 2026-11-29. This file fixes how the game looks and how every screen is laid out,
so the UI task (P0-09) builds without making design decisions. It contains no code.

How it fits with the other documents: `docs/PLAN.md` decides what the game does (sections 4 and 6),
`docs/fiction.md` decides the words and the voice (sections 6 and 7), this file decides the look, the
layout and the interface wording. Where they pull apart, the handoff (`docs/handoffs/P0-05.md`) lists
the conflict; this file never overrules the other two silently.

Words used here: the **learner** is the intern playing; a **yard** is a Docker daemon the game gives
the learner (PLAN section 2); the **page** is the browser UI on `127.0.0.1:4100`; the **game shell**
is the terminal opened with `./dnr shell`, whose prompt starts with `(dnr)`.

This file is plain ASCII on purpose: Roman script only, no emoji, and `scripts/check/P0-05.sh`
fails on any other byte. The check also recomputes every contrast ratio printed in section 2.

---

## 1. Principles

Five, each with what it rules out. When two of them disagree, the lower number wins.

1. **Draw in railway, label in Docker.** Shapes come from the platform: a coach, a track, a platform
   plate, a parcel van, a drawing sheet. Every word printed on them is the real Docker term the
   learner types and reads in the docs: container, network, port, volume, image, healthy.
   *Rules out:* a railway word as a label, tooltip or button ("coach" printed on a container); railway
   words in task text, hints or verdicts (fiction section 6 keeps them for story text); any picture
   with no row in the table in section 6.2 of this file.
2. **The yard is drawn; the terminal does the work.** What Docker is doing is always one glance
   away, and it is only ever what the yard reported. Commands run in the learner's terminal, nowhere
   else.
   *Rules out:* a terminal or command box in the browser; a button that runs Docker for the learner;
   "click to fix"; any state on screen that did not come from the yard or the save file; optimistic
   updates.
3. **A platform at night, not a dashboard.** Four materials and no others: the night platform
   (dark), the enamel board (yellow with black letters), the LED board (amber dots on black) and
   paper (cream card).
   *Rules out:* gradient cards, glass blur, pill-shaped stat tiles, chart libraries, stock
   illustration, mascots, photographs; the logo, crest, colour scheme or coach livery of any real
   operator; any script other than Roman, even as decoration on a station board.
4. **A state is a word and a shape before it is a colour, and a still picture before it is a
   motion.** Every lamp has a state word beside it and a shape of its own; every animation ends in
   a frame that says the same thing without it.
   *Rules out:* red and green as the only difference; blinking as the only signal; a toast as the
   only record of an event; anything that can only be learned by watching at the right moment.
5. **Light enough for an 8 GB laptop that is also running Docker.** Plain CSS, inline SVG, the
   system's own code font, four small font files.
   *Rules out:* animation libraries, video, audio, canvas or WebGL scenes, raster images, loops that
   run while nothing happens, any request that leaves `127.0.0.1`, more than one render per 100 ms
   from the event stream.

---

## 2. Tokens

### 2.1 The theme is the night platform

One theme ships first: the platform at night. Reasons, in order of weight:

1. **The two colours that make an Indian platform recognisable only work on a dark ground.** Board
   yellow `#F4C417` on the panel colour `#12151C` is 11.09:1; the same yellow on the cream paper
   colour `#F4EAD3` is 1.38:1. LED amber `#FFC24A` is 12.62:1 on the LED ground and 1.34:1 on cream.
   On a day theme neither could be used for text or for a lamp.
2. **Lamps and lit windows are light sources.** On a dark ground "lit" and "unlit" are a real
   difference, so the map can say "this process is running" by lighting the coach windows, and say
   "stopped" by putting them out. A day theme would need a second, invented code for the same fact.
3. **The page sits beside a terminal**, which for most learners is dark. Two dark fields side by
   side are easier to hold in view for an hour than a white page next to a black one.
4. **Hierarchy comes free.** At night the brightest things on a platform are the boards, the lamps
   and the paper in your hand. Those are exactly the title, the state and the level.

What it costs and the answer: long English reading on a dark ground is tiring if the contrast is
harsh or the measure is wide. Body text is `chalk-100`, not white (14.92:1 on panels), set 16/26
with at most 68 characters to a line. The things a learner keeps or prints (tickets, the impact log,
the checklist, the portfolio) are cream paper with dark ink.

A day platform is not designed here. Tokens are named after the material (`night-*`, `card-*`,
`board-*`), and components use the aliases in 2.3, so a second theme remaps aliases and nothing else.

### 2.2 Colour, with contrast

Ratios are WCAG 2 contrast ratios, computed from the hex values, rounded to two places. "Minimum"
is what the pair must meet: 7:1 where it carries body text, 4.5:1 for any other text (WCAG AA),
3:1 for a lamp, border or icon that carries meaning, `none` for decoration that carries no meaning.
Every row is one foreground on one background. A pair that is not in these tables is not allowed.

**On the night platform**

| Token | Hex | On | Hex | Ratio | Minimum | Use |
|---|---|---|---|---|---|---|
| `chalk-100` | `#ECE8DD` | `night-950` | `#0B0D12` | 15.87:1 | 7:1 | Text on the page canvas |
| `chalk-100` | `#ECE8DD` | `night-900` | `#12151C` | 14.92:1 | 7:1 | Body text on panels: teach, chat, task |
| `chalk-100` | `#ECE8DD` | `night-800` | `#1A1E28` | 13.61:1 | 7:1 | Text on raised panels, coaches, drawers |
| `chalk-100` | `#ECE8DD` | `night-700` | `#252A37` | 11.71:1 | 7:1 | Text on hovered rows, table heads, toasts |
| `steel-300` | `#A3ADBF` | `night-900` | `#12151C` | 8.08:1 | 4.5:1 | Secondary text, times, captions |
| `steel-300` | `#A3ADBF` | `night-800` | `#1A1E28` | 7.37:1 | 4.5:1 | Secondary text on raised panels |
| `steel-300` | `#A3ADBF` | `night-700` | `#252A37` | 6.34:1 | 4.5:1 | Disabled button label, table head label |
| `steel-500` | `#7C879A` | `night-950` | `#0B0D12` | 5.36:1 | 3:1 | Rails on the canvas |
| `steel-500` | `#7C879A` | `night-900` | `#12151C` | 5.04:1 | 3:1 | Input borders, unlit lamps, coach outline |
| `steel-500` | `#7C879A` | `night-800` | `#1A1E28` | 4.59:1 | 3:1 | Borders that carry meaning on raised panels |
| `steel-500` | `#7C879A` | `night-700` | `#252A37` | 3.95:1 | 3:1 | The same, on hovered rows |
| `line-600` | `#394052` | `night-900` | `#12151C` | 1.76:1 | none | Hairlines, sleepers, unlit windows |
| `sky-300` | `#8DB8FF` | `night-900` | `#12151C` | 9.07:1 | 4.5:1 | Links, "Linux pit stop" rule, flags in code |
| `sky-300` | `#8DB8FF` | `night-800` | `#1A1E28` | 8.28:1 | 4.5:1 | Links on raised panels |
| `clay-400` | `#E09A6B` | `night-900` | `#12151C` | 7.83:1 | 4.5:1 | Chai break title and rule (the kulhad colour) |
| `clay-400` | `#E09A6B` | `night-800` | `#1A1E28` | 7.14:1 | 4.5:1 | The same, on raised panels |

**Boards and LED**

| Token | Hex | On | Hex | Ratio | Minimum | Use |
|---|---|---|---|---|---|---|
| `board-ink` | `#15130D` | `board-yellow` | `#F4C417` | 11.28:1 | 7:1 | Letters on a station board; primary button label |
| `board-ink` | `#15130D` | `board-yellow-unlit` | `#A88A1F` | 5.59:1 | 4.5:1 | Letters on a locked station board |
| `board-yellow` | `#F4C417` | `night-900` | `#12151C` | 11.09:1 | 3:1 | A board, a port plate, the platform line |
| `board-yellow-unlit` | `#A88A1F` | `night-900` | `#12151C` | 5.50:1 | 3:1 | A locked board against the platform |
| `led-amber` | `#FFC24A` | `led-ground` | `#050607` | 12.62:1 | 7:1 | Departure board text, lit coach windows |
| `led-amber` | `#FFC24A` | `code-ground` | `#07090D` | 12.40:1 | 4.5:1 | Dockerfile instructions in code blocks |
| `led-amber-dim` | `#B37D0A` | `led-ground` | `#050607` | 5.65:1 | 4.5:1 | Rows for stopped things; column heads |
| `led-off` | `#2A2110` | `led-ground` | `#050607` | 1.28:1 | none | The unlit dot grid behind LED text |

**Signals: the three verdicts and every state lamp**

| Token | Hex | On | Hex | Ratio | Minimum | Use |
|---|---|---|---|---|---|---|
| `signal-green` | `#3DDC84` | `led-ground` | `#050607` | 11.36:1 | 4.5:1 | RUNNING, HEALTHY on the board |
| `signal-green` | `#3DDC84` | `night-900` | `#12151C` | 10.24:1 | 4.5:1 | Lamp and word on panels; passed check |
| `signal-green` | `#3DDC84` | `night-800` | `#1A1E28` | 9.34:1 | 4.5:1 | Lamp and word on a coach |
| `signal-green` | `#3DDC84` | `ground-green` | `#0F2A1C` | 8.60:1 | 4.5:1 | The word RIGHT; added lines in a diff |
| `signal-amber` | `#FF9D1C` | `led-ground` | `#050607` | 9.74:1 | 4.5:1 | STARTING, RESTARTING, PAUSED on the board |
| `signal-amber` | `#FF9D1C` | `night-900` | `#12151C` | 8.78:1 | 4.5:1 | Lamp and word on panels; antipattern check |
| `signal-amber` | `#FF9D1C` | `night-800` | `#1A1E28` | 8.01:1 | 4.5:1 | Lamp and word on a coach |
| `signal-amber` | `#FF9D1C` | `ground-amber` | `#2B1E0B` | 7.80:1 | 4.5:1 | The words WORKS, BUT WRONG |
| `signal-red` | `#FF6257` | `led-ground` | `#050607` | 6.89:1 | 4.5:1 | EXITED with a non-zero code, UNHEALTHY |
| `signal-red` | `#FF6257` | `night-900` | `#12151C` | 6.21:1 | 4.5:1 | Lamp and word on panels; failed check |
| `signal-red` | `#FF6257` | `night-800` | `#1A1E28` | 5.66:1 | 4.5:1 | Lamp and word on a coach |
| `signal-red` | `#FF6257` | `ground-red` | `#2B1413` | 5.89:1 | 4.5:1 | The word WRONG; removed lines in a diff |
| `chalk-100` | `#ECE8DD` | `ground-green` | `#0F2A1C` | 12.54:1 | 7:1 | Sentences in a Right verdict; diff text |
| `chalk-100` | `#ECE8DD` | `ground-amber` | `#2B1E0B` | 13.26:1 | 7:1 | Sentences in a Works, but wrong verdict |
| `chalk-100` | `#ECE8DD` | `ground-red` | `#2B1413` | 14.15:1 | 7:1 | Sentences in a Wrong verdict; diff text |

**Code and drawing sheets**

| Token | Hex | On | Hex | Ratio | Minimum | Use |
|---|---|---|---|---|---|---|
| `chalk-100` | `#ECE8DD` | `code-ground` | `#07090D` | 16.28:1 | 7:1 | Code |
| `steel-300` | `#A3ADBF` | `code-ground` | `#07090D` | 8.81:1 | 4.5:1 | Comments, the `$` prompt, command output |
| `sky-300` | `#8DB8FF` | `code-ground` | `#07090D` | 9.90:1 | 4.5:1 | Flags (`--name`, `-p`) |
| `signal-green` | `#3DDC84` | `code-ground` | `#07090D` | 11.17:1 | 4.5:1 | Quoted strings |
| `chalk-100` | `#ECE8DD` | `blueprint-800` | `#14305F` | 10.60:1 | 7:1 | Text on an image's drawing sheet |
| `sky-300` | `#8DB8FF` | `blueprint-800` | `#14305F` | 6.45:1 | 4.5:1 | Grid lines and digest on a drawing sheet |
| `blueprint-800` | `#14305F` | `night-900` | `#12151C` | 1.41:1 | none | Sheet fill; the sheet always has a `steel-500` border |

**Paper: tickets, charts, the portfolio**

| Token | Hex | On | Hex | Ratio | Minimum | Use |
|---|---|---|---|---|---|---|
| `ink-900` | `#1C1A15` | `card-cream` | `#F4EAD3` | 14.53:1 | 7:1 | Text on paper |
| `ink-900` | `#1C1A15` | `card-shade` | `#E7DBBE` | 12.64:1 | 7:1 | Text on the ticket stub end and on shaded chart rows |
| `ink-600` | `#5B5345` | `card-cream` | `#F4EAD3` | 6.34:1 | 4.5:1 | Secondary text on paper |
| `ink-600` | `#5B5345` | `card-shade` | `#E7DBBE` | 5.52:1 | 4.5:1 | The same, on shaded rows |
| `stamp-red` | `#A52A1E` | `card-cream` | `#F4EAD3` | 5.95:1 | 4.5:1 | WRONG stamp; a change for the worse |
| `stamp-red` | `#A52A1E` | `card-shade` | `#E7DBBE` | 5.18:1 | 4.5:1 | The same, on shaded rows |
| `stamp-green` | `#1E6A3A` | `card-cream` | `#F4EAD3` | 5.52:1 | 4.5:1 | RIGHT and EARNED stamps; a change for the better |
| `stamp-green` | `#1E6A3A` | `card-shade` | `#E7DBBE` | 4.81:1 | 4.5:1 | The same, on shaded rows |
| `stamp-amber` | `#7A4F00` | `card-cream` | `#F4EAD3` | 5.96:1 | 4.5:1 | WORKS, BUT WRONG and IN PROGRESS stamps |
| `stamp-amber` | `#7A4F00` | `card-shade` | `#E7DBBE` | 5.18:1 | 4.5:1 | The same, on shaded rows |
| `stamp-blue` | `#1F4E9C` | `card-cream` | `#F4EAD3` | 6.68:1 | 4.5:1 | Links on paper |
| `stamp-blue` | `#1F4E9C` | `card-shade` | `#E7DBBE` | 5.81:1 | 4.5:1 | The same, on shaded rows |
| `paper-rule` | `#BCAD8A` | `card-cream` | `#F4EAD3` | 1.85:1 | none | Ruled lines and the perforation on paper |
| `card-cream` | `#F4EAD3` | `night-900` | `#12151C` | 15.27:1 | 3:1 | A paper object against the platform |

**Focus and filled buttons**

| Token | Hex | On | Hex | Ratio | Minimum | Use |
|---|---|---|---|---|---|---|
| `white` | `#FFFFFF` | `night-950` | `#0B0D12` | 19.43:1 | 3:1 | Outer focus ring on dark surfaces |
| `white` | `#FFFFFF` | `night-700` | `#252A37` | 14.33:1 | 3:1 | Outer focus ring on the lightest dark surface |
| `white` | `#FFFFFF` | `blueprint-800` | `#14305F` | 12.98:1 | 3:1 | Outer focus ring on a drawing sheet |
| `night-950` | `#0B0D12` | `board-yellow` | `#F4C417` | 11.80:1 | 3:1 | Inner focus ring on yellow |
| `night-950` | `#0B0D12` | `card-cream` | `#F4EAD3` | 16.25:1 | 3:1 | Inner focus ring on paper |
| `night-950` | `#0B0D12` | `signal-green` | `#3DDC84` | 10.89:1 | 4.5:1 | Label on a green tag |
| `night-950` | `#0B0D12` | `signal-amber` | `#FF9D1C` | 9.34:1 | 4.5:1 | Label on an amber tag |

Rules that go with the tables:

- Yellow means "a board": a title, a published port, the primary button. Amber dots mean "the LED
  board is speaking". Deeper amber (`signal-amber`) means caution. The last two are close in hue on
  purpose, as on a real board, and are never told apart by colour: a state always has its word.
- Signal colours are never used for decoration, and never as the fill of a large area. The tinted
  grounds (`ground-green`, `ground-amber`, `ground-red`) are for verdict panels and diff lines only.
- No opacity is applied to text. Dimmed text uses the next token down, so the ratios above hold.
- `night-700` is for hovered rows and small tiles that hold `chalk-100` or `steel-300` text only.
  A signal colour or a link is never placed on it.

### 2.3 Aliases components use

| Alias | Token | Alias | Token |
|---|---|---|---|
| `surface-canvas` | `night-950` | `text-primary` | `chalk-100` |
| `surface-panel` | `night-900` | `text-secondary` | `steel-300` |
| `surface-raised` | `night-800` | `text-link` | `sky-300` |
| `surface-hover` | `night-700` | `border-quiet` | `line-600` |
| `surface-board` | `board-yellow` | `border-strong` | `steel-500` |
| `surface-led` | `led-ground` | `state-good` | `signal-green` |
| `surface-code` | `code-ground` | `state-caution` | `signal-amber` |
| `surface-paper` | `card-cream` | `state-bad` | `signal-red` |
| `surface-paper-alt` | `card-shade` | `state-off` | `steel-500` |
| `surface-sheet` | `blueprint-800` | `accent-story` | `clay-400` |

### 2.4 Type scale

Families and licences are in section 3. Sizes are CSS pixels at the 100% text setting; the 112% and
125% settings (section 5.8) scale every row.

| Token | Family | Size / line | Weight | Case and tracking | Use |
|---|---|---|---|---|---|
| `board-xl` | Barlow Condensed | 40 / 44 | 700 | caps, 0.04em | Station name on a chapter's board |
| `board-lg` | Barlow Condensed | 28 / 32 | 700 | caps, 0.04em | Screen title boards; a verdict's name |
| `board-md` | Barlow Condensed | 20 / 24 | 700 | caps, 0.06em | Panel titles; small boards |
| `board-sm` | Barlow Condensed | 14 / 16 | 700 | caps, 0.08em | Buttons, navigation, column heads, chips |
| `text-lg` | Barlow | 18 / 28 | 400 | sentence | Brainstorm prompt, verdict sentence, teach headings (600) |
| `text-md` | Barlow | 16 / 26 | 400 | sentence | Body: teach, chat, task, hints. 600 for emphasis |
| `text-sm` | Barlow | 14 / 22 | 400 | sentence | Secondary text, captions, table cells |
| `text-xs` | Barlow | 12 / 16 | 600 | sentence | Times, tags, state words on compact coaches. The smallest text on the page |
| `code-md` | system mono | 14 / 22 | 400 | as typed | Code blocks; names on boards and comfortable coaches |
| `code-sm` | system mono | 12 / 18 | 400 | as typed | Names on compact coaches, digests, diff gutters |
| `led-lg` | Doto | 28 / 32 | 900 | caps | Clocks and counters |
| `led-md` | Doto | 20 / 24 | 800 | caps | State cells on the full-width departure board |
| `led-sm` | Doto | 16 / 20 | 800 | caps | State cells in the side panel. The smallest dot-matrix text |
| `ticket-no` | system mono | 28 / 32 | 700 | digits | The level number on a ticket stub |

### 2.5 Spacing and layout

Spacing steps (CSS pixels): `space-1` 4, `space-2` 8, `space-3` 12, `space-4` 16, `space-5` 24,
`space-6` 32, `space-7` 48, `space-8` 64. Nothing else is used; 2 px exists only inside drawn objects.

| Width of the window | Name | Page padding | Columns |
|---|---|---|---|
| 1280 px and up | wide | 48 | content is 1184 wide, centred. Reading 760 + 24 + 400. Doing 600 + 24 + 560 |
| 1024 to 1279 px | base | 24 | content is 976 wide. Reading 608 + 24 + 344. Doing 464 + 24 + 488 |
| 640 to 1023 px | narrow | 16 | one column; the yard panel folds to a strip that opens over the content |
| under 640 px | too small | 16 | one board: "Make this window wider" (section 8.1) |

Fixed sizes: header 48 high; a pointer target is at least 32 x 32 and a primary button is 40 high;
board row 32 (one line) or 52 (two lines); ticket stub 232 x 88; coach 184 x 84 (comfortable) or
140 x 48 (compact); van 148 x 40; drawing sheet 148 x 56; lamp 12 across (10 on a compact coach).
Layers: content 0, sticky bars 10, drawers 20, dialogs 30, toast 40.

### 2.6 Radii, borders, shadows

Railway hardware is square. Radii: `radius-0` 0 for boards, LED rows and charts; `radius-1` 2 for
buttons, inputs, chips, plates and code blocks; `radius-2` 6 for panels, tickets, sheets and the top
corners of a coach; lamps are circles.

| Border | Value | Use |
|---|---|---|
| `border-hair` | 1 px `line-600` | Panel edges, row rules. Decoration only |
| `border-strong` | 1 px `steel-500` | Inputs, coaches, sheets, anything whose edge carries meaning |
| `border-select` | 2 px `board-yellow` | The selected option, the selected coach |
| `border-board` | 3 px `board-ink`, inset 4 px from the board's edge | The black frame on a station board |
| `border-perf` | 2 px dashed `paper-rule` | The perforation on a ticket stub |
| `rail` | two 2 px `steel-500` lines 8 px apart, sleepers 2 px `line-600` every 12 px | A track (a network), drawn with one repeating background |
| `platform-edge` | a 6 px `night-700` band under a 2 px dashed `board-yellow` line | The platform line the published ports stand on |

| Shadow | Value | Use |
|---|---|---|
| `shadow-none` | none | Everything in a list or a grid |
| `shadow-lift` | `0 2px 0 0 #050607`, with the object moved up 2 px | A ticket or a sheet under the pointer |
| `shadow-sheet` | `0 8px 24px 0 rgba(0, 0, 0, 0.5)` | A drawer, a dialog, a toast. At most two on screen |
| `glow-lamp` | `0 0 6px 0` in the lamp's own colour | A lit lamp or a lit board. Never animated |

**Focus ring.** Every focusable thing shows the same two-part ring: a 2 px `night-950` ring tight
around the element, then a 2 px `white` outline outside it. On dark surfaces the white part is
seen (19.43:1 at best, 12.98:1 at worst); on yellow, cream or a filled tag the dark part is seen
(11.80:1 on yellow). Focus is never shown by colour change alone and the ring is never removed.

### 2.7 Motion

| Token | Value | Use |
|---|---|---|
| `dur-quick` | 120 ms | Hover, press, windows going dark |
| `dur-base` | 200 ms | A state change, a tag, a coupling, a message entering |
| `dur-slow` | 320 ms | A drawer, a track being laid, a board cell refreshing |
| `dur-travel` | 480 ms | A coach, van or sheet rolling in or out; the train moving one signal |
| `dwell-min` | 400 ms | The least time any state stays on the map before the next one is drawn |
| `blink` | 1 s period, 5 cycles, then steady | RESTARTING only |
| `ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Things arriving or opening |
| `ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Things leaving or closing |
| `ease-rail` | `cubic-bezier(0.3, 0, 0.1, 1)` | Rolling stock: a slow start and a long brake |
| `ease-step` | `steps(6, end)` | Coach windows lighting one after another |

Rules: no movement lasts longer than 480 ms (the RESTARTING blink is the one thing that repeats,
and it stops after 5 cycles). Movement uses `transform` and `opacity` only;
a colour may fade on one small element per event. Never animated: width, height, position
properties, shadows, filters. At most 4 things move at once; in a burst the rest jump to their end
state. Nothing loops while the yard is idle. Under reduced motion (section 8.4) every row above
becomes a 120 ms opacity change or nothing.

---

## 3. Type

Three families are self-hosted, all free to self-host and to subset, and code uses the reader's own
system font. Roman script only: the Latin subset of each family is the only one shipped.

| Family | Role | Licence | Files shipped (Latin subset, WOFF2) | Bytes |
|---|---|---|---|---|
| Barlow, by Jeremy Tribby | All running text | SIL Open Font License 1.1 | `barlow-latin-400-normal.woff2` | 22,196 |
| | | | `barlow-latin-600-normal.woff2` | 22,772 |
| Barlow Condensed, same designer | Station boards, titles, buttons, labels | SIL Open Font License 1.1 | `barlow-condensed-latin-700-normal.woff2` | 22,444 |
| Doto, by Oliver Lalan (his first name carries an acute accent) | Dot-matrix text on LED boards | SIL Open Font License 1.1 | `doto-latin-full-normal.woff2` (variable: weight and dot roundness) | 6,048 |
| System monospace | Code, names, numbers in tables | none needed | none | 0 |
| **Total** | | | four files | **73,460** |

The byte counts are the file sizes listed for the `@fontsource/barlow`, `@fontsource/barlow-condensed`
and `@fontsource-variable/doto` packages, version 5.3.0, read on 2026-11-29. The licence line was
read in each family's `OFL.txt` in the `google/fonts` repository the same day; neither copyright
line declares a Reserved Font Name. The spec allows 300 KB of web fonts; this brief allows itself
120 KB, and a fifth font file needs a reason in a handoff. Ship each family's `OFL.txt` beside its
files: the licence asks for that.

Why these:

- **Barlow** shares its shapes with highway signs, number plates, buses and trains (its designer's
  own description), so it sits naturally under a station board without being a dashboard face. It
  is open at 14 and 16 px, and its condensed cut is the same design, so titles and text belong
  together.
- **Barlow Condensed 700 in capitals** is the station board: black, tight, tall letters on yellow.
- **Doto** is a true dot-matrix face (letters built from dots on a fixed grid), and at 6 KB it is
  nearly free. Its roundness axis runs from 0 to 100: set `font-variation-settings: "ROND" 100`
  so the dots are round like LEDs.
- **The system monospace** costs nothing and is the same face the learner's terminal is likely to
  use, so a command on the page looks like the command they type. Stack: `ui-monospace, Menlo,
  "Cascadia Mono", Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace`.

Rules:

1. **Roman script only, everywhere** (fiction section 7, rule 2). No Devanagari, Gurmukhi or Urdu
   script, not as a second line on a station board, not as texture, not in an icon. A station board
   carries one name, once, in Roman capitals.
2. **Dot-matrix text is for short words and numbers on a black board**: a state, a time, a port, a
   counter. Never a sentence, never below 16 px, never lower case, never on paper or yellow.
3. **Names are never set in dot-matrix.** A container name, an image name, a path or a command is
   always in the system monospace, because the learner has to read every character to type it.
4. **Code never uses ligatures**: `font-variant-ligatures: none` on every monospace element, so
   `--` and `->` show as the characters they are.
5. **No italics.** No italic file is shipped; emphasis is weight 600. Set `font-synthesis: none`.
6. **Capitals come from CSS, not from the string.** Board text is written in sentence case and
   transformed, so a screen reader reads words and a copy gives normal text.
7. **Money is written `Rs 499`**, as the fiction does. The rupee sign is not in the subset.
8. **Loading.** `font-display: swap` for Barlow and Barlow Condensed, with Barlow 400 preloaded;
   `font-display: optional` for Doto, whose fallback is the system monospace in bold. Fallback for
   Barlow: `system-ui, "Segoe UI", Roboto, "Noto Sans", sans-serif`. Fonts are served by the engine
   with the rest of the page; nothing is fetched from another host.
9. **Measure.** Running text is at most 68 characters to a line; chat messages at most 60.

---

## 4. Components

Each component lists what it is made of and every state it has. Sizes and colours are tokens from
section 2. Shared parts first.

**Lamp.** A 12 px mark that shows one state by shape, colour and a word beside it. The shapes:

| Shape | Colour | Means | Word beside it |
|---|---|---|---|
| filled circle | `signal-green` | on, good | RUNNING, HEALTHY, RIGHT, CONNECTED |
| half-filled circle | `signal-amber` | in between | STARTING, RESTARTING, CHECKING, IN PROGRESS |
| two upright bars | `signal-amber` | held | PAUSED |
| filled square | `signal-red` | stopped badly | EXITED 137, UNHEALTHY, WRONG, DEAD |
| hollow circle | `steel-500` | off, nothing wrong | CREATED, EXITED 0, WAITING, NOT STARTED |
| triangle | `signal-amber` | it works and it will hurt | WORKS, BUT WRONG; an antipattern |

Only filled lamps carry `glow-lamp`. On paper a lamp is a stamped ring in a `stamp-*` colour.

**Buttons.** One primary button per screen. All are 40 high (32 in rows), `radius-1`, label `board-sm`.

| Kind | Rest | Hover | Pressed | Disabled | Busy |
|---|---|---|---|---|---|
| Primary | `board-yellow` fill, `board-ink` label | a 2 px `board-ink` frame appears inside the edge | moves down 1 px | `night-700` fill, `steel-300` label | label changes to a verb ending in "-ing", half lamp before it |
| Secondary | no fill, `border-strong`, `chalk-100` label | `night-700` fill | moves down 1 px | `line-600` border, `steel-300` label | as primary |
| Quiet | `sky-300` label, underlined | underline thickens to 2 px | none | `steel-300`, no underline | none |
| Danger | no fill, 1 px `signal-red` border, `signal-red` label | `ground-red` fill | moves down 1 px | as secondary | as primary |

**Chip.** 20 high, `radius-1`, `border-strong`, `board-sm` at 12 px in `chalk-100` (on paper: an
`ink-600` border and `ink-900` text). Used for a level's mode
(`TERMINAL`, `FILE`, `ONCALL`, `REVIEW`, `DECISION`, `INTERVIEW`), its yard (`DEV YARD`) and a
check's type. A chip is a label, never a button.

**Icons.** One inline SVG sprite, 16 px grid, 1.5 px stroke, `currentColor`, at most 24 symbols:
the six lamp shapes, tick, cross, dash, three dots, copy, external link, chevron, close, gear,
question mark, lock, van, trunk, sheet, door, loco, link, printer. No emoji, and no Unicode symbol
stands in for an icon.

### 4.1 Station board

A yellow enamel board with a black frame: the title of a chapter or of a screen.

| Variant | Size | Lines |
|---|---|---|
| Chapter | 320 x 96, on two 6 px `steel-500` posts | station name in `board-xl`; "Ch 3 - Dockerfiles" in `board-sm`; "11 levels - 4 done" in `board-sm` |
| Stop | 132 x 40, no posts | station name in `board-sm`, one line |
| Title | 40 high, as wide as its text plus 32 | one line in `board-md` |

Where a real board carries a height above sea level, ours carries the chapter number and the level
count. No station code, distance or height is ever printed: the fiction keeps railway trivia out.
"Junction" is written "Jn".

| State | Look |
|---|---|
| Open | `board-yellow`, `board-ink` letters and frame |
| Current | as open, with `glow-lamp` in yellow, and the train drawn beside it |
| Done | as open, with a green tick plate at the right end |
| Locked | `board-yellow-unlit`, lock icon before the name, not focusable, hint text "Finish chapter 2 first" |
| Not open yet | `board-yellow-unlit`, third line reads "Not open yet" (a chapter with no levels in this release) |
| Hover (stop variant, open) | the frame thickens to 4 px |
| Selected (stop variant) | a small yellow pointer under the board; its tickets are shown below the map |
| Focus | the focus ring |

### 4.2 Departure board row

One row of the LED board: a container, a network, a volume, an image or a status line. Ground
`led-ground`, a 1 px `led-off` rule between rows, 32 high. Column heads are `board-sm` in
`led-amber-dim`. Names are `code-md` in `led-amber`; state cells are `led-md` (`led-sm` in the side
panel).

Columns for containers at full width (976): lamp 24, Container 208, Image 216, Status 148,
Health 112, Ports 132, Memory 112. In the side panel a row has two lines (52 high): lamp, name and
status on the first; image, health, port and memory in `text-xs` on the second.

| State | Look |
|---|---|
| Running | name `led-amber`; status RUNNING in `signal-green`; filled circle |
| Created | hollow circle; status CREATED in `led-amber-dim` |
| Exited, code 0 | the whole row in `led-amber-dim`; status EXITED 0; hollow circle |
| Exited, other code | name `led-amber-dim`; status EXITED 137 in `signal-red`; filled square |
| Restarting | half circle; status RESTARTING in `signal-amber`, blinking 5 times, then steady with the count: RESTARTING x4 |
| Paused | two bars; status PAUSED in `signal-amber` |
| Health cell | HEALTHY green, STARTING amber, UNHEALTHY red, or a dash with the title "no health check" |
| Changed cell | the cell goes dark for 80 ms, the new text appears in `chalk-100` and cools to its colour over 320 ms |
| New row | appears at the bottom; every cell refreshes as a changed cell |
| Removed | status reads REMOVED for 2 s in `led-amber-dim`, then the row is taken out |
| Hover | a 3 px `led-amber-dim` bar at the left edge; the ground does not change |
| Selected | a 3 px `board-yellow` bar at the left edge; the coach card opens (section 6.3) |
| Focus | the focus ring, inside the row |
| Stale (reconnecting) | every cell in `led-amber-dim`, and the board's caption says so |

### 4.3 Ticket stub (a level)

A card ticket, 232 x 88, `card-cream`, `radius-2`. The left 56 px is the stub end (`card-shade`)
with the level number in `ticket-no`; a `border-perf` line with a notch cut at top and bottom
divides it from the body. The body holds the level title (story text, `text-md` 600, two lines at
most), the mode chip and a stamp with the level's state.

| State | Look |
|---|---|
| Locked | paper `card-shade` throughout, text `ink-600`, stamp LOCKED, line "Finish level 04 first". Not focusable |
| Open | `card-cream`, no stamp, line "Not started" |
| Next | as open, with a yellow pointer above it; this is the level the Continue button opens |
| In progress | stamp IN PROGRESS in `stamp-amber` (half ring) |
| Last verdict Wrong | stamp WRONG in `stamp-red` (square) |
| Last verdict Works, but wrong | stamp WORKS, BUT WRONG in `stamp-amber` (triangle) |
| Right | stamp RIGHT in `stamp-green` (ring with tick); the date it was earned in `text-xs` |
| Hover | `shadow-lift` |
| Pressed | back down, no shadow |
| Focus | the focus ring |

The ticket carries the game's name and nothing else that looks like a real ticket: no operator
name, no crest, no fare, no reservation number format.

### 4.4 Chat thread and message

The level's opening thread, in Hinglish, exactly as the level file gives it (fiction section 7).
Panel `night-900`. Header: channel in `code-md` (`#platform`), story date in `text-sm` `steel-300`.

A message is a row of three parts, as in the fiction's contract: **time** (`code-sm`, `steel-300`,
48 wide), **speaker** (a 24 px monogram tile, two letters, `night-700` fill, then the first name in
`text-sm` 600) and **message** (`text-md`, on the line below the name, at most 60 characters wide).
Every speaker's tile is the same colour: the name tells you who is speaking. No faces, no avatars.

| Part | Look |
|---|---|
| The learner's name | `{{player.name}}` is replaced and set in weight 600 |
| Code in a message | inline code style: `code-md` at 0.9 em on `night-700` |
| Attachment, written `[screenshot: ...]` | a bordered chip: label SCREENSHOT, VOICE NOTE 0:40 or FILE in `board-sm`, then the description in `text-sm`. No image is ever shown |
| Reaction, written `(Gurleen: +1)` | `text-xs` in `steel-300`, as written |
| Chai break thread | a 3 px `clay-400` rule down the left edge; title "Chai break: ..." in `text-lg` 600 `clay-400` |

| State | Look |
|---|---|
| Playing | messages appear one at a time, 600 ms apart, each fading in over 200 ms while rising 4 px. A "Show all" quiet button is visible |
| Complete | all messages shown; a rule, then the Continue button |
| Reduced motion | all messages shown at once |
| Revisited | complete, with no replay |
| Empty (the level has no thread) | the beat is skipped; the rail shows it as done |

The page marks the thread `lang="hi-Latn"` so a screen reader does not read Hinglish as English.

### 4.5 Brainstorm choice

The learner commits to a guess before any teaching. A radio group of option cards: full width,
at least 48 high, `night-900`, `border-hair`, a 24 px letter tile (A to D) and the option in `text-md`.
Under the options: an optional one-line reason (140 characters) and the Lock my guess button.

| State | Look |
|---|---|
| Rest | as above |
| Hover | `night-800`, `border-strong` |
| Focus | the focus ring; arrow keys move, Space selects |
| Selected | `border-select`; the letter tile turns `board-yellow` with a `board-ink` letter |
| Nothing selected | the Lock my guess button is disabled |
| Locked, chosen | `border-select`, tag YOUR GUESS, no longer interactive |
| Locked, not chosen | text `steel-300`, no longer interactive |
| Shown back (beat 7) | the chosen card alone, with the reason, under the heading "Your guess before teaching" |

A locked guess cannot be changed and is never marked right or wrong at this point. The same
component, with Check my work in place of Lock my guess, serves `decision` levels and `quiz` checks.

### 4.6 Teach panel, code block and copy button

English prose from the level file. Panel `night-900`, running text `text-md` at most 68 characters
wide, headings in `text-lg` 600, lists, inline code, and exactly one docs link at the foot: an
external-link icon, the page title, and the host in `steel-300` ("docs.docker.com"), opening in a
new tab.

Callouts have a 3 px rule down the left and a `board-sm` label: **Note** (`steel-500`), **Careful**
(`signal-amber`), **Linux pit stop** (`sky-300`).

**Code block.** Ground `code-ground`, `border-hair`, `radius-1`. A 28 px head strip holds a label in
`board-sm` `steel-300` (Terminal, Dockerfile, compose.yaml, Output, or "Worked example, not the
answer") and the copy button at the right. Body `code-md`, padding 12 by 16, no wrapping; a long
line scrolls sideways with a visible scrollbar. A terminal line starts with a `$` prompt in
`steel-300` that cannot be selected and is never copied. Colours inside code are decoration:
comments and output `steel-300`, Dockerfile instructions `led-amber`, flags `sky-300`, strings
`signal-green`. No highlighting library is used (section 8.5).

| Copy button state | Look |
|---|---|
| Rest | copy icon and "Copy", quiet style |
| Hover, focus | underline; the focus ring |
| Copied | tick icon and "Copied" for 2 s; announced once to screen readers |
| Could not copy | "Select the text and copy it" for 4 s |

Copy takes the command lines only: no prompt, no output.

### 4.7 Task list

The task for the build beat, in English. Card `night-900`, title TASK on a title board.

- The task text in `text-md`. If the level gives steps, they are a numbered list with a 24 px number
  tile each. Steps are never ticked by the page: only Check my work judges.
- Names the learner must use are set as inline code: `sp-night-batch`.
- **Answer field**, when the level has a `flag` check: a labelled monospace input ("Your answer").
- **Watched files**, in `file` mode: one row per file with its path in `code-sm` and "saved 10:42:07"
  or "not created yet".
- A sticky bar at the foot of the column: Hint (secondary, with its count), Reset level (quiet),
  Check my work (primary, at the right).

| State | Look |
|---|---|
| Rest | as above |
| Checking | the primary button is busy ("Checking"); inputs are read-only; the check list fills in below |
| After Wrong | a line above the bar: "1 check failed. See below." linking to the first failed check |
| After Works, but wrong | "It works. One thing will hurt later. See below." |
| Reset asked | the bar is replaced by: "Reset removes what you made in this level and runs the setup again." Cancel, Reset |
| Resetting | "Resetting"; the yard panel shows the setup happening |
| Setup failed | a red-ground strip: "The level could not be set up: " and the engine's reason, with Try again |

### 4.8 Hint drawer

A drawer from the right edge, 400 wide (the full width in the narrow layout), `night-800`,
`shadow-sheet`, title HINTS. It is not modal: the task stays readable beside it. Focus moves into it
when it opens and back to the Hint button when it closes; Esc closes it.

| State | Look |
|---|---|
| Closed | the Hint button reads "Hint 0 of 3" |
| Open, none shown | three closed cards; the first has a "Show hint 1" button; the others are disabled |
| Hint shown | the card opens with the hint in `text-md`; the next card's button is enabled |
| Last hint | labelled "Last hint. It is close to the answer." |
| All shown | no buttons; the Hint button reads "Hint 3 of 3" |
| No hints | "This level has no hints." |

Hints are shown one at a time, each by one deliberate press. A shown hint stays shown for the level.
Hints cost nothing; the count is recorded on the portfolio page and nowhere else.

### 4.9 Verdict

The answer to Check my work. There are exactly three verdicts and their names never change:
**Wrong**, **Works, but wrong**, **Right**. A verdict panel has a three-lamp signal at the left
(red at the bottom, amber in the middle, green at the top, as on a colour-light signal: position
carries the meaning as well as colour), the verdict name in `board-lg`, one sentence in `text-lg`,
the attempt number, then the check list (4.10) and the buttons. Only this head is tinted; the
check list and the buttons under it sit on `night-900`.

| Verdict | Ground | Lamp lit | Name colour | Sentence | Then | Buttons |
|---|---|---|---|---|---|---|
| **Wrong** | `ground-red` | bottom, red square | `signal-red` | the message of the first failed check, which names what failed and the likeliest cause | the check list, first failure open | Back to the task (primary), Hint |
| **Works, but wrong** | `ground-amber` | middle, amber triangle | `signal-amber` | "All 4 checks pass. One thing will hurt later:" and the antipattern's sentence | the check list, then the Proof block | Fix it and check again (primary), Hint |
| **Right** | `ground-green` | top, green circle | `signal-green` | "All 4 checks passed." | what was earned: a checklist line, an impact log row | See the ideal way (primary) |

**Proof block** (Works, but wrong only). The engine does to the learner's containers what
production would do and the page shows it as it happens: a short LED board, one line per step, each
with a time, what the engine did and what it found ("removed and recreated sp-postgres", "bookings
before: 14", "bookings after: 0"). The yard panel draws the same steps as they arrive. The last line
stays on screen; nothing is replayed unless the learner presses Check again.

| Other state | Look |
|---|---|
| Checking | no verdict yet: a `night-800` panel, half lamp, "Checking", and the check list filling in |
| Could not check | a `night-800` panel, hollow lamp, "The check could not run: the yard did not answer. Nothing was marked wrong." Try again |
| The yard saw nothing | a Wrong verdict whose first block is the wrong-shell block (section 7) |

### 4.10 Check list of a verdict

One row per check, in the level's order, with a summary line above ("4 passed, 1 failed").
A row: status mark 20, type chip 64 (STATE, FLAG, PROBE, DRILL, IMAGE, BUILD, FILE, EVENT, TRAFFIC,
QUIZ), the check's name in `text-md`, the time it took in `code-sm`. Opened, a row shows the
per-check message from the level file in `text-md`, then "expected" and "saw" lines in `code-sm`.

| State | Mark | Look |
|---|---|---|
| Waiting | hollow circle | name in `steel-300` |
| Running | half circle, amber | the seconds counting, and what the engine is doing in plain words: "Stopping sp-search-api and timing it" |
| Passed | tick, green | closed; opens on press |
| Failed | cross, red | open; the first failed row takes focus |
| Antipattern | triangle, amber | open; this is what makes a verdict Works, but wrong |
| Not run | dash | "Not run, because an earlier check failed." |
| Could not run | hollow circle | "The engine could not run this check: " and its reason |

### 4.11 Ideal-answer diff

Beat 7: the reference answer beside the learner's, line by line. Two columns headed "Yours" and
"The ideal way", `code-md` on `code-ground`, line numbers in `code-sm`.

| Line state | Mark in the gutter | Ground | Note |
|---|---|---|---|
| The same | none | `code-ground` | |
| Changed | `-` on yours, `+` on the ideal | `ground-red`, `ground-green` | a "why" line under the ideal side: `text-sm` `steel-300` on `code-ground` |
| Only in yours | `-` | `ground-red` | the ideal side is blank on that row |
| Only in the ideal | `+` | `ground-green` | yours is blank on that row; a "why" line |

A count line closes it: "4 lines the same, 1 changed, 1 only in the ideal answer."

| Variant | Used for | Difference |
|---|---|---|
| File | `file` mode | a true line diff of the learner's file against the reference |
| Terminal | `terminal` mode | the left column is "What the yard saw": facts read from the yard, one per line; the right is the ideal commands, each with its "why". Rows are not aligned |
| Marking | `review` mode, in the build beat | one column; each line has a flag button in the gutter; a flagged line asks for a reason from the level's list |

Side by side needs 976 px; in the narrow layout each changed line is stacked, yours above the ideal.
Loading: six grey lines. Error: "The reference answer could not be loaded." with Try again.

### 4.12 Checklist item

One line of the production checklist, on paper. A row: a 20 px box, the sentence in `text-md`
`ink-900` (always in the learner's voice: "I ..."), the level it came from in `code-sm`, the date.

| State | Look |
|---|---|
| Not earned | an empty box and a blank ruled line. The wording is never shown early |
| Just earned | the stamp EARNED in `stamp-green` fades in over 200 ms; the row is `card-shade` for 3 s |
| Earned | a stamped tick in the box; the sentence; level and date in `ink-600` |
| In a Right verdict | the same sentence on the dark panel: "Checklist line earned:" and the line in quotes |

### 4.13 Impact log row

One measured before and after, on a paper chart. Columns: Measured (`text-md`), Before and After
(`code-md`, right-aligned), Change (`code-md`), Level (`code-sm`, a link).

| State | Look |
|---|---|
| Waiting for "after" | After shows two dashes; Change reads "measure in CH4-07" in `ink-600` |
| Better | Change in `stamp-green`: "91% less" |
| Worse | Change in `stamp-red`: "12% more" |
| No change | Change in `ink-600`: "no change" |
| New | the row is `card-shade` for 3 s |
| Hover, focus (on the level link) | underline; the focus ring |

Numbers are the learner's own measurements. The page never prints a number the learner did not
produce on their own machine (fiction section 8).

### 4.14 Toast

A short line at the bottom centre, 24 px above the edge: `night-800`, `border-strong`, `radius-1`,
`shadow-sheet`, a lamp, `text-sm`, at most one quiet action. One toast at a time; up to three wait;
more are folded into "3 more events" with a link to the event list.

| Kind | Lamp | Stays | Example |
|---|---|---|---|
| Information | hollow circle | 4 s | "Level reset." |
| Good | green circle | 4 s | "Checklist line earned." |
| Caution | amber triangle | 6 s | "The yard is using 1.8 GB of its 2 GB." |
| Error | red square | until dismissed | "Could not save your progress. Try again." |

| State | Look |
|---|---|
| Entering | rises 8 px and fades in over 200 ms |
| Resting | timer runs; it pauses while the pointer or focus is on the toast |
| Leaving | fades out over 120 ms |

A toast is never the only place a fact lives: yard events are in the event list, verdicts in the
verdict panel, earned lines on the checklist.

---

## 5. Screens

Routes are hash routes, so the engine's static server needs no rewrite rule: `#/welcome`, `#/route`,
`#/level/<id>`, `#/yard`, `#/log`, `#/portfolio`, `#/settings`. A skeleton is shown only when
loading takes longer than 300 ms, and is made of unlit shapes of the final layout, never a spinner
alone. Every error says what happened, then what to do, and offers Try again.

### 5.0 The frame around every screen

**Wireframe W1: the frame**

```
+--------------------------------------------------------------------------------------------------+
| [DOCK AND ROLL]  ROUTE  LEVEL  YARD  LOG  PORTFOLIO             (o) DEV YARD CONNECTED  [?] [*]  |
+--------------------------------------------------------------------------------------------------+
| one-line strip, only when needed: reconnecting / the game is not answering / the yard is down    |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|   screen content: 24 px page padding, 976 px wide in a 1024 px window                            |
|                                                                                                  |
+--------------------------------------------------------------------------------------------------+
                               [ toast: bottom centre, one at a time ]
```

Header: `night-950`, `border-hair` below. The name is a small yellow plate. Navigation is five
links in `board-sm`; the current one is `chalk-100` with a 2 px `board-yellow` line under it. "Level"
opens the level in progress and is disabled until one has been opened. At the right: the yard lamp
and its words, the shortcut sheet (`?`) and Settings. A "Skip to content" link is the first stop
for the Tab key.

| Connection | Lamp and words | Strip under the header | The rest of the page |
|---|---|---|---|
| Connected | green circle, "Dev yard connected" | none | live |
| Reconnecting (the socket dropped) | half circle, "Reconnecting" | "Showing the yard as of 09:41:07. Reconnecting." | the yard is drawn stale: board text in `led-amber-dim`, coach windows unlit |
| The yard is down | red square, "Yard not running" | on `ground-red`: "The yard is not running. Run ./start in the game folder. This page reconnects by itself." | reading works; Check my work is disabled |
| The game is not answering (10 s) | hollow circle, "No connection" | on `ground-red`: "The game is not answering on 127.0.0.1:4100. Run ./start in the game folder." Try again | everything read-only |

### 5.1 The first five minutes

Shown at `#/welcome` when the save file has no name. Three steps on a three-stop strip. The header
shows only the name plate and the yard lamp. Nothing here can be failed.

**Wireframe W2: step 1, your name**

```
+--------------------------------------------------------------------------------------------------+
| [DOCK AND ROLL]                                                      (o) DEV YARD CONNECTED      |
+--------------------------------------------------------------------------------------------------+
|   (1) YOUR NAME ========== (2) THE YARD - - - - - - (3) THE GAME SHELL                           |
|                                                                                                  |
|   +----------------------+          .------------------------------------------------.           |
|   | WELCOME              |          | DOCK AND ROLL            :   PLATFORM TICKET   |           |
|   +----------------------+          | - - - - - - - - - - - - -:- - - - - - - - - - -|           |
|                                     | NAME                     :   CH 0              |           |
|   Your name                         | YOUR NAME_               :   GORAKHPUR JN      |           |
|   [ your name_                 ]    | VALID FOR  CHAPTER 0     :   No. 000001        |           |
|   The team will call you this in    '------------------------------------------------'           |
|   chat. You can change it later       cream ticket; the name prints on it as you type            |
|   in Settings.                                                                                   |
|                                                                                                  |
|   [ PRINT MY TICKET ]                                                                            |
+--------------------------------------------------------------------------------------------------+
```

Content: one field. A name is 2 to 24 characters: Roman letters, spaces, dots, hyphens and
apostrophes. The ticket at the right is the ticket-stub component at twice its size, and it is the
only reward: the name prints on it letter by letter.
Empty: the button is disabled and the ticket's name line is blank. Loading (saving the name): the
button reads "Printing". Error (bad name): under the field, "Use 2 to 24 Roman letters. Spaces, dots
and hyphens are fine." Error (the save failed): "Could not save your name. The game did not answer.
Try again."

**Wireframe W3: step 2, what a yard is**

```
|   (1) YOUR NAME ========== (2) THE YARD ========== (3) THE GAME SHELL - - -                      |
|                                                                                                  |
|   +----------------------+                                                                       |
|   | THE YARD             |                                                                       |
|   +----------------------+                                                                       |
|   .-----------------------------.               .----------------------------------------.      |
|   | YOUR DOCKER         (unlit) |               | THE YARD                     (o) READY |      |
|   | your own containers         |    docker     | a second Docker, inside one container  |      |
|   | and images                  |  -----------> | Docker Engine <version>                |      |
|   |                             |   context     | memory cap <2 GB>    CPUs <2>          |      |
|   | The game never touches it.  |     dnr       | Everything you do in the game          |      |
|   |                             |               | happens here.                 (lit)    |      |
|   '-----------------------------'               '----------------------------------------'      |
|                                                                                                  |
|   - A mistake in the game cannot delete your own work.                                           |
|   - The yard has a memory cap, so the game cannot freeze your laptop.                            |
|   - Your docker command reaches the yard through a Docker context named dnr.                     |
|     Contexts are how you will reach real servers at work.                                        |
|                                                                                                  |
|   [ BACK ]   [ NEXT: OPEN THE GAME SHELL ]                                                       |
```

Content: two boxes and three sentences. The left box is drawn unlit (`night-900`, `border-hair`,
`steel-300` text) and stays unlit for the whole game; the right box is lit (`night-800`,
`border-strong`, a green lamp). The version, cap and CPU count come from the engine.
Empty: none. Loading: the three values show two dashes each. Error (the yard is down): the right box
is unlit with a red square lamp, "The yard is not running. Run ./start in the game folder.", and
Next is disabled.

**Wireframe W4: step 3, open the game shell**

```
|   (1) YOUR NAME ========== (2) THE YARD ========== (3) THE GAME SHELL                            |
|                                                                                                  |
|   +----------------------+                                                                       |
|   | THE GAME SHELL       |                                                                       |
|   +----------------------+                                                                       |
|   1. Open a terminal in the folder where you cloned the game.                                    |
|   2. Run this:                                                                                   |
|      +-- TERMINAL -------------------------------------------------- [ COPY ] --+               |
|      | $ ./dnr shell                                                            |               |
|      +---------------------------------------------------------------------------+               |
|   3. Your prompt now starts with (dnr). In that shell, docker means the yard.                    |
|      Keep that terminal beside this page. Type there, watch here.                                |
|                                                                                                  |
|   +---------------------------------------------------------------------------------+           |
|   | ( ) GAME SHELL                                               WAITING            |  LED row  |
|   +---------------------------------------------------------------------------------+           |
|                                                                                                  |
|   [ BACK ]   [ I SEE (dnr) IN MY PROMPT ]                                                        |
```

Content: three instructions, one command with a copy button, one LED row. If the engine can tell
that a game shell has opened, the row changes to a green lamp and "SEEN 09:41" and the button reads
"Continue". The button is enabled from the start either way, so nobody is stuck here. Continue goes
to the route map with the first ticket of chapter 0 marked as next.
Empty: the row reads WAITING. Loading: none. Error: the same strips as section 5.0.

### 5.2 The route map

`#/route`: where the learner is, and every level as a ticket.

**Wireframe W5: the route map**

```
+--------------------------------------------------------------------------------------------------+
| NEXT   CH 1 - 05   Logs mein sab likha hai      [TERMINAL] [DEV YARD]              [ CONTINUE ]  |
+--------------------------------------------------------------------------------------------------+
|   [CH 0]=o=o=o=o=o=[CH 1]=o=o=o=o=<###>=.=.=.=[CH 2]=.=.=.=.=[CH 3]=.=.=.=.=[CH 4]====.          |
|   GORAKHPUR         GONDA           train     LUCKNOW         KANPUR         TUNDLA   ||         |
|   JN  5/5           JN  4/13                  CHARBAGH        CENTRAL        JN       ||         |
|   .===================================================================================='         |
|   ||  [CH 9]========[CH 8]========[CH 7]========[CH 6]========[CH 5]                             |
|   ||  KURUKSHETRA   PANIPAT       NEW DELHI     GHAZIABAD     ALIGARH      (this row runs        |
|   ||  JN            JN                          JN            JN            right to left)       |
|   '===[CH 10]=======[CH 11]=======[CH 12]                              .--[ F ]                  |
|       AMBALA        CHANDIGARH    KALKA  '--[CH 13]--.            .----'  SHIMLA                 |
|       CANTT                       the gauge  BAROG    '--[CH 14]--'                              |
|                                   changes               SOLAN       (the hill line climbs)       |
+--------------------------------------------------------------------------------------------------+
|  +-----------------------------+   After this chapter you can                                    |
|  | GONDA JN                    |   Run, list, read logs, exec, stop, kill, inspect, limit;       |
|  | CH 1 - CONTAINERS           |   read exit codes.                                              |
|  | 13 LEVELS - 4 DONE          |                                                                 |
|  +-----------------------------+                                                                 |
|  .---------------------. .---------------------. .---------------------. .---------------------. |
|  | 04 : <level title>  | | 05 : Logs mein sab  | | 06 : <level title>  | | 07 : <level title>  | |
|  |    : [TERMINAL]     | |    : likha hai      | |    : [TERMINAL]     | |    : [TERMINAL]     | |
|  |    : (o) RIGHT      | |    : NEXT           | |    : LOCKED         | |    : LOCKED         | |
|  '---------------------' '---------------------' '---------------------' '---------------------' |
+--------------------------------------------------------------------------------------------------+
```

Content, top to bottom:

- **The next-level bar**: an LED row with the next level and the one primary button, Continue.
- **The line**: a strip map, not geography. Sixteen stop boards in three rows that snake: chapters
  0 to 4 left to right, 5 to 9 right to left, 10 to 12 left to right, then the hill line climbs to
  the top right through chapters 13 and 14 to the Finale. Station names are the sixteen in fiction
  section 5. On the plains the track is the `rail` border; from Kalka it is a single 2 px line with
  closer sleepers, and a caption says "the gauge changes".
- **Signals**: between two boards there is one 8 px lamp per level of the chapter on the left
  (up to 14). Green circle: Right. Amber: in progress or Works, but wrong. Red square: last verdict
  Wrong. Hollow: not started. Locked chapters show bare track.
- **The train**: three small coaches with lit windows, standing at the signal of the next level.
  When a level turns Right its signal turns green and the train moves one signal (480 ms,
  `ease-rail`). It never moves by itself.
- **The selected chapter**: its chapter board, the sentence from PLAN section 5 ("what they can do
  after it"), and its levels as ticket stubs, four to a row. The current chapter is selected at
  first; pressing another open board selects it.

Chapters open in order and levels open in order inside a chapter.
Empty (a new game): the train stands at Gorakhpur Jn, only chapter 0 is lit, ticket 01 is next and
the bar reads "Start: Ch 0 - 01". Loading: the track is drawn, the boards are unlit blanks, four
blank tickets. Error: "The route could not be loaded: " and the engine's reason, with Try again; the
header still works.

### 5.3 The level view

`#/level/<id>`. Every level has the same seven beats (PLAN section 4), one on screen at a time:

**chat**, **what exists**, **brainstorm**, **teach**, **build**, **verify**, **the ideal way**.

The level strip (56 high) shows a small ticket stub with the chapter and level number, the level
title, the station, the mode and yard chips and the story date. Under it the **beat rail** is a
seven-stop line. A done beat has a tick and can be revisited; the current beat is `chalk-100` over a
2 px yellow line; a beat that is not yet open is `steel-500` and cannot take focus.

| Beat | Opens when | Layout | The yard panel shows |
|---|---|---|---|
| 1 Chat | the level opens | reading | the board |
| 2 What exists | the thread is complete or skipped | doing | the map |
| 3 Brainstorm | beat 2 has been seen | reading | the board |
| 4 Teach | a guess is locked | reading | the board |
| 5 Build | beat 4 has been seen | doing | the map |
| 6 Verify | Check my work is pressed | doing | the map |
| 7 The ideal way | the verdict is Right | full width | folded to its rail |

The three layouts at a 1024 px window: **reading** is a 608 column and a 344 yard panel; **doing**
is a 464 column and a 488 yard panel; **full width** is one 976 column. The learner can override the
panel at any time (key `y`: board, map, folded). Folded, the panel is a 48 px rail with one lamp per
container.

**Wireframe W6: beat 1, chat (reading layout)**

```
+--------------------------------------------------------------------------------------------------+
| .-------.  Logs mein sab likha hai                   [TERMINAL] [DEV YARD]        18 November    |
| | 1  05 |  GONDA JN                                                                              |
| '-------'                                                                                        |
+--------------------------------------------------------------------------------------------------+
|  1 CHAT == 2 WHAT EXISTS -- 3 BRAINSTORM -- 4 TEACH -- 5 BUILD -- 6 VERIFY -- 7 THE IDEAL WAY    |
+--------------------------------------------------------------+-----------------------------------+
| #platform   18 November                                      | DEV YARD            [BOARD] MAP   |
|                                                              +-----------------------------------+
| 09:31  [VB] Vandana                                          | [#] sp-night-batch      EXITED 1  |
|        <Hinglish message from the level file>                |     dnr/night-batch:1   no port   |
| 09:32  [GS] Gurleen                                          |                                   |
|        <Hinglish message>   [SCREENSHOT <description>]       | 1 container, 0 running            |
| 09:33  [VB] Vandana                                          +-----------------------------------+
|        <Hinglish message>   (Gurleen: +1)                    | 09:30:58 container die            |
|        . . .                                                 |   sp-night-batch exitCode=1       |
|                                                              |                                   |
| [ Show all ]                                [ CONTINUE ]     |                                   |
+--------------------------------------------------------------+-----------------------------------+
        608 px                                                        344 px
```

**Beat 2, what exists.** Three short blocks in the doing layout: "In the yard now" (the objects the
level's setup made, as departure board rows, each with a small SETUP tag), "In your workspace" (the
level's files as a plain indented list with one line each on what the file is) and "Who is
involved" (the services of fiction section 2 that this level touches, as chips). The yard panel
beside it shows the map, so the learner sees the same objects drawn. The button is Continue.
Empty: "This level starts with an empty yard." Loading: "Setting up the level" with the setup steps
appearing on the map as they happen. Error: the Setup failed state of the task list (4.7).

**Wireframe W7: beat 3, brainstorm**

```
+--------------------------------------------------------------+-----------------------------------+
| BEFORE ANY TEACHING: WHAT IS YOUR GUESS?                     | DEV YARD            [BOARD] MAP   |
|                                                              +-----------------------------------+
| <the brainstorm prompt from the level file, in English>      | [#] sp-night-batch      EXITED 1  |
|                                                              |                                   |
| +----------------------------------------------------------+ |                                   |
| | [A]  <option>                                            | |                                   |
| +----------------------------------------------------------+ |                                   |
| +==========================================================+ |                                   |
| | [B]  <option>                               selected     | |                                   |
| +==========================================================+ |                                   |
| +----------------------------------------------------------+ |                                   |
| | [C]  <option>                                            | |                                   |
| +----------------------------------------------------------+ |                                   |
|                                                              |                                   |
| Why? (optional, one line)                                    |                                   |
| [ ______________________________________________________ ]   |                                   |
|                                                              |                                   |
| A locked guess cannot be changed. It is not marked.          |                                   |
| You will see it again at the end.        [ LOCK MY GUESS ]   |                                   |
+--------------------------------------------------------------+-----------------------------------+
```

Empty (the level has no brainstorm): the beat is skipped. Loading: none. Error (the guess was not
saved): "Could not save your guess. Try again." and the options stay editable.

**Wireframe W8: beat 4, teach**

```
+--------------------------------------------------------------+-----------------------------------+
| TEACH                                                        | DEV YARD            [BOARD] MAP   |
|                                                              +-----------------------------------+
| <heading>                                                    | [#] sp-night-batch      EXITED 1  |
| <a paragraph of English, at most 68 characters to a line,    |                                   |
|  with `inline code` where a name or a flag is mentioned>     |                                   |
|                                                              |                                   |
| +-- WORKED EXAMPLE, NOT THE ANSWER ------------ [ COPY ] --+ |                                   |
| | $ <a command from the level file>                        | |                                   |
| | <its output, dimmed>                                     | |                                   |
| +----------------------------------------------------------+ |                                   |
|                                                              |                                   |
| | LINUX PIT STOP                                             |                                   |
| | <two or three sentences>                                   |                                   |
|                                                              |                                   |
| Official docs:  <page title>   docs.docker.com   (new tab)   |                                   |
|                                          [ GO TO THE TASK ]  |                                   |
+--------------------------------------------------------------+-----------------------------------+
```

If the learner runs the worked example, the board beside it reacts: the panel is live in every
beat. Empty: never; a level without teach text does not pass the level check. Loading: six grey
lines. Error: "The teaching text could not be loaded." with Try again.

**Wireframe W9: beat 5, build (doing layout)**

```
+------------------------------------------------+-------------------------------------------------+
| +------+                                       | DEV YARD  memory 212 MB / 2 GB      BOARD [MAP] |
| | TASK |                                       +-------------------------------------------------+
| +------+                                       | sp-backend          network, 3 containers       |
| <the task text from the level file, English>   | .--------------. .--------------. .------------.|
|                                                | | sp-postgres  | | sp-redis     | | sp-search..||
|  [1] <step>                                    | | (o) RUNNING  | | (o) RUNNING  | | (o) RUNNING||
|  [2] <step>                                    | '=o==o===o==o=='='=o==o===o==o==' '=o==o==o==o='|
|  [3] <step>                                    | bridge (default)    network, 1 container        |
|                                                | .--------------.                                |
| Your answer                                    | | sp-night-b.. |                                |
| [ ____________________ ]                       | | [#] EXITED 1 |                                |
|                                                | '=o==o===o==o=='                                |
| Watched file                                   +-------------------------------------------------+
|  workspace/search-api/Dockerfile               | PORTS    none published                         |
|  saved 10:42:07                                | VOLUMES  [sp-pgdata  mounted by sp-postgres]    |
|                                                | IMAGES   4                             [ open ] |
+------------------------------------------------+-------------------------------------------------+
| [ HINT 0 of 3 ]  Reset level  [ CHECK MY WORK ]| 10:42:07 container start sp-redis               |
+------------------------------------------------+-------------------------------------------------+
        464 px                                          488 px
```

The answer field and the watched file appear only when the level needs them. What the build beat
holds depends on the level's mode:

| Mode | The left column holds |
|---|---|
| `terminal` | the task list |
| `file` | the task list with its watched files |
| `oncall` | first "Name the cause": a choice (4.5) and a one-line reason, locked before the task list appears |
| `review` | the pull request as a diff in marking mode (4.11) and a count: "3 of 9 marked" |
| `decision` | the options (4.5), a one-line reason, Check my work |
| `interview` | the task list and a clock in `led-lg` counting down; at zero it turns amber and reads "Over time. Finish anyway." Nothing fails |

Empty: the yard panel's own empty state (section 6.6). Loading: "Checking" (4.7). Error: 4.7.

**Wireframe W10: beat 6, verify (a Works, but wrong verdict)**

```
+------------------------------------------------+
| ( )                                            |
| (!)  WORKS, BUT WRONG              attempt 2   |
| ( )                                            |
| All 4 checks pass. One thing will hurt later:  |
| <the antipattern's sentence from the level>    |
+------------------------------------------------+
| CHECKS                    4 passed, 1 caution  |
| [v] [STATE]  <check name>               0.1 s  |
| [v] [PROBE]  <check name>               0.4 s  |
| [v] [STATE]  <check name>               0.1 s  |
| [v] [PROBE]  <check name>               0.3 s  |
| [!] [DRILL]  <antipattern name>         3.2 s  |
|     <the per-check message from the level>     |
|     expected  <what should hold>               |
|     saw       <what the engine found>          |
+------------------------------------------------+
| PROOF: WHAT THE ENGINE JUST DID                |
| 10:44:01  removed and recreated sp-postgres    |
| 10:44:03  bookings before   14                 |
| 10:44:04  bookings after     0                 |
+------------------------------------------------+
| [ HINT 1 of 3 ]    [ FIX IT AND CHECK AGAIN ]  |
+------------------------------------------------+
```

The verdict replaces the task in the left column; "Back to the task" or "Fix it and check again"
returns to beat 5 with the verdict folded to one line above the task. The yard panel stays live and
tags every event that happens during a check with CHECK, so the learner can tell the engine's
actions from their own. Empty, loading and error are the Checking and Could not check states of 4.9.

**Wireframe W11: beat 7, the ideal way (full width)**

```
+--------------------------------------------------------------------------------------------------+
| +---------------+                                                                                |
| | THE IDEAL WAY |                    Your guess before teaching:  [B] <option>  "<your reason>"  |
| +---------------+                                                                                |
+------------------------------------------------+-------------------------------------------------+
| YOURS   workspace/search-api/Dockerfile        | THE IDEAL WAY                                   |
+------------------------------------------------+-------------------------------------------------+
|  1    FROM node:24-alpine                      |  1    FROM node:24-alpine                       |
|  2    WORKDIR /app                             |  2    WORKDIR /app                              |
|  3 -  COPY . .                                 |  3 +  COPY package*.json ./                     |
|                                                |       why: <one line from the level file>       |
|  4    RUN npm ci                               |  4    RUN npm ci                                |
|                                                |  5 +  COPY . .                                  |
|  5    CMD ["node", "server.js"]                |  6    CMD ["node", "server.js"]                 |
+------------------------------------------------+-------------------------------------------------+
| 4 lines the same, 1 changed, 1 only in the ideal answer                                          |
+--------------------------------------------------------------------------------------------------+
| EARNED   Checklist line: "<line from the level>"    Impact log: <metric> <before> to <after>     |
|                                                                    [ ROUTE ]   [ NEXT LEVEL ]    |
+--------------------------------------------------------------------------------------------------+
```

The file contents above are an illustration of the layout, not a level. The beat opens only after
a Right verdict; there is no "show me the answer" button, and the last hint is the help of last
resort. Empty (nothing was earned): the Earned row is left out. Loading and error: 4.11.

### 5.4 The live yard map

`#/yard`, and the yard panel inside every level. Section 6 specifies it in full; this is the screen.

**Wireframe W12: the yard, map view, a small yard**

```
+--------------------------------------------------------------------------------------------------+
| <loco> DEV YARD  Docker Engine <version>  2 CPUs  memory [###-------] 612 MB / 2 GB  [MAP] BOARD |
+--------------+-----------------------------------------------------------------------------------+
| sp-backend   | .--------------------------. .--------------------------. .---------------------  |
| network      | | sp-search-api            | | sp-postgres              | | sp-redis              |
| 3 containers | | [=][=][=][=][=][=]  :1.2 | | [=][=][=][=][=][=]  :18  | | [ ][ ][ ][ ][ ][ ]    |
|              | | (o) RUNNING  starting    | | (o) RUNNING  healthy  1v | | [#] EXITED 137  OOM   |
|              | | mem [#####---] 160/256MB | | mem [##---    no limit   | | mem [########] 64MB   |
| =============|='==o==o==========o==o====='='==o==o==========o==o====='='==o==o=========o==o==    |
+--------------+-----------------------------------------------------------------------------------+
| sp-frontend  | .--------------------------. . - - - - - - - - - - - - - .                        |
| network      | | sp-web                   | : also on this network     :                         |
| 1 container  | | [=][=][=][=][=][=]  :1.0 | : sp-search-api            :                         |
| + 1 shared   | | (o) RUNNING  healthy     | ' - - - - - - - - - - - - - '                        |
|              | | [8080]  mem [###-----]   |                                                      |
| =============|='==o==o==========o==o====='====================================================== |
+--------------------------------------------------------------------------------------------------+
| PUBLISHED PORTS  _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _  (yellow platform line)     |
|   [8080]  to sp-web port 80/tcp   on 127.0.0.1   this machine only                    [ open ]   |
+--------------------------------------------------------------------------------------------------+
| VOLUMES  [sp-pgdata  mounted by sp-postgres]   [3f9c21ab77e0  anonymous  not mounted]            |
| IMAGES   6 images, 1 untagged                                                         [ open ]   |
+--------------------------------------------------------------------------------------------------+
| 10:42:07 container die sp-redis exitCode=137            sp-redis exited with code 137            |
+--------------------------------------------------------------------------------------------------+
```

Empty, loading and error states are in section 6.6. In the Board view the same screen is four
departure boards one under another: Containers, Networks, Volumes, Images.

### 5.5 The layer cake after a build

Shown in beat 6 when a `build` check ran, in the yard panel when a level asks for it, and when the
learner opens an image from the drawing office.

**Wireframe W13: the layer cake, two builds side by side**

```
+------------------------------------------------+-------------------------------------------------+
| BUILD 1   the first build             <t> s    | BUILD 2   after one source line changed  <t> s  |
+------------------------------------------------+-------------------------------------------------+
| 6  CMD ["node", "server.js"]   <size>  BUILT   | 6  CMD ["node", "server.js"]   <size>  REBUILT  |
| 5  COPY . .                    <size>  BUILT   | 5  COPY . .                    <size>  REBUILT  |
|                                                | ^^^^ the cache broke here: a copied file changed|
| 4  RUN npm ci                  <size>  BUILT   | 4  RUN npm ci   (checked)      <size>  CACHED   |
| 3  COPY package*.json ./       <size>  BUILT   | 3  COPY package*.json ./       <size>  CACHED   |
| 2  WORKDIR /app                <size>  BUILT   | 2  WORKDIR /app                <size>  CACHED   |
| 1  FROM node:24-alpine   base, <n> layers      | 1  FROM node:24-alpine   base, <n> layers       |
+------------------------------------------------+-------------------------------------------------+
| Read from the bottom: line 1 of the Dockerfile is the bottom layer.                              |
| When a layer changes, every layer above it is built again. (checked): the check reads this layer.|
+--------------------------------------------------------------------------------------------------+
```

Content:

- **The stack is drawn bottom-up**, like the thing it is: each layer sits on the one before, so
  "everything after a changed step is rebuilt" becomes "everything above it", which is how a stack
  behaves. Each layer is a 32 px row: the Dockerfile line number, the instruction in `code-md`
  (shortened in the middle if long), the size, a status tag. The base image is one row at the
  bottom that opens to show its own layers.
- **Status** is a word and a look: BUILT and REBUILT are lit (`led-amber` text on `led-ground`, a
  3 px `led-amber` bar at the left); CACHED is unlit (`led-amber-dim` text, hollow bar). Work that
  was done glows; work that was skipped is dark.
- **The break line** sits between the last cached layer and the first rebuilt one, with the reason
  in a sentence. The layer a check looks at carries a small pointer and "the check reads this layer"
  (written "(checked)" in the wireframe).
- **Shared layers**: in the single-image view, a layer that another image in the yard also has
  carries a link icon and "also in sp/fare-service:1".
- **Totals**: each build's time at the top. Two times make a candidate impact log row.

Cache status exists only for builds the engine ran in a check, because only then were two builds
compared. For the learner's own build the cake shows layers and sizes, and a caption: "Press Check
my work to see what was cached: the engine builds twice and compares."
Empty: "No build to show yet. Build your image in the game shell." Loading: "Building" with the
seconds counting, and rows appearing from the bottom as steps finish, if the engine reports steps.
Error (the build failed): the stack stops at the failed step; that row is on `ground-red` with a
cross, and under it the last 12 lines of build output in a code block.

### 5.6 The impact log and the production checklist

`#/log`: two paper sheets pinned on the platform, side by side (608 and 344; stacked when narrow).

**Wireframe W14: the log screen**

```
+----------------------------------------------------------------+---------------------------------+
| IMPACT LOG                                      paper chart    | PRODUCTION CHECKLIST            |
| MEASURED               BEFORE       AFTER       CHANGE  LEVEL  | "Production mein jaane se pehle"|
|----------------------------------------------------------------| 2 of <n> lines earned           |
| <metric>               <before>     <after>     91% less CH4-07|---------------------------------|
| <metric>               <before>     --          measure in     | [v] <a line you earned>  CH1-05 |
|                                                 CH4-09         | [v] <a line you earned>  CH1-13 |
|                                                                | [ ] ___________________________ |
|                                                                | [ ] ___________________________ |
|                                                                | [ ] ___________________________ |
+----------------------------------------------------------------+---------------------------------+
```

Content: the impact log is a chart of impact log rows (4.13) with shaded alternate rows and
column heads in `board-sm` `ink-600`. The checklist is a sheet of checklist items (4.12); its
printed heading is the English name, and under it, as its own line, the story's name for the list
in quotes. Lines not yet earned are blank rules, so the sheet shows how much is left without giving
any wording away.
Empty: the chart has its heads and one line, "No rows yet. A row is written when a level has you
measure a before and an after."; the checklist is all blank rules and "0 of <n> lines earned".
Loading: both sheets with grey rules. Error: "Your progress could not be read: " and the engine's
reason, with Try again; nothing is shown as empty when it is only unread.

### 5.7 The portfolio page

`#/portfolio`: one paper sheet, 760 wide, that the learner can print or save as a PDF. It is the
only screen with a print stylesheet: paper colours, no header, no buttons.

**Wireframe W15: the portfolio**

```
+--------------------------------------------------------------------------------------------------+
|                    .----------------------------------------------------------.                  |
|                    | DOCK AND ROLL                              PORTFOLIO     |                  |
|                    | <player name>                                            |                  |
|                    | Gorakhpur Jn to Shimla             39 of <n> levels      |                  |
|                    | started <date>                     IN PROGRESS           |                  |
|                    |----------------------------------------------------------|                  |
|                    | WHAT I CAN DO                                            |                  |
|                    |   Ch 0   <the chapter's outcome sentence>       RIGHT    |                  |
|                    |   Ch 1   <the chapter's outcome sentence>       RIGHT    |                  |
|                    |   Ch 4   not reached yet                                 |                  |
|                    |----------------------------------------------------------|                  |
|                    | PRODUCTION CHECKLIST                  <n> of <n> lines   |                  |
|                    |   [v] <a line you earned>                                |                  |
|                    |----------------------------------------------------------|                  |
|                    | IMPACT LOG                                               |                  |
|                    |   <metric>      <before>      <after>      <change>      |                  |
|                    |----------------------------------------------------------|                  |
|                    | MY WORKSPACE                                             |                  |
|                    |   The workspace folder is a real multi-service           |                  |
|                    |   repository. Push it and link it beside this page.      |                  |
|                    '----------------------------------------------------------'                  |
|                                    [ PRINT OR SAVE AS PDF ]                                      |
+--------------------------------------------------------------------------------------------------+
```

Content: the learner's name, the route, levels done, start and finish dates; one line per chapter
with the outcome sentence from PLAN section 5 and a stamp; the whole checklist; the whole impact
log; a note about the workspace; a small line with hints used and attempts made. No score, no rank,
no badge, no comparison with anyone.
Empty (before the first Right): the sheet with the name and "Your portfolio fills as you play."
Until the Finale is done the stamp reads IN PROGRESS and unreached chapters say "not reached yet".
Loading: the sheet with grey rules. Error: as section 5.6.

### 5.8 Settings

`#/settings`: one column, 608 wide, groups under `board-sm` heads.

**Wireframe W16: settings**

```
+--------------------------------------------------------------------------------------------------+
| +----------+                                                                                     |
| | SETTINGS |                                                                                     |
| +----------+                                                                                     |
| YOU                                                                                              |
|   Name                 [ <player name>              ]   [ SAVE ]                                 |
| DISPLAY                                                                                          |
|   Motion               (o) Follow my system    ( ) Reduced    ( ) Full                           |
|   Text size            (o) 100%    ( ) 112%    ( ) 125%                                          |
|   Yard panel           (o) Automatic    ( ) Always the board    ( ) Always the map               |
|   Story clock          [x] Show the story date in the level strip                                |
| THE YARD   (read only)                                                                           |
|   Dev yard             Docker Engine <version>     memory cap <2 GB>     CPUs <2>                |
|   Low-memory mode      off. Start the game with DNR_LOW=1 to turn it on.                         |
| PROGRESS                                                                                         |
|   Start again          [ RESET ALL PROGRESS ]   You will be asked to type your name.             |
| ABOUT                                                                                            |
|   Dock and Roll <version>. Fonts: Barlow, Barlow Condensed, Doto (SIL Open Font License 1.1).    |
+--------------------------------------------------------------------------------------------------+
```

Content: as drawn. A setting takes effect at once and is saved with the progress file; there is no
Save button except for the name. There is no theme switch (one theme), no language switch (the
story is Hinglish, the teaching is English) and no sound (the game has none). Reset all progress
opens a dialog: what it removes, a field to type the name, Cancel and a danger button.
Empty: none. Loading: values show two dashes. Error (a setting was not saved): the control goes
back to its old value and a toast says "Could not save that setting. Try again."

---

## 6. The live yard map

The game's signature: Docker's state, drawn, changing within a second of the command. This section
is the whole specification.

### 6.1 Zones

From top to bottom, the same in the full screen (976 wide) and in the level's yard panel (488):

1. **Yard head.** A small loco, the yard's name, the Engine version, the CPU count, and a memory
   gauge for the whole yard: used against the cap. At the right: the Map and Board switch and a
   Legend button, which opens a card that names every shape with its Docker word (the first and
   third columns of the table in 6.2).
2. **Tracks.** One lane per network, in name order, with the default `bridge` network last. A lane
   has a name plate (at the left, 112 wide, on the full screen; above the lane in the panel) that
   reads the network's name, the word "network" and a count. Coaches stand on the lane's track and
   wrap to a second line when the lane is full.
3. **Published ports.** The platform edge: one yellow plate per published port, in number order.
   A TCP port from 8080 to 8099 has an Open link to `http://localhost:<port>` in a new tab; any
   other port says "not reachable from your laptop: the game forwards 8080 to 8099".
4. **Volumes.** The parcel siding: one van per volume, then one trunk per bind mount.
5. **Images.** The drawing office: folded to one line with a count; opened, one drawing sheet per
   image.
6. **Events.** The last event as one line; opened, the last 200. Panel `night-900`: the event as
   `docker events` prints it in `code-sm` `chalk-100`, the plain sentence in `text-sm` `steel-300`.

### 6.2 How each Docker thing is drawn

The picture is the railway word from fiction section 6. The label is always the Docker word.

| Docker thing | Railway picture (fiction section 6) | Drawn as | What is printed on it |
|---|---|---|---|
| Container | Coach | A coach seen from the side: `night-800` body, `border-strong`, rounded top corners, a row of window slots, two bogies on the rail | The container's name; its state word |
| A running process | (the fiction: a container is only a running process) | The windows are lit `led-amber` while the main process runs, and dark when it has exited. A parked coach is still on the map | RUNNING, or EXITED with the code |
| Container name | Station code | The name line on the coach, in monospace. On the default `bridge` lane the lane's plate adds "no names here, only IP addresses" | The name as typed |
| Image | Coach design drawing | A drawing sheet: `blueprint-800`, a fine `sky-300` grid, a folded corner, `border-strong` | Repository and tag; size; "used by 3 containers" |
| Tag | Number painted on the coach side | A tag line on the coach (comfortable size) and a chip on the sheet | The tag, as `:1.2`; an image with no tag reads "untagged" |
| Digest | Number stamped on the frame | Small `code-sm` text along the bottom edge of the sheet and in the coach card | The first 12 characters after `sha256:` |
| Image layers | Build stages of a coach | Thin stacked bars on the sheet; in full, the layer cake (section 5.5) | The layer count |
| Docker Engine | Locomotive | The small loco in the yard head. It does not pull the coaches, so it is not coupled to any | The Engine version |
| Yard memory cap | Berth count and load limit | The gauge in the yard head | "612 MB / 2 GB" |
| Network | Tracks | A lane with the `rail` border running its full width | The network's name |
| A container on a network | (a coach standing on a track) | The coach's bogies sit on that lane's rail | Nothing extra |
| A container on a second network | (where the fiction says the picture breaks: a container can be on several networks) | The coach is drawn once, on the first of its networks in name order. On each other lane a dashed outline the size of a compact coach stands in its place | "also on this network", then the name |
| Published port | Platform number | A yellow plate on the coach and a matching plate on the platform edge | On the coach the host port, `8080`. On the edge: "8080 to sp-web port 80/tcp on 127.0.0.1" |
| Where a port listens | (none in the fiction) | Words on the edge plate, and an amber triangle when it is every address | `127.0.0.1`: "this machine only". `0.0.0.0`: "every address: the network can reach it" |
| Volume | Parcel van | A van: a windowless box with a sliding-door line, on its own siding | The volume's name; "mounted by sp-postgres at /var/lib/postgresql" or "not mounted" |
| Anonymous volume | Parcel van | The same van, dashed border | The first 12 characters of its name, and "anonymous" |
| Bind mount | A passenger's own trunk | A trunk: a box with a strap, in the same siding after the vans | The folder's last two path parts, then the path inside the container |
| A mount on a container | (a van is attached, not carried) | A van icon with a count at the right end of the coach; a line from coach to van while either is focused or under the pointer | The count |
| Health state | Fitness certificate | A tag on the coach with its own mark | "healthy" with a tick, "starting" with three dots, "unhealthy" with a cross, a dash titled "no health check" |
| Restart | Relief crew | A counter tag on the coach, shown when the count is above zero | "restarts 4"; in the card, the restart policy as written (`unless-stopped`) |
| Memory limit | Berth count and load limit | A gauge along the bottom of the coach: a bar with an end cap at the limit; with no limit the bar has no end cap and fades out | "160 / 256 MB", or "no limit" |
| Stop and kill | Guard's whistle, then the chain | A flag above the coach with the signal as the event gives it, and a clock counting until the process exits | "signal 15", "stopping 3.2 s" |
| Exec session | (none in the fiction) | A door mark on the coach, open while a session runs | "exec" |
| Registry | Depot | Only an edge: a sheet that was pulled slides in from the right of the drawing office | The word PULLED for 4 s |

Rules for the table: the word "yard" always means the learner's Docker daemon, never a registry; a
registry, when it must be named, is "the registry". Objects the game owns inside a yard (named
`dnr-*` and labelled `com.dockandroll.managed=true`) are hidden unless "Show the game's own objects"
is ticked in the legend; objects a level's setup made are shown like any other with a SETUP tag.

### 6.3 The coach

**Wireframe W17: a coach at both sizes, a van, a sheet and a port plate**

```
 comfortable, 184 x 84 (6 containers or fewer)          compact, 140 x 48 (7 to 16 containers)

 .----------------------------------------.             .------------------------------.
 | sp-search-api                [signal15]|             | sp-search-api                |
 | [=][=][=][=][=][=]              :1.2   |             | (o) RUNNING   2v      [8080] |
 | (o) RUNNING  healthy  restarts 2  2v   |             '=o==o=========[####--]==o==o=='
 | [8080]   mem [#####---] 160 / 256 MB   |                             ^ memory gauge on the sill
 '==o==o============================o==o=='
    ^ bogies sit on the lane's rail

 a volume (van), 148 x 40              an image (drawing sheet), 148 x 56     a port, on the edge
 .--------------------------.             .--------------------------/|          .------.
 | sp-pgdata             || |             | sp/search-api   :1.2    /_|          | 8080 |
 | mounted by sp-postgres   |             | <size>   used by 3        |          '------'
 '--o--o-------------o--o---'             | ||||  sha256:3f9c21ab77e0 |
                                          '---------------------------'
```

Anatomy of the comfortable coach, line by line: the name in `code-md`, with a signal flag at the
right only while a stop is in progress; six window slots (16 x 10) and the tag in `code-sm`; the
lamp and state word in `text-xs`, then health, restarts and mounts; the port plate and the memory
gauge with its figures. The gauge's track is `line-600`; its fill is `steel-300` below 80% of the
limit, `signal-amber` from 80%, and `signal-red` only when the yard reports an out-of-memory kill;
the end cap is a 2 px `chalk-100` mark. The compact coach keeps the name on its own line (17 characters fit; a
longer name is shortened in the middle and is whole in the card), then the lamp, the state word,
the mount count and the port plate; the memory gauge is a 3 px bar along the sill.

| State of the container | Lamp | Windows | Word | Also |
|---|---|---|---|---|
| Created, never started | hollow circle | dark | CREATED | |
| Running | green circle | lit | RUNNING | uptime in the card |
| Running, health starting | green circle | lit | RUNNING | tag "starting", three dots, amber |
| Running, unhealthy | green circle | lit | RUNNING | tag "unhealthy", cross, red; the coach border turns `signal-red` |
| Paused | two amber bars | lit, drawn in `led-amber-dim` | PAUSED | |
| Stopping | green circle | lit | STOPPING | the signal flag and the clock |
| Restarting | amber half circle | dark | RESTARTING | blinks 5 times, then steady; the counter goes up |
| Exited, code 0 | hollow circle | dark | EXITED 0 | name in `steel-300` |
| Exited, other code | red square | dark | EXITED 137 | the code in `signal-red` |
| Killed for memory | red square | dark | EXITED 137 | tag OOM; the gauge is full and red with a break mark |
| Dead | red square with a cross | dark | DEAD | |
| Hover | | | | the coach's border turns `chalk-100`; the body does not change |
| Selected | | | | `border-select`; the card is open; its sheet, vans and stand-ins are outlined |
| Focus | | | | the focus ring |
| Stale (reconnecting) | as last seen, in `steel-500` | dark | as last seen, in `steel-300` | |

**The coach card.** Pressing a coach (or its board row) opens a card beside the map, 344 wide:
name and short id; image, tag and digest; state, exit code and "OOM killed" when the yard says so;
health; restart policy and count; memory and CPU limits and current memory; each network with the
container's address on it; each mount with its type, both paths and read-only or read-write; each
published port with the address it listens on; the count of environment variables (never their
values); the command. The card ends with one line: "See this yourself:" and `docker inspect <name>`
with a copy button. Vans, sheets and port plates open the same kind of card for their object.

### 6.4 Staying readable with 12 containers, 4 networks and 6 volumes

| Containers in the yard | Coach size | Coaches to a lane line (976 wide, 488 wide) |
|---|---|---|
| 6 or fewer | comfortable | 4, 2 |
| 7 to 16 | compact | 5, 3 |
| more than 16 | compact, and the Board view is shown first with a line "17 containers: showing the board. The map is one press away." | 5, 3 |

How it stays readable:

- **No line is drawn unless asked for.** Networks are lanes, so "on the same network" is "in the
  same lane", with no wires. A container on a second network is a dashed stand-in in that lane, not
  a line across the map. Mounts are a count on the coach and a sentence on the van. Lines appear
  only for the one object that is focused or under the pointer, and at most 8 at once.
- **Every relation is also written**, so nothing depends on hovering: the lane's count ("1
  container + 3 shared"), the van's "mounted by", the plate's "to sp-web port 80".
- **The layout is plain flow**, lane by lane, with wrapping. Nothing is positioned by script, so
  nothing overlaps, at any width.
- **The budget at 12, 4 and 6** on the full screen: yard head 48; lanes at most 6 lines of 56
  (336); platform edge 44; volumes 60 (six vans of 148 fit one line of 976); images folded 32;
  events folded 28; gaps 40: 588 px in the worst case, about 500 in a usual one, against the 600 px
  the smallest supported window gives. In the 488 panel the worst case is about 680 px; the panel
  scrolls and the lanes come first.
- **A count never lies.** A stand-in is dashed, has no lamp and no windows, and is never counted as
  a container: ten containers from one image are ten coaches and one sheet.

**Wireframe W18: the map at 12 containers, 4 networks, 6 volumes (976 wide, compact coaches)**

```
+--------------------------------------------------------------------------------------------------------------+
| <loco> DEV YARD  Docker Engine <version>  memory [#######---] 1.4 GB / 2 GB   12 containers   [MAP] BOARD    |
+--------------+-----------------------------------------------------------------------------------------------+
| sp-backend   | [sp-fare-service ] [sp-payment-mock ] [sp-postgres     ] [sp-redis        ] [sp-search-api   ]|
| network      | [(o) RUNNING     ] [(o) RUNNING     ] [(o) RUNNING  1v ] [(o) RUNNING  1v ] [(o) RUNNING     ]|
| 8 containers | [sp-search-api-2 ] [sp-search-api-3 ] [sp-ticket-worker]                                      |
|              | [(o) RUNNING     ] [(o) RUN starting] [(~) RESTARTING 4]                                      |
+--------------+-----------------------------------------------------------------------------------------------+
| sp-frontend  | [sp-web          ] :sp-search-api   : :sp-search-api-2 : :sp-search-api-3 :                   |
| network      | [(o) RUNNING 8080]  dashed: also on this network, drawn on sp-backend                         |
| 1 + 3 shared |                                                                                               |
+--------------+-----------------------------------------------------------------------------------------------+
| sp-tools     | [sp-debug        ] [sp-registry     ]                                                         |
| network  2   | [( ) CREATED     ] [(o) RUNNING 8090]                                                         |
+--------------+-----------------------------------------------------------------------------------------------+
| bridge       | [sp-migrate      ]                                                                            |
| (default)  1 | [( ) EXITED 0    ]  no names here, only IP addresses                                          |
+--------------------------------------------------------------------------------------------------------------+
| PORTS    [8080] to sp-web port 80/tcp on 127.0.0.1     [8090] to sp-registry on 0.0.0.0 (!) every address    |
| VOLUMES  [sp-pgdata] [sp-redisdata] [sp-registry-data] [sp-tickets] [a1b2c3d4e5f6] [0f9e8d7c6b5a]            |
| IMAGES   9 images, 1 untagged                                                               [ open ]         |
| 11:02:44 container start sp-search-api-3                                                                     |
+--------------------------------------------------------------------------------------------------------------+
```

### 6.5 From Docker event to what the learner sees

Event names are the ones the official `docker events` reference lists for each object type. The
engine sends the page two things for each: the event, and the yard's new state. **The state is the
truth; the event only decides which animation plays.** If an event never arrives, the next state
still corrects the picture, without the animation.

"Stays" is how long the result remains: "until changed" means until another event changes it.
The table says what to draw when an event arrives. It does not claim which events a command
fires or in what order, beyond the example on the reference page: create, network connect and
start for a run; kill, die, network disconnect and stop for a stop.

| Docker event | On the map | On the board and in the event list | How long |
|---|---|---|---|
| `container create` | An outline coach rolls in from the left end of its network's lane to the end of the line. Windows dark, hollow lamp | A new row at the bottom: CREATED | Rolls in 480 ms. Stays until changed |
| `container start` | The windows light one after another, left to right; the lamp turns to a green circle | Status refreshes to RUNNING | 200 ms. Stays until changed |
| `container die`, exit code 0 | The windows go dark together; hollow lamp; the word EXITED 0 | Status EXITED 0, the row dims | 120 ms. Stays until the container starts again or is removed |
| `container die`, any other exit code | The windows go dark; red square; EXITED and the code in red; the coach's border is red for 2 s | Status EXITED 137 in red; the event line carries `exitCode=137` | 120 ms. The code stays until the container starts again or is removed |
| `container oom` | The memory gauge fills to its end cap, turns red and shows a break mark; the tag OOM appears | The Memory cell reads OOM | Within 100 ms. Stays until the container starts again |
| `container kill` | A flag above the coach shows the signal as the event gives it ("signal 15"); a clock on the coach starts counting tenths of a second | An event line with `signal=15` | The flag and clock run until `die`; then "stopped in 10.2 s" stays 8 s and is kept in the card |
| `container stop` | Nothing new: `die` already drew it | An event line only | None |
| `container destroy` | The coach rolls out to the right; the coaches after it close the gap | The row reads REMOVED, then is taken out | Rolls out 480 ms; gap closes 200 ms; REMOVED shows 2 s |
| `container restart` | The restart counter on the coach goes up by one and is outlined for 2 s | Status RESTARTING, then RUNNING; the count beside it | Blinks 5 times (5 s), then steady. The count stays |
| `container health_status` | The health tag changes: three amber dots, a green tick or a red cross; "unhealthy" also turns the coach's border red | The Health cell refreshes | 200 ms. Stays until changed |
| `container pause`, `container unpause` | The lamp becomes two amber bars and the windows dim; back again on unpause | Status PAUSED, then RUNNING | 200 ms. Stays until changed |
| `container rename` | The name line refreshes to the new name | The Container cell refreshes; the event line has both names | 320 ms. Stays |
| `container update` | The end cap of the memory gauge moves to the new limit and is outlined for 3 s | The Memory cell refreshes | 200 ms. Stays |
| `container exec_start` to `container exec_die` | A door mark on the coach opens, with the word "exec" | An event line for each | Shown for as long as the session runs |
| `network create` | A new lane appears in name order and its rail is laid from left to right. "No containers on this network" | A new row on the Networks board | 320 ms. Stays |
| `network connect` | If it is the container's first network, the coach settles onto the rail (its bogies drop 4 px). If it is another one, a dashed stand-in appears in that lane | The lane's count goes up; an event line with the container's name | 200 ms. Stays until disconnect |
| `network disconnect` | The stand-in (or the coach) lifts off that lane. A container left with no network moves to a lane named "no network" | The lane's count goes down | 200 ms. Stays |
| `network destroy` | The rail is taken up from right to left and the lane closes | The row reads REMOVED, then is taken out | 320 ms; REMOVED shows 2 s |
| `volume create` | A van rolls into the parcel siding, labelled "not mounted" | A new row on the Volumes board | Rolls in 480 ms. Stays |
| `volume mount` | The van's label changes to "mounted by" and the container's name; the mount count on the coach goes up; a line joins the two | The row's "Mounted by" cell refreshes | Label 200 ms; the line shows 2 s, then only on focus. Stays until unmount |
| `volume unmount` | The mount count on the coach goes down; when nothing mounts it the van reads "not mounted" again. **The van stays** | The cell refreshes | 200 ms. The van stays until `volume destroy` |
| `volume destroy` | The van rolls out of the siding | The row reads REMOVED, then is taken out | Rolls out 480 ms; REMOVED shows 2 s |
| `image pull` | A drawing sheet slides into the drawing office from the right edge, stamped PULLED. If the office is folded, its count goes up and is outlined | A new row on the Images board | Slides in 480 ms; the stamp stays 4 s |
| `image tag` | A tag chip appears on the sheet. If the tag was on another sheet before, it leaves that sheet in the same frame, and a sheet with no tag left reads "untagged" | The Tag cell refreshes on both rows | 320 ms. Stays until changed |
| `image untag`, `image delete` | The chip leaves the sheet; on delete the sheet slides out to the right | The row refreshes, or reads REMOVED and is taken out | 320 ms; slides out 480 ms |
| `image push` | The sheet is stamped PUSHED | An event line | The stamp stays 4 s |

Rules for the stream:

1. **One render per 100 ms.** Events are gathered for up to 100 ms and drawn together, so a coach
   is on the map within 580 ms of its event at the latest (100 ms and a 480 ms roll).
2. **Every state is seen.** Each container has its own queue with `dwell-min` between states, so
   `docker run hello-world` is seen as roll in, lit, dark with EXITED 0. If a queue falls more than
   3 s behind, it jumps to the newest state.
3. **At most 4 things move at once.** In a burst (a Compose stack starting) the first 4 animate and
   the rest appear in their end state.
4. **The event list is the record.** Each line is written the way `docker events` prints it (time,
   object type, action, name, the attributes the event carries) with a plain sentence beside it.
   It keeps the last 200 lines. Lines that happened during a check carry a CHECK tag.
5. **Nothing is guessed.** The page prints a signal number, an exit code or "OOM killed" only when
   the yard reported it, and never explains a code the level text has not explained.
6. **Memory figures** are refreshed at most every 5 s, and only while a yard view is on screen.

### 6.6 Empty, loading, stale and error

| State | What the map shows |
|---|---|
| Empty yard | The yard head, one unlaid stretch of track drawn in `line-600`, and: "The yard is empty. Run a container in the game shell and it appears here." Ports, volumes and images each say "none" |
| Loading | The yard head with two dashes for each value, three unlit lane shapes. Only after 300 ms |
| Stale (reconnecting) | Everything as last seen but unlit: windows dark, lamps `steel-500`, and the strip of section 5.0 |
| Yard down | The yard head with a red square, no lanes, and: "The yard is not running. Run ./start in the game folder." |
| Quiet for 3 minutes in a build beat | One line under the yard head: "Nothing has happened in the yard for 3 minutes. Is your prompt showing (dnr)?" It goes away at the next event and is shown once per level |

### 6.7 Keyboard and screen readers

Tab moves between zones: yard head, tracks, published ports, volumes, images, events. Inside a zone
the arrow keys move between objects (left and right along a lane, up and down between lanes); Enter
or Space opens the card; Esc closes it and returns focus to the object. `y` switches Map and Board.

The Board view is the accessible equivalent and is built from real tables. Each object on the map is
a button with a full name, for example: "container sp-search-api, running, healthy, port 8080,
memory 160 of 256 megabytes, on networks sp-backend and sp-frontend". A polite live region reads the
plain sentence of each event, at most one message every 2 seconds, and sums a burst ("3 containers
started").

### 6.8 What the map needs from the engine

A wish list for the engine task, so the two sides meet. For each yard: name, Engine version, CPU
count, memory cap and use. For each container: id, name, image reference and digest, state, exit
code, whether it was killed for memory, health, restart policy and count, memory limit and use,
networks with addresses, mounts, published ports with the address they listen on, environment
variable count, command, whether the level's setup made it. For each network, volume and image:
name, what uses it, and for an image its tags, digest, size and layers. For each event: the object
type, the action, the object's id and name, the attributes, the time, and whether it happened
during a check. And, if it can be had, the time a game shell was last seen.

---

## 7. The wrong-shell case

The learner ran the command in an ordinary terminal. It worked, on their own Docker. The yard saw
nothing, and the page cannot see their own Docker (the game never touches it). So the page reasons
from what it can see:

| Sign | When it is read | What the page does |
|---|---|---|
| No event from the yard since the build beat opened, and Check my work fails with every failed check saying the thing was not found | at the verdict | The verdict is Wrong, and its first block is the one drawn below, in place of the usual sentence |
| No event from the yard for 3 minutes in the build beat of a `terminal` level, with the page visible | once per level | The quiet line of section 6.6 under the yard head. No dialog, no toast |
| The engine reports that no game shell has been seen (only if it can) | at any time in a build beat | The yard head shows a hollow lamp and "Game shell not seen" |

**Wireframe W19: the verdict when the yard saw nothing**

```
+------------------------------------------------+-------------------------------------------------+
| ( )                                            | DEV YARD  memory 54 MB / 2 GB       BOARD [MAP] |
| ( )  WRONG                         attempt 1   +-------------------------------------------------+
| (#)                                            |                                                 |
| THE YARD SAW NOTHING                           |   - - - - - - - - - - - - - - - - - - - - - -   |
| Events from the yard since you opened this     |                                                 |
| task: 0. Your command probably ran on your     |   The yard is empty. Run a container in the     |
| own Docker, not in the yard.                   |   game shell and it appears here.               |
|                                                |                                                 |
|  1. Look at your prompt. It must start         |                                                 |
|     with (dnr).                                |                                                 |
|  2. If it does not, run this in the game       |                                                 |
|     folder:                                    |                                                 |
|     +-- TERMINAL --------------- [ COPY ] --+  |                                                 |
|     | $ ./dnr shell                         |  |                                                 |
|     +---------------------------------------+  |                                                 |
|  3. Run your command again, in that shell.     |                                                 |
|                                                |                                                 |
| To check which Docker a shell is talking to:   |                                                 |
|     +-- TERMINAL --------------- [ COPY ] --+  |                                                 |
|     | $ docker context ls                   |  |                                                 |
|     +---------------------------------------+  |                                                 |
| The line with the asterisk must be dnr.        |                                                 |
|                                                |                                                 |
| Nothing is broken. What you started is on      |                                                 |
| your own Docker, outside the game.             |                                                 |
+------------------------------------------------+-------------------------------------------------+
| CHECKS   0 passed, 1 failed  (folded)          | no events yet                                   |
| [ HINT 0 of 3 ]          [ BACK TO THE TASK ]  |                                                 |
+------------------------------------------------+-------------------------------------------------+
```

Rules:

- It is still a Wrong verdict, because a check did fail; the block gives the likeliest cause first,
  which is what a Wrong verdict promises. The level's own failure messages are folded below it.
- The page says "probably". It cannot know, and it never claims to have seen the learner's own Docker.
- It gives the proof it does have: the count of yard events since the task opened, and the empty
  map beside it.
- It never blames, and it never tells the learner to clean up their own Docker: that is theirs.
- The block is shown at most twice in a level. After that the verdict goes back to the level's
  own message, with one line kept above it: "The yard still has not seen anything from you."
- The same block serves the opposite mistake in later chapters (a command meant for the prod yard
  typed in the dev yard) with the yard names changed; that case is designed with Chapter 12.

---

## 8. Limits

### 8.1 Width and height

- Designed at a 1024 px window; tuned again at 1280 px; the columns are in section 2.5.
- **From 640 to 1023 px the page still works**, in one column: the yard panel becomes a strip
  under the level strip showing the lamps and the last event, and opens over the content as the
  Board view; the diff stacks; tickets are two to a row. This is below what the spec asks, and it is
  here because a 1366 px laptop cannot show a terminal beside a 1024 px page.
- Under 640 px: one station board, "Make this window wider", and the yard lamp. Nothing else.
- Height: every screen is usable in a window 600 px high. In the build beat the task, the answer
  field and the action bar are reachable without scrolling the page; long text scrolls inside its
  own column and the action bar stays put.
- At 200% browser zoom the page falls into the narrow layout and loses nothing.

### 8.2 Keyboard

Everything can be done from the keyboard, in the order it is seen: header, level strip, beat rail,
the left column, the yard panel. A "Skip to content" link comes first. Focus is always visible
(section 2.6) and never trapped, except inside a dialog, which returns focus to its opener.

| Key | Does | Where |
|---|---|---|
| `Tab`, `Shift+Tab` | next and previous control | everywhere |
| `1` to `7` | go to that beat, if it is open | level view |
| `c` | Check my work | build beat |
| `h` | open or close hints | build and verify beats |
| `y` | yard panel: board, map, folded | level view; Map and Board on the yard screen |
| arrow keys | move inside a radio group, a lane or a board | where focus is |
| `Enter`, `Space` | press; open a card or a row | where focus is |
| `Esc` | close the drawer, card or dialog | when one is open |
| `?` | the shortcut sheet | everywhere |

Single-letter keys do nothing while the cursor is in a text field, and can be switched off in the
shortcut sheet.

### 8.3 Colour and contrast

Every text pair meets WCAG AA and is listed in section 2.2; body text meets 7:1. No information is
carried by colour alone: every state has a word and a shape (the lamp table in section 4). The focus
ring is at least 3:1 on every surface. Headings are in order (one `h1` per screen), boards and tables
are real tables, and every icon button has a text name.

### 8.4 Reduced motion

The page follows `prefers-reduced-motion`, and Settings can force either way.

| With motion | Reduced |
|---|---|
| A coach, van or sheet rolls in or out (480 ms) | It appears or disappears with a 120 ms fade |
| Windows light one after another | They light at once |
| RESTARTING blinks 5 times | Steady, with the word and the count |
| A board cell goes dark and cools (320 ms) | The text changes at once and is underlined for 2 s |
| The train moves along the line | It is drawn at the new signal |
| Chat messages arrive one at a time | All are shown |
| A drawer slides, a toast rises | They appear with a 120 ms fade |
| A line joins a coach and a van for 2 s | Both are outlined for 2 s |

Nothing flashes more than once a second, with or without motion.

### 8.5 Weight

The learner's laptop may have 8 GB, with Docker holding part of it. Budgets, to be measured by the
UI task's check and to fail its build when broken:

| What | Budget |
|---|---|
| JavaScript needed for the first screen, with React | 130 KB gzipped |
| All JavaScript, every lazily loaded part included | 200 KB gzipped |
| Any one lazily loaded part | 30 KB gzipped |
| CSS | 20 KB gzipped |
| Web fonts | 73,460 bytes today; 120 KB by this brief; 300 KB by the spec |
| The icon sprite | 12 KB gzipped |
| Raster images, video, audio | none |
| Requests to any host but `127.0.0.1` | none |
| Elements on the yard screen at 12 containers, 4 networks, 6 volumes | 1,500 |
| Elements on any screen | 2,500 |
| Lines kept in the event list | 200 |
| Renders caused by the event stream | one per 100 ms |
| Things moving at once | 4 |
| Memory use of the tab after an hour of play | 150 MB as the browser's task manager reports it |

To stay inside them:

- **No animation library.** Everything in section 2.7 is a CSS transition or a short CSS keyframe;
  rolling in and closing a gap are done by measuring once and transforming. No library is small
  enough to be worth what these few motions need.
- **No library for**: components, icons, charts, syntax colouring, diffing, dates, state. Code
  colouring is three tiny rules (comments, Dockerfile instructions, flags and strings). The engine
  sends diffs already aligned. Teach text uses a fixed subset: paragraphs, headings, lists, inline
  code, code blocks, one link, three callouts.
- **No router larger than 3 KB gzipped**; seven hash routes do not need more.
- **Screens are loaded when first opened**: the level view, the yard screen, the log, the portfolio
  and settings are separate parts.
- **Nothing runs while nothing happens.** No animation frame loop, no polling timer in the page; a
  hidden tab stops drawing and asks for the yard's state once when it is shown again.
- **Nothing costly to paint.** No `backdrop-filter`, no blur, no large shadows, no animated
  gradients; `glow-lamp` only on lamps and lit boards.

Browsers: the current Chrome, Edge and Firefox, and Safari on macOS.

### 8.6 What is not designed here

A day theme; sound; a phone layout; the cluster view of Chapter 13 (services and replicas across
three yards; the yard head gets a switcher between yards and nothing more); languages other than
the two the game uses.

---

## 9. Copy rules

Two kinds of text share the page and never share a block (fiction section 7, rule 1).

**Interface text** is everything the page itself says: buttons, labels, empty states, errors,
verdict names, and the teach, task, hint and check text that comes from level files.

1. Plain English. Sentence case in the source; capitals come from the board style.
2. Short. A button is one to four words and starts with a verb. A message is one or two sentences
   of at most 16 words each.
3. The real Docker word, always, and never translated: container, image, network, volume, port,
   tag, digest, health check. Names, commands and paths are set as code.
4. Say what happened, then what to do. Never only "Something went wrong".
5. No railway words, no jokes, no exclamation marks, no emoji, no "please", "oops", "sorry",
   "successfully" or "simply".
6. Never blame and never praise the person. "A check failed", not "you failed"; "All 4 checks
   passed", not "Great job".
7. The three verdict names are fixed: Wrong; Works, but wrong; Right. Never "Correct", "Passed",
   "Failed", "Almost" or "Partially right".
8. Fixed words: the yard (not sandbox), the game shell (not the dnr terminal), Check my work (not
   Submit), Hint (not Help), the game folder (not the repo root).
9. Numbers are digits with a unit and a space: `3.2 s`, `256 MB`, `1.42 GB`, `Rs 499`. Times are
   24-hour.

**Story text** is the chat thread, the chai break, a level's title and the story's own name for the
checklist.

1. Hinglish in Roman script, written by level writers under fiction section 7, never by the page.
   The page has no Hinglish strings of its own.
2. It appears only in the chat thread component, on the title line of a ticket and the level strip,
   and as the one quoted line on the checklist sheet.
3. The page adds nothing to it and changes nothing in it, except replacing `{{player.name}}`.
4. It is marked `lang="hi-Latn"`; interface text is `lang="en"`.

Example strings. The story lines are quoted from `docs/fiction.md` and `docs/PLAN.md`; the
interface lines are final.

| # | Kind | Where | String |
|---|---|---|---|
| 1 | Interface | Build beat, primary button | Check my work |
| 2 | Interface | Yard map, empty | The yard is empty. Run a container in the game shell and it appears here. |
| 3 | Interface | Verdict Wrong, wrong shell | The yard saw nothing. Your command probably ran on your own Docker, not in the yard. |
| 4 | Interface | Verdict Works, but wrong | All 4 checks pass. One thing will hurt later: |
| 5 | Interface | Verdict Right | All 4 checks passed. |
| 6 | Interface | Under the header, reconnecting | Showing the yard as of 09:41:07. Reconnecting. |
| 7 | Interface | Under the header, game down | The game is not answering on 127.0.0.1:4100. Run ./start in the game folder. |
| 8 | Interface | Brainstorm, under the options | A locked guess cannot be changed. It is not marked. You will see it again at the end. |
| 9 | Interface | Hint drawer, last hint | Last hint. It is close to the answer. |
| 10 | Interface | Locked ticket | Finish level 04 first. |
| 11 | Interface | Layer cake, learner's own build | Press Check my work to see what was cached: the engine builds twice and compares. |
| 12 | Interface | Check row, not run | Not run, because an earlier check failed. |
| 13 | Interface | Verdict Wrong, from a level file (PLAN section 4) | That id is not in the logs of sp-night-batch. Did you read the stopped container too? |
| 14 | Story | Ticket and level strip (PLAN section 4) | Logs mein sab likha hai |
| 15 | Story | Chat, Vandana (fiction section 7) | Pehle logs dekho, phir guess karo. Ulta mat karna. |
| 16 | Story | Chat, the handover message (fiction section 7) | Steps task card pe hain. Atak jao toh yahin likh dena. |
| 17 | Story | Chat, Pawan (fiction section 7) | ticket-worker gaya. Teesri baar. Dekh raha hoon. |
| 18 | Story | Checklist sheet, quoted name (fiction section 8) | Production mein jaane se pehle |
