# Cookie UI + SFX (UI area)

Files: `ui.js` (orchestrator, contract API), `menus.js` (action ring, pickers, context menu),
`bubbles.js`, `dialogs.js` (confirm, toasts, fx particles), `pomodoro.js` (setup sheet, focus HUD, round cards),
`device.js` (status device: Stats / Day / Closet / Setup), `gacha.js` (capsule machine), `font.js` (self-made
bitmap font "Cookie Mono"), `icons.js` (12×12 pixel icons + Cookie face variants), `styles.js` (all CSS, injected),
`util.js`. Audio: `../audio/sfx.js`. Test bench: `dev/ui-lab.html` (soundboard, fake core, `step(n)` helper).

## Contract API (CONTRACTS §3) — all implemented
`new UI({root, dispatch, sfx, catalog, drawItem})`, `update(state, dt)` (dt in seconds; ms is tolerated),
`onPetClick(info)` (toggles the action ring), `onPetContext(info)` (context menu at info.x/y), `onEvent(name, data)`,
`say(text, {mood, duration, priority, id, style:'thought', big, silent})` → id, `toast(text, {icon, kind:'info'|'good'|'warn'|'bad'|'level', duration, sound, dedupe})`,
`confirm({title, text, ok, cancel, icon, danger, bin, stats, warning})` → Promise<boolean>, `isOverUI(x,y)`, `busy`.

## Core hooks (added with the yeet / bond contract)
* `openPanel(name)` — tray / Ctrl+Alt+M. `'status'|'focus'|'wardrobe'|'gacha'|'settings'|'feed'` (also `'schedule'`, `'play'`, `'tricks'`).
* `closeMenu()` — call when a drag of Cookie starts. Closes the ring, pickers and context menu; panels stay. The UI also
  calls it itself when `state.ui.menuAllowed` goes false.
* `window` `'blur'` → closes menus only (ring / pickers / context menu). Device, focus sheet, gacha and dialogs stay.
* `capturesAll` getter — true only while a confirm dialog is open. Then make the whole overlay capture the mouse.
* `isOverUI(x, y)` is now precise: true only over actual ring buttons, menus, panels, HUD (+6 px slack), or while a
  dialog is open / the device is being dragged by its top bar. Rects are re-measured lazily at most once per `update()`
  while something is open, so calling it on every mousemove is cheap.
* `state.bond {love, fear, stance, label}` — status device shows a BOND block (stance face + label, 10 love hearts,
  a Jitters meter that is grey when calm, amber from 35, coral + blinking from 60). When scared/wary: ring Feed/Play
  tooltips suggest snacks / going gently, Play picker "Come here!" says "He may not come right now…", the context menu
  gets a small note row at the top, and speech-bubble text trembles briefly (off with reduceMotion).
* New sounds: `bonk splat bounce skid whistle yeet wobble gasp shiver` (throttled per name so wall bounces don't
  machine-gun: bonk 70 ms, bounce 90 ms, whistle 500 ms…).

## Extras
`closeAll(silent)`, `open('status'|'wardrobe'|'settings'|'schedule'|'gacha'|'focus'…)`, `act(id, arg)` (same actions as the ring),
`unsay(id)`, `clearBubbles()`, `destroy()`. `sfx.names`, `sfx.has(name)`, `sfx.moods`; `sfx.babble` returns its length in seconds.

## How core should call me
* Call `ui.update(snapshot, dt)` every frame **after** drawing the pet (anchors from the same frame).
* Click-through: `host.setInteractive(ui.capturesAll || ui.isOverUI(x,y) || petHit)`. Outside the UI the overlay stays
  click-through; "click outside to close" arrives as window `blur` (handled by the UI). The invisible scrim only
  matters when the overlay is capturing (dialogs, or the dev lab).
* While `ui.busy`, keep the pet from wandering off (ring follows small moves only).
* Bin: `ui.confirm({ title:'Empty the Recycle Bin?', text:…, icon:'trash', danger:true })` — item count & size are taken
  from `state.bin` automatically; Cancel is the default button.
* Events I handle: `pomodoro.done`, `pomodoro.phase` (phase transitions are also detected from state), `gacha.result`
  (data = `{id, rarity, duplicate, refund}`; falls back to `state.gacha.last`), `levelup {level}`, `bin.done {ok, count, bytes, error?}`,
  `fed {food, taste, favourite}`, `needs.low {need}`, `schedule.block {block}`, `coins {amount}`.
* Sounds: UI plays its own `ui.*`, the whole gacha sequence, and `focus.start/focus.end/break.end/coin/levelup` on
  transitions. Same-name jingles within 250 ms are deduped in `sfx`, so core playing them too is harmless.
* UI syncs `sfx.setVolume/setMuted` from `state.settings` whenever they change.
* Settings keys sent via `settings.set`: volume, muted, size (S/M/L), quietFocus, perchOnWindows, wanderRange
  ('nearby'|'screen'), startWithWindows, hideInFullscreen, speechFrequency ('off'|'low'|'normal'|'high'), reduceMotion.
  Rename via `rename {name}` (max 16 chars).

## Design notes
Pixel boxes use notched 3px box-shadow borders + chunky drop shadow; text is a bitmap font drawn at integer device
pixels (sizes 1.5/2/3 = CSS px per font px, rounded to whole device px). Ring picks the first arc that keeps all 9
buttons on screen (full circle → top arc → side arcs → bottom) and never goes below his feet when he's on the floor.
`reduceMotion` kills all UI animation. Quiet-focus suppresses need/schedule toasts and confetti.
