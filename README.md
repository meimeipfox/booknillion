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
Answers are checked only against lists built ahead of time (no live lookups in the browser).

- `tools/answers/spec.mjs` defines every prompt and exactly which Wikidata facts make an answer valid
  (e.g. "author is Roald Dahl", "character appears in the Harry Potter series", "won the Newbery Medal").
  `level: 1` prompts are used for the daily 7; the Sequel Pack draws 7 more a day from all the others (`level: 2` prompts appear only there).
- `node tools/answers/build.mjs [prompt-id ...]` builds the lists:
  - facts from Wikidata (large queries via the QLever mirror), and every answer needs an English Wikipedia article
    (characters excepted);
  - author prompts also take that author's books from Open Library (only with real reader counts, no box sets or translations);
  - popularity = Wikipedia page views + Open Library reading-log counts, turned into an expected share of players per answer;
  - aliases from Wikidata plus surnames / first names where unique within the list.
- Output: `data/answers/<id>.js` (one per prompt, loaded on demand), `js/prompts.js` (the pool) and
  `tools/answers/report.md` (top and rarest answers per prompt, for a quick human check).
- Requests are cached in `tools/answers/.cache/`, so re-runs are fast. Delete it to refresh the data.
- Goodreads isn't used: it has no public API and its terms forbid scraping.

## Art & physics
- `js/pixel.js` is a small pixel-art engine. It draws shaded shapes with hue-shifted ramps and outlines each part in a darker shade of its own colour.
- Alice is the artist's own sprite sheet (`assets/alice-*.png`): she stands on the meadow, walks to the hole, twirls as she falls and sits when she lands. Her feelings appear in small pixel bubbles above her head.
- `js/sprites.js` draws the White Rabbit, the rarity creatures and the emote bubbles. `js/world.js` draws the meadow and the trees framing it, the earth, the layers of dirt between worlds, and the tea party and hedge-maze scenes.
- Falling uses real gravity, then she settles on a spring. While dropping she spins, and rare answers make her tumble. Landings add squash and stretch, screen shake and particle bursts.

## Debug
- The Sequel Pack is free while it's being tested (`SEQUEL_FREE` in `js/game.js`). It's a one-time purchase that unlocks a sequel every day for good; `?sequel=1` unlocks it for testing (localhost only). `?shot=sequel&sequel=1&it=2.5` holds the looking-glass intro at a moment.
`index.html?shot=play|result|end|surprise|fall&miles=2400` jumps straight to a state. Add `&sim=6` to run fixed physics steps per frame, for headless screenshots. With `shot=surprise`, add `&st=4` to hold the Cheshire Cat at one moment (in seconds of its act).

## The surprise
A "one in a bookillion" answer, or a fall past 4,000 miles, summons the Cheshire Cat. Its grin appears first, then its eyes, then the rest of it sparkles in. It blinks and chuckles, fades back to the grin, and bursts into playing cards. Then the game goes straight to the result. Tapping skips it.
