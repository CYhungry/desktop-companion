# Cookie Pet — Module Contracts

Read `CHARACTER.md` first (who Cookie is, palette, how he moves).

Electron app. One **transparent, frameless, always-on-top overlay window** covers the primary display.
Everything (pet, props, UI) is drawn inside it. The window is click-through except where the cursor is
over the pet or over a UI element — core toggles that every frame.

```
cookie-companion/
  main/            (CORE)  Electron main process: overlay window, tray, cursor polling, desktop sensing, save file
  preload.js       (CORE)  window.host bridge
  renderer/
    index.html     (CORE)  <canvas id="stage"> + <div id="ui"> ; loads core/app.js
    core/          (CORE)  game loop, world/physics, brain (behaviours), needs, schedule, pomodoro, interaction, lines
    shared/        (CORE)  palette.js, catalog.js (foods, accessories) — read-only for others
    anim/          (ANIM)  procedural pixel-art character + props + particle emotes
    ui/            (UI)    all DOM UI: action ring, status device, pomodoro HUD, speech bubbles, dialogs, gacha, settings, icons
    audio/         (UI)    chiptune SFX synth
  dev/
    shim.js        (CORE)  fake window.host so any page runs in a normal browser
    anim-lab.html  (ANIM)  animation test bench
    ui-lab.html    (UI)    UI test bench
```

