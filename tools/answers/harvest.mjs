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
// subcategories that are never answers themselves: pictures, cast lists, the people who made it, adaptations' crews
const SKIP = 'images|galleries|gallery|actors|actresses|cast|crew|quotes|templates|stubs|redirects|lists|navigational|writers|creators|episodes|video games|merchandise|toys|real-world|real world|production|staff|categories|disambiguation|user';
// brands Disney bought: their characters live on the Disney wiki but aren't what players mean by Disney (Pixar stays)
const NOT_DISNEY = ['Non-Disney characters', 'Marvel characters', 'Star Wars characters', '20th Century Studios characters', 'Avatar characters',
  'Blue Sky Studios characters', 'The Chronicles of Narnia characters', 'Diary of a Wimpy Kid characters', 'Doug characters', 'Indiana Jones characters',
  'The Muppets characters', 'Willow characters', 'Kingdom Hearts characters'];
export const HARVEST = {
  /* ---- today's prompts (day 2) ---- */
  'christmas-characters': [{ cat: 'Christmas characters', depth: 1, drop: 'church|parish|cathedral|basilica|chapel|school|college', skip: 'redirects|navigational|templates|userboxes|songs|films|episodes|music' }],
  'cats': [{ cat: 'Fictional cats', depth: 1, drop: 'Chainsmoker', skip: 'lists|redirects|musical|real|individual cats|schr|films|television|video games' }],
  'disney-villains': [{ cat: 'Disney animated villains', depth: 1 },
    // the Disney wiki's villains (Pixar included), minus Marvel, Star Wars, Fox and the other brands Disney bought
    { cat: 'Villains', host: 'disney.fandom.com', minus: NOT_DISNEY }],
  'greek-gods': [{ cat: 'Greek gods', drop: '^Homer$' }, { cat: 'Greek sea gods' }, { cat: 'Greek death gods' }, { cat: 'Gods', host: 'greekmythology.fandom.com' }],
  'dragons': [{ cat: 'Fictional dragons', drop: 'Godzilla|Ghidorah|Mothra|Rodan' }, { cat: 'European dragons' }, { cat: 'Chinese dragons' }],
  'chars-harry-potter': [{ cat: 'Harry Potter characters', depth: 1, skip: 'redirects|actors|lists' },
    { cat: 'Males', host: 'harrypotter.fandom.com' }, { cat: 'Females', host: 'harrypotter.fandom.com' }],

  /* ---- the smallest lists ---- */
  'chars-seuss': [{ cat: 'Dr. Seuss characters' }, { cat: 'Characters', host: 'seuss.fandom.com' }],
  'chars-dahl': [{ cat: 'Roald Dahl characters' }, { cat: 'Characters', host: 'roalddahl.fandom.com' }],
  'chars-pooh': [{ cat: 'Winnie-the-Pooh characters' }, { cat: 'Winnie-the-Pooh character redirects' }, { cat: 'Winnie the Pooh characters', host: 'disney.fandom.com', skip: SKIP }],
  'peanuts-characters': [{ cat: 'Peanuts characters' }, { cat: 'Girls', host: 'peanuts.fandom.com' }, { cat: 'Boys', host: 'peanuts.fandom.com' },
    { cat: 'Unseen characters', host: 'peanuts.fandom.com' }],
  'hogwarts-staff': [{ cat: 'Professors', host: 'harrypotter.fandom.com' }, { cat: 'Hogwarts Headmasters and Headmistresses', host: 'harrypotter.fandom.com' },
    { cat: 'Hogwarts employees', host: 'harrypotter.fandom.com', depth: 1, skip: 'unidentified|images' }],
  // one level down (broomsticks, Snitches, Portkeys…), but not the Chocolate Frog Cards (people), potions or memos
  'hp-objects': [{ cat: 'Magical objects', host: 'harrypotter.fandom.com', depth: 1, skip: SKIP + '|chocolate frog|potions|memos', drop: '^Gringotts' }],
  'hp-places': [{ cat: 'Hogwarts locations', host: 'harrypotter.fandom.com' }, { cat: 'Wizarding locations', host: 'harrypotter.fandom.com' }],
  'hp-creatures': [{ cat: 'Beasts', host: 'harrypotter.fandom.com', depth: 1, skip: SKIP + '|individual' }, { cat: 'Beings', host: 'harrypotter.fandom.com', depth: 1, skip: SKIP + '|individual' }],

  /* ---- daily: characters from a story (Wikipedia, then the story's fan wiki) ---- */
  'chars-tolkien': [{ cat: 'Middle-earth characters', depth: 2, skip: SKIP }, { cat: 'Characters', host: 'lotr.fandom.com', depth: 1, skip: SKIP }],
  'chars-narnia': [{ cat: 'The Chronicles of Narnia characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'narnia.fandom.com', depth: 1, skip: SKIP }],
  'chars-peter-pan': [{ cat: 'Peter Pan characters' }, { cat: 'Peter Pan characters', host: 'disney.fandom.com' }, { cat: 'Characters', host: 'peterpan.fandom.com', depth: 1, skip: SKIP + '|once upon a time|ouat' }],
  'chars-oz': [{ cat: 'Oz (franchise) characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'oz.fandom.com', depth: 1, skip: SKIP }],
  'chars-sherlock': [{ cat: 'Sherlock Holmes characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'bakerstreet.fandom.com', depth: 1, skip: SKIP }],
  'chars-hunger-games': [{ cat: 'The Hunger Games characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'thehungergames.fandom.com', depth: 1, skip: SKIP }],
  'chars-percy-jackson': ['The Lightning Thief characters', 'The Sea of Monsters characters', "The Titan's Curse characters", 'The Battle of the Labyrinth characters',
    'The Last Olympian characters', 'Percy Jackson TV show characters', 'The Lightning Thief Movie characters'].map((cat) => ({ cat, host: 'riordan.fandom.com' })),
  'twilight-chars': [{ cat: 'Vampires', host: 'twilightsaga.fandom.com', depth: 1, skip: SKIP }, { cat: 'Humans', host: 'twilightsaga.fandom.com', depth: 1, skip: SKIP },
    { cat: 'Shape-shifters', host: 'twilightsaga.fandom.com', depth: 1, skip: SKIP }],
  'got-chars': [{ cat: 'A Song of Ice and Fire characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'iceandfire.fandom.com', depth: 1, skip: SKIP }],
  'shrek-chars': [{ cat: 'Characters', host: 'shrek.fandom.com', depth: 1, skip: SKIP }],
  'king-arthur': [{ cat: 'Arthurian characters', depth: 1, skip: SKIP }, { cat: 'Knights of the Round Table' }],
  'alice-characters': [{ cat: 'Lewis Carroll characters' }, { cat: 'Characters', host: 'aliceinwonderland.fandom.com', depth: 1, skip: SKIP }],
  'tmnt-characters': [{ cat: 'Teenage Mutant Ninja Turtles characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'tmnt.fandom.com', depth: 1, skip: SKIP }],
  'bond-villains': [{ cat: 'James Bond villains' }, { cat: 'Villains', host: 'jamesbond.fandom.com', depth: 1, skip: SKIP }, { cat: 'Henchmen', host: 'jamesbond.fandom.com' }],

  /* ---- daily: kinds of characters ---- */
  'pirates': [{ cat: 'Fictional pirates', depth: 1, skip: SKIP }, { cat: 'Pirates', host: 'pirates.fandom.com' }],
  'wizards-witches': [{ cat: 'Fictional wizards', depth: 1, skip: SKIP }, { cat: 'Fictional witches', depth: 1, skip: SKIP }],
  'vampires': [{ cat: 'Fictional vampires', depth: 1, skip: SKIP }],
  'detectives': ['Fictional private investigators', 'Fictional amateur detectives', 'Fictional police detectives', 'Fictional detectives'].map((cat) => ({ cat })),
  'dogs': [{ cat: 'Fictional dogs', depth: 1, skip: SKIP }],
  'monsters': [{ cat: 'Fictional monsters', depth: 1, skip: SKIP }],
  'kinds-ghosts': [{ cat: 'Fictional ghosts' }],
  'kinds-robots': [{ cat: 'Fictional robots', depth: 1, skip: SKIP }, { cat: 'Fictional androids' }],
  'kinds-bears': [{ cat: 'Fictional bears', depth: 1, skip: SKIP }],
  'kinds-horses': [{ cat: 'Fictional horses', depth: 1, skip: SKIP }, { cat: 'Fictional unicorns' }],
  'kinds-pigs': [{ cat: 'Fictional pigs', depth: 1, skip: SKIP }],
  'kinds-rabbits': [{ cat: 'Fictional rabbits and hares', depth: 1, skip: SKIP }],
  'kinds-mice': [{ cat: 'Fictional mice and rats', depth: 1, skip: SKIP }],
  'kinds-book-villains': [{ cat: 'Male literary villains' }, { cat: 'Female literary villains' }, { cat: 'Literary villains' }],
  'kinds-magic-objects': [{ cat: 'Magic items', depth: 1, skip: SKIP }, { cat: 'Mythological objects', depth: 1, skip: SKIP }, { cat: 'Mythological weapons' }],

  /* ---- daily: comics ---- */
  'marvel-heroes': [{ cat: 'Marvel Comics superheroes', depth: 1, skip: SKIP }],
  'dc-heroes': [{ cat: 'DC Comics superheroes', depth: 1, skip: SKIP }],
  'marvel-villains': [{ cat: 'Marvel Comics supervillains', depth: 1, skip: SKIP }],
  'batman-villains': [{ cat: 'Villains', host: 'batman.fandom.com' }],
  'spiderman-villains': [{ cat: 'Villains', host: 'spiderman.fandom.com' }],
  'superhero-teams': [{ cat: 'Marvel Comics superhero teams' }, { cat: 'DC Comics superhero teams' }],
  'comic-places': [{ cat: 'DC Comics locations', depth: 1, skip: SKIP }, { cat: 'Marvel Comics locations', depth: 1, skip: SKIP },
    { cat: 'Fictional locations in comics', depth: 1, skip: SKIP }, { cat: 'DC Comics planets' }, { cat: 'Marvel Comics dimensions' }].map((s) => ({ ...s,
    drop: 'Cinematic Universe|Animated Movie Universe|\\((comic book|[^)]*graphic novel series|novel|film|TV series)\\)$|^Earth X$|^Marvel (Mangaverse|1602)$|^(Days of Future Past|House of M|Age of Apocalypse|Abadazad|Ninja High School|Apartment 3-G|Bloom County|DC One Million)$' })),
  'manga-series': [{ cat: 'Shōnen manga' }, { cat: 'Shōjo manga' }, { cat: 'Seinen manga' }, { cat: 'Josei manga' }],
  'superhero-movies': [{ cat: 'Films based on Marvel Comics', depth: 1, skip: SKIP + '|soundtrack|cast' }, { cat: 'Films based on DC Comics', depth: 1, skip: SKIP + '|soundtrack|cast' }],

  /* ---- daily: Disney (the Disney wiki, minus the brands Disney bought) ---- */
  'disney-princesses': [{ cat: 'Disney Princess characters' }, { cat: 'Princesses', host: 'disney.fandom.com', minus: NOT_DISNEY }],
  'disney-heroes': [{ cat: 'Princes', host: 'disney.fandom.com', minus: NOT_DISNEY }],
  // the Disney wiki's songs from the animated films ("Married Life" from Up isn't in Wikipedia's Disney songs), not the remakes' new songs
  'disney-songs': [{ cat: 'Disney songs', depth: 1, skip: SKIP + '|albums|soundtracks|singers' },
    ...['Songs in the Disney animated features canon', 'Pixar songs', 'A Goofy Movie songs', 'The Nightmare Before Christmas songs', 'The Tigger Movie songs',
      'Winnie the Pooh (film) songs', "Piglet's Big Movie songs", "Pooh's Grand Adventure: The Search for Christopher Robin songs"]
      .map((cat) => ({ cat, host: 'disney.fandom.com', depth: 1, skip: SKIP, minus: ['Songs introduced in remakes', 'Non-Disney songs'] }))],

  /* ---- daily: tales, rhymes and myths ---- */
  'fairy-tale-titles': [{ cat: 'Fairy tales', depth: 1, skip: SKIP + '|characters|tropes|films|operas|ballets|adaptations|collections|writers|scholars|motifs|types' }],
  'nursery-rhymes': [{ cat: 'English nursery rhymes' }, { cat: 'Nursery rhymes', depth: 2, skip: SKIP + '|collections|writers|characters|television|films|albums|songs|books' }],
  'aesop-fables': [{ cat: "Aesop's Fables" }],
  'norse-mythology': ['Norse gods', 'Æsir', 'Vanir', 'Jötnar', 'Creatures in Norse mythology', 'Norse goddesses'].map((cat) => ({ cat })),
  'egyptian-gods': [{ cat: 'Egyptian gods' }, { cat: 'Egyptian goddesses' }, { cat: 'Egyptian deities' }],
  'greek-heroes': [{ cat: 'Greek mythological heroes' }, { cat: 'Argonauts' }, { cat: 'Achaean Leaders' }],
  'greek-monsters': [{ cat: 'Greek legendary creatures' }, { cat: 'Monsters in Greek mythology', depth: 1, skip: SKIP + '|films|albums|songs|television|works|popular culture|video|novels|comics' }],
  'mythical-creatures': [{ cat: 'Mythological hybrids' }, { cat: 'Legendary creatures', depth: 1, skip: SKIP + '|in popular culture|films|games|lists' }],
  'holiday-folklore-figures': [{ cat: 'Christmas characters', drop: 'church|parish|cathedral|chapel' }, { cat: 'Holiday characters' }, { cat: 'Folklore characters', depth: 1, skip: SKIP }],
  'books-scary': [{ cat: 'Horror short stories' }, { cat: 'Ghost stories', depth: 1, skip: SKIP }, { cat: 'Horror novels', depth: 1, skip: SKIP + '|by country|by writer|novelists' }],
  'books-kids-series': [{ cat: "Children's book series" }, { cat: 'Young adult novel series' }],

  /* ---- Sequel Pack ---- */
  'chars-austen': [{ cat: 'Jane Austen characters', depth: 1, skip: SKIP }],
  'chars-dickens': [{ cat: 'Charles Dickens characters', depth: 2, skip: SKIP }, { cat: 'Characters', host: 'dickens.fandom.com', depth: 1, skip: SKIP }],
  'chars-shakespeare': [{ cat: 'Shakespearean characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'shakespeare.fandom.com', depth: 1, skip: SKIP }],
  'chars-discworld': [{ cat: 'Discworld characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'discworld.fandom.com', depth: 1, skip: SKIP }],
  'chars-christie': [{ cat: 'Agatha Christie characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'agathachristie.fandom.com', depth: 1, skip: SKIP }],
  'picture-books': [{ cat: 'Picture books', depth: 1, skip: SKIP + '|illustrators|authors|awards|publishers' }, { cat: 'American picture books' }, { cat: 'British picture books' }],
  'got-places': [{ cat: 'Locations', host: 'iceandfire.fandom.com' }, { cat: 'Castles', host: 'iceandfire.fandom.com' }, { cat: 'Cities', host: 'iceandfire.fandom.com' }],
  'bond-characters': [{ cat: 'Bond girls' }, { cat: 'Allies', host: 'jamesbond.fandom.com' }],
  'superman-villains': [{ cat: 'Villains', host: 'superman.fandom.com', depth: 1, skip: SKIP }],
  'xmen-characters': [{ cat: 'X-Men members' }],
  'comic-strips': [{ cat: 'American comic strips' }, { cat: 'British comic strips' }, { cat: 'Gag-a-day comics' }],
  'european-comics': ['Belgian comics characters', 'French comics characters', 'Italian comics characters', 'Asterix characters', 'The Smurfs characters'].map((cat) => ({ cat })),
  'famous-graphic-novels': [{ cat: 'American graphic novels' }, { cat: 'Eisner Award winners for Best Graphic Album: New' }],
  'archie-characters': [{ cat: 'Archie Comics characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'riverdale.fandom.com', depth: 1, skip: SKIP }],
  'christmas-stories': [{ cat: 'Christmas novels' }, { cat: 'Christmas short stories' }, { cat: "Christmas children's books" }],
  'kinds-ships': [{ cat: 'Fictional ships', depth: 1, skip: SKIP }, { cat: 'Fictional spacecraft', depth: 1, skip: SKIP }, { cat: 'Star Wars spacecraft' }],
  'kinds-places': ['Fictional countries', 'Fictional kingdoms', 'Fictional continents', 'Fictional islands', 'Fictional city-states'].map((cat) => ({ cat, depth: 1, skip: SKIP })),
  'kinds-spies': [{ cat: 'Fictional spies', depth: 1, skip: SKIP }],
  'sidekicks': [{ cat: 'Sidekicks', host: 'dc.fandom.com', drop: '^(Flash|Magog)\\b' }],
  'dystopian-books': [{ cat: 'Dystopian novels' }],   // not its subcategories: they hold each book's world ("Ministries in Nineteen Eighty-Four")
  'roman-gods': [{ cat: 'Roman gods' }, { cat: 'Roman goddesses' }, { cat: 'Roman deities' }],
  'cryptids': [{ cat: 'Cryptids', depth: 1, skip: SKIP + '|cryptozoologists|hoaxes' }, { cat: 'Lake monsters' }, { cat: 'Sea monsters' }],
  'arabian-nights': [{ cat: 'One Thousand and One Nights characters' }, { cat: 'One Thousand and One Nights', depth: 1, skip: SKIP + '|films|adaptations|translators' }],
  'legendary-heroes': [{ cat: 'Heroes in mythology and legend', depth: 1, skip: SKIP + '|greek' }],
  'mythical-places': [{ cat: 'Mythological places', depth: 1, skip: SKIP }],
  'trojan-war': [{ cat: 'Characters in the Iliad' }, { cat: 'People of the Trojan War' }, { cat: 'Achaean Leaders' }, { cat: 'Trojans' }],
  'japanese-folklore': [{ cat: 'Yōkai', depth: 1, skip: SKIP }, { cat: 'Japanese legendary creatures' }],
};

// prompts that ask for a character (or a fictional place or group): Wikipedia pages Wikidata knows as something real
// are left out. Myths and legends aren't here: Zeus, King Arthur and Bigfoot aren't "fictional" to Wikidata.
export const FICTIONAL_ONLY = new Set(['chars-harry-potter', 'chars-seuss', 'chars-dahl', 'chars-pooh', 'peanuts-characters', 'hogwarts-staff', 'cats',
  'disney-villains', 'chars-tolkien', 'chars-narnia', 'chars-peter-pan', 'chars-oz', 'chars-sherlock', 'chars-hunger-games', 'chars-percy-jackson',
  'twilight-chars', 'got-chars', 'shrek-chars', 'alice-characters', 'tmnt-characters', 'bond-villains', 'pirates', 'wizards-witches', 'vampires',
  'detectives', 'dogs', 'monsters', 'kinds-ghosts', 'kinds-robots', 'kinds-bears', 'kinds-horses', 'kinds-pigs', 'kinds-rabbits', 'kinds-mice',
  'kinds-book-villains', 'marvel-heroes', 'dc-heroes', 'marvel-villains', 'superhero-teams', 'comic-places', 'disney-princesses', 'disney-heroes',
  'chars-austen', 'chars-dickens', 'chars-shakespeare', 'chars-discworld', 'chars-christie', 'bond-characters', 'xmen-characters',
  'european-comics', 'archie-characters', 'kinds-ships', 'kinds-places', 'kinds-spies']);

// answers checked by hand and found wrong for one prompt, whatever source brought them in (regex on the name):
// a category drags in its neighbours (Ranulph Fiennes wrote about Arabia, L. Frank Baum also wrote Santa Claus)
export const OFF = {
  'detectives': '^(Clayface|Paladin)$',
  'chars-oz': '^(Santa Claus|Jack Frost|Saint Nicholas|Mrs\\.? Claus|Kris Kringle)$',
  'chars-christie': ' - |^(CL|CX|GF|MR|RT|XVB) \\d+$|^Murder by the Book$|^(Arsène Lupin|Arsene Lupin|Sherlock Holmes|Dr\\.? Watson|Father Brown|Lord Peter Wimsey)$',
  'chars-shakespeare': '^(Wisdom of Hamlet)$| Characters$| Plot$| - ',
  'got-places': '^Strongholds$',
  'bond-characters': '^Bond girls?$',
  'pirates': '^(Conan the Barbarian|Princess Zelda|Link|Ganon|Mario)$',
  'monsters': '^Clayface$',
  'marvel-heroes': '^(Jocasta|Paladin)$',
  'dc-heroes': '^(Clayface|Teenage Mutant Ninja Turtles)$',
  'marvel-villains': '^Nomad$',
  'archie-characters': '^(Sonic|Doctor Eggman|Shadow the Hedgehog|Knuckles|Miles "Tails" Prower|Tails|Amy Rose|Mega Man|Dr\\.? Wily|Cream the Rabbit|Rouge the Bat|Silver the Hedgehog|Blaze the Cat|Metal Sonic|Big the Cat|Espio|Vector the Crocodile|Charmy Bee)',
  'disney-songs': '^(DuckTales Theme|Countdown to Fun!?|Bohemian Rhapsody|Can\'t Help Falling in Love|I Knew It, I Knew You)$',
  'fairy-tale-titles': '^(Literary fairy tale|Atlantis of the Sands)$|Psychiatric Study|^Schneewittchen - |^(The Graveyard Book|Hans Christian Andersen|Brothers Grimm|Charles Perrault|One Thousand and One Nights)$',
  'kinds-ghosts': '^(Grigori Rasputin|Ghost of David Bowie|Ghost of Pablo Picasso)$|^(Luke Skywalker|Qui-Gon Jinn|Obi-Wan Kenobi|Jor-El|Oliver Queen|Spike|Starscream|Pat Butcher|Roxy Mitchell|Brook|Éponine|Elongated Man|Ichigo Kurosaki|Man in Black|Jack Torrance|Chucky|Princess Leia|Dick Hallorann|Darth Vader|Freddy Krueger|Ghost Rider|Obi-Wan Kenobi|Yoda|Anakin Skywalker)$',
  'kinds-robots': '^(Human Torch|Dutch Schaefer)$',
  'kinds-pigs': '^(Big Bad Wolf|Ganon)$',
  'kinds-rabbits': '^Jessica Rabbit$',
  'kinds-magic-objects': '^(Cordyline fruticosa|Biblical clothing|Cross necklace|Mirrors in Mesoamerican culture|Chinese numismatic charm)$|^(Star of David|Evil eye|Swastika|Noah\'s Ark|Tower of Babel)$',
  'kinds-places': '^(Princess Irulan|Kahless)$|^(Paul Atreides)$',
  'kinds-spies': '^(Sherlock Holmes|Dr\\.? Watson|Hercule Poirot)$',
  'greek-monsters': '^(Venus|Unico|Sphinx tiling|Villa Solitaria|Tritón y Sirena)$|^(Moloch|Great Sphinx of Giza|Orion|Minos|Labyrinth|Lamassu|Lorelei|Krull|Drag Me to Hell|Scoob!|The Lamb Lies Down on Broadway|Sinbad.*|Ouroboros|Sagittarius|Laestrygonians)$',
  'mythical-creatures': '^(Yakub|Ravana)$',
  'cryptids': '^(Macrophilia|Energy being)$|^(Yakub|SM U.*)$',
  'arabian-nights': '^Juris Zarins$|Kampfgruppe|Green Lantern|^(Ranulph Fiennes|Mu\'awiya I|Harun al-Rashid\'s .*)$',
  'legendary-heroes': '^(Hero\'s journey|Labours of Hercules|Tower of Hercules|Colonel Tomb|Nine Worthies|Hermes Trismegistus)$|^(Apollo|David)$',
  'japanese-folklore': '^(Huli jing|Elekid)$|^(Touhou Project|Weasel)$',
  'holiday-folklore-figures': '^(Robin Hood)$',
  'kinds-bears': '^(Maisy Mouse|Adil Akyuz|Mr\\.? Haney)$',
  'egyptian-gods': '^Ancient Egyptian deities$',
  'greek-heroes': '^Lives of Jason and Medea$',
  'shrek-chars': 'Former Lives$',
  'aesop-fables': '^Labyrinth of Versailles$',
  'hp-creatures': '^(Jacob\'s American relatives|Veela hair|Horklump juice)$',
  'mythical-places': '^(Angel|Pelléas et Mélisande|Hyperborean maidens|Sigurd)$| - The .*Musical$|^Epic - ',
  'nursery-rhymes': '^(Mots d|Tommy Thumb|John, the Lord Chamberlain)',
  'king-arthur': '^(Matthew|Mark) \\d+$',
};

// a crawled Wikipedia page that Wikidata knows as a real person, or as a film, album, show or game, is a neighbour of the
// category, not an answer (Ranulph Fiennes in "One Thousand and One Nights", "Drag Me to Hell" in "Monsters in Greek
// mythology") — except where the prompt asks for people or for titles
export const HUMAN = 'Q5';
export const WORK = new Set(['Q11424', 'Q202866', 'Q24869', 'Q506240', 'Q24862', 'Q24856', 'Q482994', 'Q208569', 'Q7366', 'Q134556', 'Q105543609',
  'Q5398426', 'Q581714', 'Q63952888', 'Q15416', 'Q21191270', 'Q7889', 'Q7058673', 'Q215380', 'Q2088357', 'Q4830453', 'Q43229', 'Q2743', 'Q1344', 'Q3305213', 'Q196600']);
export const PEOPLE_OK = new Set(['japanese-folklore', 'arabian-nights', 'legendary-heroes', 'holiday-folklore-figures', 'christmas-characters', 'king-arthur', 'trojan-war', 'greek-heroes']);
export const WORKS_OK = new Set(['dystopian-books', 'books-scary', 'books-kids-series', 'picture-books', 'christmas-stories', 'fairy-tale-titles', 'nursery-rhymes', 'aesop-fables',
  'disney-songs', 'manga-series', 'comic-strips', 'superhero-movies', 'famous-graphic-novels', 'european-comics']);

// a Wikidata label that isn't what anyone calls the character (the item behind "Miss Trunchbull" is labelled "Madame Legourdin"):
// [new name, ...aliases]
export const RENAME = { 'Madame Legourdin': ['Agatha Trunchbull', 'Miss Trunchbull', 'Trunchbull'] };

// pages that are never an answer: index and meta pages, "unidentified" people, galleries, disambiguations
export const JUNK = /^(minor .*characters$|features of |universe of |characters in |headteacher of |portrait of |(lower|upper) floor\b|no entry\b|room \d|(matthew|mark|luke|john) \d+$|stock character$|picture book$|counting-out game$)|\((clones?|future|past|robot|digital duplicate|duplicate|alternate)\)|\) \d+$| characters$|family tree|fictional universe$|expansion sets|productions?$|a life in pictures|\bin comics$|^(\d|list of|lists of|category:|template:|gallery|timeline|index of|outline of|portal:)|\b(spectators|attendees|members|students|staff|employees|victims|guests|inhabitants|residents|crew|family|parents|siblings|twins)$|\(individual\)|^[A-Z]\.( ?[A-Z]\.)*$|\b(unidentified|unnamed|unknown|disambiguation|gallery|trivia|appearances|filmography|soundtrack|transcript|episode|season \d|in popular culture|\(film\)|\(video game\)|\(tv series\)|\(album\)|\(song\))\b|\/|['\u2019]s (great-)*(father|mother|fianc[eé]e?|wife|husband|son|daughter|parents|family|owl|wand|patronus|grandmother|grandfather|grandparents|grandson|granddaughter|aunt|uncle|cousin|niece|nephew|boyfriend|girlfriend|friends?|servant|pet|children|brother|sister|ancestors?|descendants?|relatives?|neighbou?rs?)\b/i;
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
