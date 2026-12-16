# renderer/anim: Cookie's procedural pixel-art animator

These are plain ES modules with no dependencies. The public API is CONTRACTS.md §2 (`animator.js`, `items.js`).

| file | what |
|---|---|
| `pixel.js` | The raster engine: palette chars → sprites, a cached nearest-neighbour transform (`xform`), procedural `capsule` limbs, and a `Raster` with sticker-style 1 px outlines. |
| `sprites.js` | Hand-authored part sprites: head (front and back), spikes, torso, shorts, shoes, hands, tail, and the eye, mouth and brow sets, blush, band-aid, cheek puffs, tears, sweat. Also the `FACE` layout. |
| `fx.js` | The particle system and the emote presets (`FX#emote`). |
| `items.js` | Pixel art for every food, accessory and prop: `drawItem`/`itemSize`, plus `HELD` and `WORN` variants for the rig. |
| `animator.js` | The rig, the poses for every action, the emotion layer, springs, events and queries. |

## How a frame is made
1. `update(dt)`:
   1. The action's `pose(P, t)` writes a Pose: root offset/rotation/squash, torso, head, face shift, arms (angle, length, hand, z), legs (ankle offsets), tail, face overrides and prop mode.
   2. On top of that come the airborne overlay (from `setMotion`), the emotion body-language vector (lerped), the emotion face (unless the action overrides it), blink and double-blink, look-at and saccades, the squash spring, and shake.
   3. A new action crossfades its numbers over 40–120 ms.
2. `draw()` composes the Pose into a 128×128 art-px buffer. One art px is one buffer px, and the feet are at (64,96).
   - Parts are drawn back to front. Each is drawn as a sticker: first a 1 px plum outline ring on empty pixels, or an inner line in the part's darker colour where it overlaps another part; then the fill.
   - Rotations and squashes resample the sprite before the ring is computed, so the outline is always exactly 1 px.
   - The buffer is blitted once with `putImageData` and a single integer-scaled `drawImage`, mirrored for `facing = -1`.
   - Art px = `round(scale*dpr)` device px.
   - Particles are separate cached sprite canvases on the same grid.
   - Typical cost is about 0.3 ms per draw.
3. `getBounds` and `hitTest` use a per-pixel hit mask of the composed buffer, with ±1 art px tolerance. The anchors are recorded during compose.

Rig coordinates are art px, with the origin at the feet, y pointing down, facing right.
- The hips are at y -7 and the torso pivot at (0, -9). The neck is 8 above the torso pivot. The head is 26×20 with its pivot at the neck.
- Arm angle: `0` points down and `+π/2` points forward.
- The band-aid always stays on his left cheek (the viewer's right), even when he is mirrored.

## Extra methods (beyond the contract)
- `setSpin(radPerSec)`: the spin used by `tumble` (yeet addition).
- `setOptions({ shadow, fx, reduceMotion, debug })`.
- `getGrabOffset()`: the CSS offset from the feet to the hood grab point.
- `frameMs`: the cost of the last draw. `ended`: whether the one-shot is holding its last frame.
- `Animator.ACTIONS`, `Animator.EMOTIONS`, `Animator.ONE_SHOTS`.
- `play(name, { dangle:true })` for `sit` (legs over a ledge), and `play('splat', { side })`.
- Extra anchors: `grab`, `tail`, `back`, `handB`, `prop`, `eyeL`, `eyeR`.
- Extra emotes: `bonk`, `blush`, `shiver`, `pop`, `spit`, `yell`.
- `drawItem(..., { bites: 0..4, flip })`: bitten food and a mirrored icon.

## Tuning knobs (in `animator.js`)
- `ONE_SHOT`: durations. `CYCLE`: loop lengths, used for `loop:false`.
- `STRIDE` and `CADENCE`: walk sync. The cadence is `|vx| / (stride × css-per-art-px)`, clamped to 0.5–2.4× the default.
- `EMO`: the face per emotion, the `hi` face for intensity ≥ 0.6, the body vector, and periodic FX.
- Springs in `update`:
  - squash: k=170, damping 11
  - spike jiggle: k=120, damping 7
  - drag pendulum: g=30, damping 2.2, accel gain 0.011, air drag 0.004
- `FACE` in `sprites.js` holds the feature positions. The sprite strings are meant to be edited by hand. Unknown chars only produce a console warning.

## Lab
`dev/anim-lab.html` (launch config `cookie-anim-lab`) has:
- buttons for every action, emotion, prop, emote, impulse and outfit, plus the splat sides and a spin slider
- scale 2/3/4, facing, slow-mo, look-at-cursor, debug bounds/anchors, and four backgrounds
- the walk, run, fly and perch demos with physics
- drag-and-yeet with the mouse (tumble → splat, wall_slide or faceplant)
- an event log and frame-time readout
- a gallery of all actions and an items gallery
