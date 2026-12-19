# Bookillion — The Daily Fall

A daily book game. Follow the White Rabbit down the hole: 7 prompts about books
(and the films made from them), 25 seconds each. Obvious answers barely move
Alice. Rare ones send her tumbling deeper.

Open `index.html` in a browser. There is no build step.

## Depths (each renders at its own pixel size)
| miles | zone |
|---|---|
| 0 | The Rabbit Hole |
| 300 | The Hall of Doors |
| 800 | The Pool of Tears |
| 1400 | The Caterpillar's Wood |
| 2000 | The Mad Tea Party |
| 2700 | The Queen's Garden (hedge maze) |
| 3400 | The Court of Hearts |
| 4000 | ??? |

## Rarity tiers
Dormouse → Playing Card → March Hare → Caterpillar → Mad Hatter → Cheshire Cat → Jabberwock → **One in a Bookillion**

## How answers are scored
- `js/prompts.js` holds curated answer lists with a share of readers per answer.
  These shares are hand-estimated for now and should be replaced with real
  player data once there is a backend.
- Answers that aren't on the list are looked up live. Book prompts use the Open
  Library search, where popularity is the reading-log count. Character, author
  and adaptation prompts use Wikipedia, where popularity is last month's page
  views. Real but obscure answers score deep. Made-up ones are rejected.

## Art & physics
- `js/pixel.js` is a small pixel-art engine. It draws shaded shapes with hue-shifted ramps and outlines each part in a darker shade of its own colour.
- Alice is the artist's own sprite sheet (`assets/alice-*.png`): she stands on the meadow, walks to the hole, twirls as she falls and sits when she lands. Her feelings appear in small pixel bubbles above her head.
- `js/sprites.js` draws the White Rabbit, the rarity creatures and the emote bubbles. `js/world.js` draws the meadow and the trees framing it, the earth, the layers of dirt between worlds, and the tea party and hedge-maze scenes.
- Falling uses real gravity, then she settles on a spring. While dropping she spins, and rare answers make her tumble. Landings add squash and stretch, screen shake and particle bursts.

## Debug
`index.html?shot=play|result|end|surprise|fall&miles=2400` jumps straight to a state. Add `&sim=6` to run fixed physics steps per frame, for headless screenshots. With `shot=surprise`, add `&st=4` to hold the Cheshire Cat at one moment (in seconds of its act).

## The surprise
A "one in a bookillion" answer, or a fall past 4,000 miles, summons the Cheshire Cat. Its grin appears first, then its eyes, then the rest of it sparkles in. It blinks and chuckles, fades back to the grin, and bursts into playing cards. Then the game goes straight to the result. Tapping skips it.
