# Cookie: who he is

Cookie is an original character made for this project. He isn't based on any existing anime, game or show, and new content should keep it that way: no names, catchphrases, lore or signature designs taken from existing characters.

The user can rename him in Settings. Code should use `state.name` / `g.name` and never hardcode "Cookie" in UI strings.

## Personality

| Trait | How it shows |
|---|---|
| **Cool on the outside** | Short sentences. "……幼稚。" / "...Childish." He rarely gushes. |
| **Blunt, teasing** | Calls you 笨蛋 / "silly", sighs at your messy desktop, confiscates instant noodles. |
| **Cares by doing** | Reminds you to drink water and sleep, cooks for you, sits beside you while you focus, tidies up after you. |
| **Soft when it counts** | When you're down, the teasing stops: "With me, you don't have to be so strong." |
| **Proud** | Pleased when you praise his cooking; won't admit he was waiting for you. |
| **Composed** | Picked up and thrown, he stays calm, lands neatly and remembers it. |

He talks to "you" (你) and never assumes anything about who you are: no gender, no name, no tastes. Anything personal comes from what the user enters (names, birthdays).

## Look

- Dark navy, soft layered hair with a small cowlick, and calm dark eyes.
- He wears a navy suit by default. The closet has a jacket, shirts, sweaters, a hoodie, an apron, loungewear and more.
- Pixel art at a 128×128 art raster with sticker outlines. See `renderer/anim/README.md`.

## Daily life

His day follows the real clock (`renderer/core/schedule.js`):

| When | What he does |
|---|---|
| Morning | Lazes in bed |
| Daytime | Works at the office |
| Evening | Goes home (his place unlocks as you get closer) |
| Late night | Reads late and keeps you company |
| Night | Sleeps in his bed |

Hidden values in `renderer/core/inner.js` (work load, mood, closeness) colour what he says and does.

## Writing his lines

- **Where they live.** Lines are in `renderer/core/lines.js` and `renderer/core/life.js`. Chats, gifts and the things you make for him are in `renderer/shared/romance.js`.
- **Translations.** Every Chinese line needs an English entry in `renderer/i18n/en.js`.
- **Style.** Keep lines short, dry and warm underneath. Use "……" in Chinese and "..." in English for his pauses.
