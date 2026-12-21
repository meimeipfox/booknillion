// Harvesting: more answers for a prompt from Wikipedia categories, Wikipedia "List of …" pages and Fandom fan wikis,
// on top of the answers build.mjs already has (Wikidata facts or a hand-picked list). Hand-picked answers always win;
// harvested ones fill the long tail. Rarity still comes from English Wikipedia page views, so an answer known only
// to a fan wiki ranks among the rarest.
//
// HARVEST[promptId] = [source, …], each one of
//   { cat: 'Fictional cats', depth: 1, skip: 'regex for subcategories to leave out' }        Wikipedia category
//   { cat: 'Characters', host: 'roalddahl.fandom.com' }                                       a fan wiki's category
//   { links: 'List of Dr. Seuss characters', sections: 'regex for headings' }                 the pages a list page links to
//   any source can add  host  (default en.wikipedia.org),  keep: 'regex' / drop: 'regex'  on the page titles,
//   and  minus: ['Category', …]  to leave out pages that are also in those categories (on the same wiki)
import { wikiCategory, wikiLinks, wikiRedirects, wikiLengths } from './lib.mjs';

const WP = 'en.wikipedia.org';
export const HARVEST = {
  /* ---- today's prompts (day 2) ---- */
  'christmas-characters': [{ cat: 'Christmas characters', depth: 1, drop: 'church|parish|cathedral|basilica|chapel|school|college', skip: 'redirects|navigational|templates|userboxes|songs|films|episodes|music' }],
  'cats': [{ cat: 'Fictional cats', depth: 1, drop: 'Chainsmoker', skip: 'lists|redirects|musical|real|individual cats|schr|films|television|video games' }],
  'disney-villains': [{ cat: 'Disney animated villains', depth: 1 },
    // the Disney wiki's villains (Pixar included), minus Marvel, Star Wars, Fox and the other brands Disney bought
    { cat: 'Villains', host: 'disney.fandom.com', minus: ['Non-Disney characters', 'Marvel characters', 'Star Wars characters', '20th Century Studios characters',
      'Avatar characters', 'Blue Sky Studios characters', 'The Chronicles of Narnia characters', 'Diary of a Wimpy Kid characters', 'Doug characters',
      'Indiana Jones characters', 'The Muppets characters', 'Willow characters', 'Kingdom Hearts characters'] }],
  'greek-gods': [{ cat: 'Greek gods', drop: '^Homer$' }, { cat: 'Greek sea gods' }, { cat: 'Greek death gods' }, { cat: 'Gods', host: 'greekmythology.fandom.com' }],
  'dragons': [{ cat: 'Fictional dragons', drop: 'Godzilla|Ghidorah|Mothra|Rodan' }, { cat: 'European dragons' }, { cat: 'Chinese dragons' }],
  'chars-harry-potter': [{ cat: 'Harry Potter characters', depth: 1, skip: 'redirects|actors|lists' },
    { cat: 'Males', host: 'harrypotter.fandom.com' }, { cat: 'Females', host: 'harrypotter.fandom.com' }],

  /* ---- the smallest lists ---- */
  'chars-seuss': [{ cat: 'Dr. Seuss characters' }, { cat: 'Characters', host: 'seuss.fandom.com' }],
  'chars-dahl': [{ cat: 'Roald Dahl characters' }, { cat: 'Characters', host: 'roalddahl.fandom.com' }],
  'chars-pooh': [{ cat: 'Winnie-the-Pooh characters' }],
  'peanuts-characters': [{ cat: 'Peanuts characters' }, { cat: 'Girls', host: 'peanuts.fandom.com' }, { cat: 'Boys', host: 'peanuts.fandom.com' },
    { cat: 'Unseen characters', host: 'peanuts.fandom.com' }],
  'hogwarts-staff': [{ cat: 'Professors', host: 'harrypotter.fandom.com' }, { cat: 'Hogwarts Headmasters and Headmistresses', host: 'harrypotter.fandom.com' },
    { cat: 'Hogwarts employees', host: 'harrypotter.fandom.com', depth: 1, skip: 'unidentified|images' }],
  'hp-objects': [{ cat: 'Magical objects', host: 'harrypotter.fandom.com' }],
  'hp-places': [{ cat: 'Hogwarts locations', host: 'harrypotter.fandom.com' }, { cat: 'Wizarding locations', host: 'harrypotter.fandom.com' }],
};

// pages that are never an answer: index and meta pages, "unidentified" people, galleries, disambiguations
export const JUNK = /^(\d|list of|lists of|category:|template:|gallery|timeline|index of|outline of|portal:)|\b(spectators|attendees|members|students|staff|employees|victims|guests|inhabitants|residents|crew|family|parents|siblings|twins)$|\(individual\)|^[A-Z]\.( ?[A-Z]\.)*$|\b(unidentified|unnamed|unknown|disambiguation|gallery|trivia|appearances|filmography|soundtrack|transcript|episode|season \d|in popular culture|\(film\)|\(video game\)|\(tv series\)|\(album\)|\(song\))\b|\/|['\u2019]s (great-)*(father|mother|fianc[eé]e?|wife|husband|son|daughter|parents|family|owl|wand|patronus|grandmother|grandfather|grandparents|grandson|granddaughter|aunt|uncle|cousin|niece|nephew|boyfriend|girlfriend|friends?|servant|pet|children|brother|sister|ancestors?|descendants?|relatives?|neighbou?rs?)\b/i;
const tidy = (t) => t.replace(/\s*\([^)]*\)\s*$/, '').trim();

// harvested answers for one prompt: [{ name, article (an English Wikipedia title, for page views) | null, check, aliases, host }]
// A fan-wiki page has no Wikipedia views of its own (article: null): build.mjs ranks it by its page length (len),
// calibrated against the answers whose views it knows. `check` is the
// same name on Wikipedia: build.mjs drops the answer when that is a big page, because then it's a real-world thing
// the fan wiki also covers (the Queen on the Harry Potter wiki, Mr. Bean on the Roald Dahl wiki).
export async function harvest(p) {
  const srcs = HARVEST[p.id]; if (!srcs) return [];
  const got = new Map();   // host|title -> host
  for (const s of srcs) {
    const host = s.host || WP;
    let titles = s.links ? await wikiLinks(host, s.links, s.sections || null) : await wikiCategory(host, s.cat, s.depth || 0, s.skip || null);
    if (s.keep) titles = titles.filter((t) => new RegExp(s.keep, 'i').test(t));
    if (s.drop) titles = titles.filter((t) => !new RegExp(s.drop, 'i').test(t));
    for (const m of s.minus || []) { const out = new Set(await wikiCategory(host, m, 1)); titles = titles.filter((t) => !out.has(t)); }
    for (const t of titles) if (!JUNK.test(t) && tidy(t).length >= 3 && t !== s.cat) got.set(host + '|' + t, host);
  }
  const byHost = new Map();
  for (const [k, host] of got) (byHost.get(host) || byHost.set(host, []).get(host)).push(k.slice(host.length + 1));
  const out = [];
  for (const [host, titles] of byHost) {
    const rd = await wikiRedirects(host, titles), len = host === WP ? new Map() : await wikiLengths(host, titles);
    for (const t of titles) {
      const aliases = (rd.get(t) || []).map(tidy).filter((a) => a.length >= 3 && a.length <= 60 && !JUNK.test(a) && !/[:#]/.test(a));
      out.push({ name: tidy(t), article: host === WP ? t : null, check: host === WP ? null : tidy(t), len: len.get(t) || 0, aliases, host });
    }
  }
  return out;
}
