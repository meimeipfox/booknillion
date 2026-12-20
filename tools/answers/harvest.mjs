// Harvesting: more answers for a prompt from Wikipedia categories, Wikipedia "List of …" pages and Fandom fan wikis,
// on top of the answers build.mjs already has (Wikidata facts or a hand-picked list). Hand-picked answers always win;
// harvested ones fill the long tail. Rarity still comes from English Wikipedia page views, so an answer known only
// to a fan wiki ranks among the rarest.
//
// HARVEST[promptId] = [source, …], each one of
//   { cat: 'Fictional cats', depth: 1, skip: 'regex for subcategories to leave out' }        Wikipedia category
//   { cat: 'Characters', host: 'roalddahl.fandom.com' }                                       a fan wiki's category
//   { links: 'List of Dr. Seuss characters', sections: 'regex for headings' }                 the pages a list page links to
//   any source can add  host  (default en.wikipedia.org)  and  keep: 'regex' / drop: 'regex'  on the page titles
import { wikiCategory, wikiLinks, wikiRedirects } from './lib.mjs';

const WP = 'en.wikipedia.org';
export const HARVEST = {
  /* ---- today's prompts (day 2) ---- */
  'christmas-characters': [
    { cat: 'Christmas characters', depth: 2, skip: 'redirects|navigational|templates|userboxes|songs|films|episodes' },
    { cat: 'Characters from literature', host: 'christmas-specials.fandom.com' },
  ],
  'cats': [{ cat: 'Fictional cats', depth: 2, skip: 'lists|redirects|musical|real|individual cats|schr' }],
  'disney-villains': [{ cat: 'Disney animated villains', depth: 1 }, { cat: 'Villains', host: 'disney.fandom.com' }],
  'greek-gods': [{ cat: 'Greek gods', depth: 1, skip: 'sculptures|symbols|cult|temples|epithets|consorts|children|depictions|in popular culture|statues' },
    { cat: 'Gods', host: 'greekmythology.fandom.com', depth: 1 }],
  'dragons': [{ cat: 'Fictional dragons', depth: 2, skip: 'redirects|lists' }, { cat: 'European dragons', depth: 1 }, { cat: 'Chinese dragons', depth: 1 }],
  'chars-harry-potter': [{ cat: 'Harry Potter characters', depth: 2, skip: 'redirects|actors|lists' },
    { cat: 'Males', host: 'harrypotter.fandom.com' }, { cat: 'Females', host: 'harrypotter.fandom.com' }],

  /* ---- the smallest lists ---- */
  'chars-seuss': [{ cat: 'Dr. Seuss characters', depth: 1 }, { cat: 'Characters', host: 'seuss.fandom.com' }],
  'chars-dahl': [{ cat: 'Roald Dahl characters', depth: 1 }, { cat: 'Characters', host: 'roalddahl.fandom.com' }],
  'chars-pooh': [{ cat: 'Winnie-the-Pooh characters', depth: 1 }, { links: 'List of Winnie-the-Pooh characters' }],
  'peanuts-characters': [{ cat: 'Peanuts characters', depth: 1 }, { cat: 'Girls', host: 'peanuts.fandom.com' }, { cat: 'Boys', host: 'peanuts.fandom.com' },
    { cat: 'Unseen characters', host: 'peanuts.fandom.com' }],
  'hogwarts-staff': [{ cat: 'Professors', host: 'harrypotter.fandom.com' }, { cat: 'Hogwarts Headmasters and Headmistresses', host: 'harrypotter.fandom.com' },
    { cat: 'Hogwarts employees', host: 'harrypotter.fandom.com', depth: 1, skip: 'unidentified|images' }],
  'hp-objects': [{ cat: 'Magical objects', host: 'harrypotter.fandom.com' }],
  'hp-places': [{ cat: 'Hogwarts locations', host: 'harrypotter.fandom.com' }, { cat: 'Wizarding locations', host: 'harrypotter.fandom.com' }],
};

// pages that are never an answer: index and meta pages, "unidentified" people, galleries, disambiguations
const JUNK = /^(\d|list of|lists of|category:|template:|gallery|timeline|index of|outline of|portal:)|\b(spectators|attendees|members|students|staff|employees|victims|guests|inhabitants|residents|crew|family|parents|siblings|twins)$|\(individual\)|^[A-Z]\.( ?[A-Z]\.)*$|\b(unidentified|unnamed|unknown|disambiguation|gallery|trivia|appearances|filmography|soundtrack|transcript|episode|season \d|in popular culture|\(film\)|\(video game\)|\(tv series\)|\(album\)|\(song\))\b|\/|'s (father|mother|wife|husband|son|daughter|parents|family|owl|wand|patronus)\b/i;
const tidy = (t) => t.replace(/\s*\([^)]*\)\s*$/, '').trim();

// harvested answers for one prompt: [{ name, article (an English Wikipedia title, for page views) | null, aliases }]
export async function harvest(p) {
  const srcs = HARVEST[p.id]; if (!srcs) return [];
  const got = new Map();   // host|title -> host
  for (const s of srcs) {
    const host = s.host || WP;
    let titles = s.links ? await wikiLinks(host, s.links, s.sections || null) : await wikiCategory(host, s.cat, s.depth || 0, s.skip || null);
    if (s.keep) titles = titles.filter((t) => new RegExp(s.keep, 'i').test(t));
    if (s.drop) titles = titles.filter((t) => !new RegExp(s.drop, 'i').test(t));
    for (const t of titles) if (!JUNK.test(t) && tidy(t).length >= 3 && t !== s.cat) got.set(host + '|' + t, host);
  }
  const byHost = new Map();
  for (const [k, host] of got) (byHost.get(host) || byHost.set(host, []).get(host)).push(k.slice(host.length + 1));
  const out = [];
  for (const [host, titles] of byHost) {
    const rd = await wikiRedirects(host, titles);
    for (const t of titles) {
      const aliases = (rd.get(t) || []).map(tidy).filter((a) => a.length >= 3 && a.length <= 60 && !JUNK.test(a) && !/[:#]/.test(a));
      // a fan-wiki page counts the views of the same title on Wikipedia when the name is specific (two words or more)
      const article = host === WP ? t : (tidy(t).includes(' ') ? tidy(t) : null);
      out.push({ name: tidy(t), article, aliases, host });
    }
  }
  return out;
}