**Ownership is strict.** Only edit files in your area. If you need something from another area, write it in
`notes/<area>-requests.md` (e.g. `notes/ui-requests.md`) and work around it meanwhile. Core reads those.
Stubs for every API below already exist so all sides can run before the others are done — **replace the stub
in place, keep the exported names/signatures** (adding extra optional methods is fine — document them in
your area's `README.md`).

No build step. Plain ES modules (`<script type="module">`), modern Chromium, no npm UI deps, no external
fonts/CDNs (fully offline). Pixel style everywhere: crisp, `image-rendering: pixelated`, integer scales.

---------------------------------------------------------------------------------------------------------
## 1. Coordinates & rendering

* All positions are **CSS px in the overlay window** (= DIP relative to the primary display's top-left).
* The pet's position is its **feet anchor**: `x` = horizontal centre, `y` = ground contact line.
* `<canvas id="stage">` is sized to `innerWidth*dpr × innerHeight*dpr`. Core clears it and passes the raw 2D
  context with an **identity transform (device pixels)**. Drawers convert: `devX = cssX * dpr`.
* Pixel art: one art-pixel = `px = Math.max(1, Math.round(scale * dpr))` device pixels, positions snapped to
  whole device pixels. `imageSmoothingEnabled = false`. Default `scale = 3` (user setting S/M/L = 2/3/4).

---------------------------------------------------------------------------------------------------------
## 2. ANIM — `renderer/anim/animator.js`

```js
export class Animator {
  constructor({ scale = 3, dpr = 1 } = {})
  setScale(n) ; setDpr(d)

  play(action, opts = {})        // opts: { speed = 1, loop?: bool (default per action), onEnd?: fn }
                                 // re-playing the current looping action is a no-op (no restart)
  get action()                   // current action name
  setEmotion(emotion, intensity = 1)   // face + body-language layer, blends over any action
  setFacing(dir)                 // -1 = left, 1 = right
  lookAt(pt)                     // {x,y} CSS px (eyes/head track it) or null = look forward
  setMotion({ vx, vy, grounded }) // px/s. Use for lean, leg cadence sync, airborne poses, squash
  impulse(kind, strength = 1)    // 'land' | 'jump' | 'hit' | 'squish' | 'shake' | 'bounce' | 'boop'
  setProp(prop)                  // held item: null | 'book' | 'book_upside' | 'pillow' | 'trashbag' | 'crayon'
                                 //   | 'food:<foodId>' | 'coin' | 'blanket'
  setOutfit({ hat, face, back }) // accessory ids from catalog (or null); drawn layered on the rig
  emote(kind, opts = {})         // one-shot particle FX attached to the pet:
                                 // 'heart' 'hearts' 'zzz' 'sweat' 'anger' 'tears' 'sparkle' 'question'
                                 // 'exclaim' 'note' 'notes' 'dust' 'steam' 'stars' 'confetti' 'crumbs'
                                 // 'bubble'(snot bubble, while asleep) 'wind' 'puff' 'shine'
  update(dt)                     // dt in seconds
  draw(ctx, x, y)                // feet anchor in CSS px; ctx = identity transform, device px
  getBounds()                    // {x,y,w,h} CSS px, body silhouette at last draw (for hit tests)
  getAnchor(name)                // 'head' | 'top' | 'hand' | 'mouth' | 'feet' -> {x,y} CSS px (last draw)
  hitTest(x, y)                  // true if (x,y) CSS px is on the body (pixel-accurate-ish)
  on(event, fn) / off(event, fn) // events below
}
```

### Actions (body layer)
Loops: `idle` `idle_bored` `walk` `run` `sneak` `strut` `sulk_walk` `fly` `fall` `sit` `sit_read` `sleep`
`doze` (asleep sitting) `eat` `cry` `sulk` (sitting, back turned) `dance` `petted` (eyes closed, leaning
into the cursor) `dragged` (dangling from the hood, legs kicking) `carry` (walking with a heavy bag)
`beg` (puppy eyes, hands together) `peek` (hiding at screen edge, peeking) `hum` `doodle` (drawing with crayon)
`tantrum` `dizzy` `float` (hovering in Ptero-mode without moving)

One-shots (emit `actionEnd`, call `onEnd`, then hold last frame until something else plays):
`jump` (anticipation crouch, emits `launch` when feet leave the ground) `land` `wave` `yawn` `stretch`
`roar` `bleh` `sneeze` `poked` (flinch + giggle) `hit` (knocked back) `cheer` `throw` (wind-up, emits
`release` at the release frame, follow-through) `wake_up` `lie_down` `sit_down` `stand_up`
`scratch_head` `shrug` `nod` `gulp` `spit` (yuck!) `cartwheel` `trip` `finger_guns` `hug` `pickup`
(bend down, emits `grab`)

If an unknown action is requested, fall back to `idle` (never throw).

**Yeet physics additions** (user can grab and throw him):
`tumble` (loop, airborne spinning ragdoll; `setSpin(radPerSec)` sets rotation speed, 0 = upright; rotation
snapped to 8–16 steps) · `splat` (one-shot, `opts.side` = `left|right|floor|ceiling`, flattened against that
surface ~0.5 s) · `wall_slide` (loop, flattened on a side wall sliding down, dazed) · `faceplant` (one-shot,
lands on face, wiggles, gets up) · `impulse('impact', 0..3)` and `impulse('bounce', s)` · `dragged` is a
pendulum driven by `setMotion` (swing opposite to velocity, scared when whipped fast) · emote `bonk`
(stars/birds circling the head). Core draws the comic impact words and edge dust itself.

**Bond additions** (love/fear relationship): `cower` (loop, crouched, hands over head, trembling) · `flee`
(loop, panicked run, arms flailing) · `snuggle` (loop, nuzzling the cursor at head height, blushing) ·
emotions `scared`/`love` must read clearly in every action · emotes `blush`, `shiver`.

### Emotions
`neutral` `happy` `excited` `love` `smug` `cheeky` `sad` `crying` `angry` `sulky` `sleepy` `asleep`
`focused` `surprised` `scared` `disgusted` `bored` `dizzy` `proud` `hungry`

### Events (`on(name, fn)`)
`footstep` {foot} · `launch` · `land` · `release` · `grab` · `bite` (each chomp while eating) · `flap` ·
`page` (page turn while reading) · `blink` · `actionEnd` {action}
Core maps events to SFX (`step`, `flap`, `eat` …) — the animator must **not** play sounds itself.

### `renderer/anim/items.js`
```js
export function drawItem(ctx, id, x, y, px, opts = {})   // centre (x,y) in DEVICE px; px = device px per art px
export function itemSize(id)                             // {w,h} in art px
```
Ids: every food & accessory id in `shared/catalog.js`, plus `trashbag`, `trashcan`, `book`, `pillow`,
`crayon`, `coin`, `capsule_red|blue|gold`. UI uses this to render food/accessory icons in menus so the
world and the menus look identical. `opts.rotation` (radians) and `opts.alpha` optional.

---------------------------------------------------------------------------------------------------------
## 3. UI — `renderer/ui/ui.js`

```js
export class UI {
  constructor({ root, dispatch, sfx, catalog, drawItem })
      // root: the #ui element (full-window, pointer-events:none; give interactive children
      //       pointer-events:auto). dispatch(cmd, payload) sends a command to core.
  update(state, dt)      // called EVERY frame with the live state snapshot (see §5). Keep DOM writes
                         // minimal (only when something changed). Anchor things to state.pet.anchors.
  onPetClick(info)       // core calls this on a clean left-click on the pet: {x,y,button}
  onPetContext(info)     // right-click on the pet
  say(text, opts = {})   // speech bubble over the pet's head. opts: { mood, duration(ms), priority, id }
                         // queue/replace sensibly, call sfx.babble(text, {mood}). returns bubble id.
  toast(text, opts = {}) // small notification: { icon, kind:'info'|'good'|'warn' }
  confirm(opts)          // -> Promise<boolean>. { title, text, ok, cancel, icon, danger }
  isOverUI(x, y)         // true if an interactive UI element is under CSS point (x,y)
  get busy()             // true while a menu/dialog/panel is open
}
```

### Commands (`dispatch(cmd, payload)`)
| cmd | payload | meaning |
|---|---|---|
| `feed` | `{ food }` | drop that food near him (he walks over and eats) |
| `pet` | – | a scripted head-pat (also happens via cursor stroking) |
| `play` | `{ game? }` | `'chase'` (he chases the cursor), `'dance'`, `'catch'` (default chase) |
| `sleep` / `wake` | – | put to bed / wake up |
| `call` | – | come to the cursor |
| `stay` | `{ on: bool }` | stay put (sits where he is, no wandering) |
| `trick` | `{ name }` | `'roar'` `'cartwheel'` `'finger_guns'` `'bleh'` `'dance'` |
| `pomodoro.start` | `{ focusMin, breakMin, longBreakMin, rounds, label? }` | start focus session |
| `pomodoro.pause` / `.resume` / `.stop` / `.skip` | – | control it |
| `bin.clean` | – | he walks to the Recycle Bin and throws the trash (core asks for confirmation via `ui.confirm`) |
| `gacha.pull` | – | spend coins on a capsule; core answers with `state.gacha.last` + an event |
| `equip` | `{ slot, id|null }` | wear/remove accessory |
| `settings.set` | `{ key, value }` | change a setting (see `state.settings`) |
| `rename` | `{ name }` | rename the pet |
| `hide` / `show` | – | hide/show the pet |
| `quit` | – | quit app |
| `ui.sound` | `{ name }` | (optional) UI asks core to play nothing — UI may call sfx directly instead |

Optional UI methods core calls if present: `openPanel(name)` ('status'|'focus'|'wardrobe'|'gacha'|'settings'|'feed'),
`closeMenu()`, getter `capturesAll` (true only while a modal dialog wants the whole overlay to catch clicks).
Outside clicks land on other apps (click-through), so close menus on `window` 'blur'.

UI also receives **events** from core via `ui.onEvent?.(name, data)` (optional method): `pomodoro.phase`,
`pomodoro.done`, `levelup`, `gacha.result`, `bin.done`, `fed`, `needs.low`, `schedule.block`.

---------------------------------------------------------------------------------------------------------
## 4. SFX — `renderer/audio/sfx.js`  (UI area)

```js
export const sfx = {
  unlock(),                       // resume AudioContext (call on first interaction; harmless if already running)
  play(name, opts = {}),          // opts: { volume (0..1), pitch (semitones), pan (-1..1) }
  babble(text, opts = {}),        // cute chiptune "voice" blips for speech bubbles, mood-coloured
  setVolume(v), setMuted(b), get muted, get volume
}
```
All sounds **synthesized with Web Audio** (square/triangle/pulse/noise, envelopes, arps) — Game Boy / gacha
vibe, cute, short, never harsh. No audio files. Unknown names: silently ignore.

Names core will call: `step` `run_step` `jump` `land` `boing` `flap` `whoosh` `eat` `gulp` `yum` `yuck`
`cry` `sniff` `giggle` `laugh` `happy` `pet` `poke` `boop` `hit` `ouch` `snore` `yawn` `wake` `bubble_pop`
`roar` `bleh` `sneeze` `throw` `trash` `sparkle` `doodle` `page` `pop` `coin` `levelup` `notify`
`focus.start` `focus.end` `break.end` `tick` `alarm` `gacha.crank` `gacha.drop` `gacha.open`
`gacha.common` `gacha.rare` `gacha.super` `growl` (tummy) `drag` `drop` `dizzy` `heart`
Yeet physics: `bonk` `splat` `bounce` `skid` `whistle` `yeet` `wobble` · Bond: `gasp` `shiver`
UI names (UI's own use): `ui.open` `ui.close` `ui.hover` `ui.click` `ui.back` `ui.toggle` `ui.error`
`ui.confirm` `ui.select`

---------------------------------------------------------------------------------------------------------
## 5. State snapshot (core → UI, every frame, read-only)

```js
{
  name: 'Cookie',
  now: 1733390000000,                      // ms
  pet: {
    x, y, facing, visible: true,
    activity: 'reading',                   // short id of what he's doing (see below)
    activityLabel: 'Reading a book',       // human text for the status display
    emotion: 'happy', mood: 72,            // mood 0..100
    asleep: false, staying: false,
    bounds: {x,y,w,h},                     // CSS px
    anchors: { head:{x,y}, top:{x,y} }     // top = just above his head (bubble anchor)
  },
  needs: { hunger: 80, energy: 65, fun: 40, affection: 90 },   // 0..100, 100 = fully satisfied
  bond: { love: 55, fear: 10, stance: 'friendly', label: 'Likes you' }, // long-term love, short-term fear
                                           // stance: adoring | friendly | shy | wary | scared
  schedule: {
    current: { id:'play', label:'Play time', icon:'play', from:'15:30', to:'18:30' },
    next:    { id:'dinner', label:'Dinner', icon:'food', at:'19:00' },
    blocks:  [ { id, label, icon, from:'07:30', to:'08:00' }, ... ]
  },
  pomodoro: {
    phase: 'idle'|'focus'|'break'|'longBreak', paused: false,
    remainingMs, totalMs, round: 1, rounds: 4, label: 'Essay',
    completedToday: 3, focusMinToday: 75,
    defaults: { focusMin:25, breakMin:5, longBreakMin:15, rounds:4 }
  },
  bin: { count: 12, bytes: 3456789, available: true, busy: false },
  progress: { level: 3, xp: 40, xpNext: 120, coins: 7, streakDays: 2, daysTogether: 5,
              pomodorosTotal: 18, fedTotal: 30 },
  wardrobe: { owned: ['party_hat', ...], equipped: { hat: null, face: null, back: null } },
  gacha: { cost: 3, last: null | { id, rarity, duplicate, refund } },
  settings: { volume: 0.6, muted: false, size: 'M', quietFocus: true, perchOnWindows: true,
              wanderRange: 'screen', startWithWindows: false, hideInFullscreen: true,
              speechFrequency: 'normal', reduceMotion: false },
  ui: { menuAllowed: true }                // false while he's being dragged etc.
}
```
Activity ids: `idle` `wandering` `chasing` `sleeping` `napping` `eating` `crying` `sulking` `dancing`
`reading` `focus` `break` `cleaning` `flying` `perching` `doodling` `peeking` `dragged` `begging`
`playing` `greeting` `staying`.

---------------------------------------------------------------------------------------------------------
## 6. Catalog — `renderer/shared/catalog.js` (core, read-only)
`FOODS` (id, name, hunger, fun, energy, affection, taste: love|like|ok|hate) and `ACCESSORIES`
(id, name, slot: hat|face|back, rarity: common|rare|super). See the file.

## 7. Dev / testing
* `dev/shim.js` defines a fake `window.host` when not in Electron — every page works in a normal browser.
* Static server configs in `.claude/launch.json` (all serve the `cookie-companion` folder):
  `cookie-ui-lab` → http://127.0.0.1:8781/dev/ui-lab.html · `cookie-anim-lab` → http://127.0.0.1:8782/dev/anim-lab.html
  · `cookie-app` → http://127.0.0.1:8783/renderer/index.html (whole app in a browser, core-owned).
* The real app: `npm start` in `cookie-companion` (Electron). Only core launches Electron during development.
