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
import { REVIEW } from './review.mjs';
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
  'chars-seuss': [{ cat: 'Dr. Seuss characters' }],   // (the fan wiki is mostly the TV spin-offs: "Box", "Boat", "Thing Fourteen")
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
  // the long tail: every anime/manga character with its own article, and the ones that redirect into a list page (Zeke, Kisame…)
  'manga-characters': [{ cat: 'Male characters in anime and manga' }, { cat: 'Female characters in anime and manga' },
    { cat: 'Anime and manga character redirects' }].map((s) => ({ ...s,
    drop: '^(Kessoku Band|School Announcer|The Red Person|Frieren the Slayer|Chihiro \\(Spirited Away\\)|Stussy|Nagato \\(Naruto\\)|Lupin III \\(character\\))' })),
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
  'fairy-tale-titles': [{ cat: 'Fairy tales', depth: 1, skip: SKIP + '|characters|tropes|films|operas|ballets|adaptations|collections|writers|scholars|motifs|types|recurrent elements|works about|works based|illustrators' }],
  'nursery-rhymes': [{ cat: 'English nursery rhymes' }, { cat: 'Nursery rhymes', depth: 2, skip: SKIP + '|collections|writers|characters|television|films|albums|songs|books' }],
  'aesop-fables': [{ cat: "Aesop's Fables" }],
  'norse-mythology': ['Norse gods', 'Æsir', 'Vanir', 'Jötnar', 'Creatures in Norse mythology', 'Norse goddesses'].map((cat) => ({ cat })),
  'egyptian-gods': [{ cat: 'Egyptian gods' }, { cat: 'Egyptian goddesses' }, { cat: 'Egyptian deities' }],
  'greek-heroes': [{ cat: 'Greek mythological heroes' }, { cat: 'Argonauts' }, { cat: 'Achaean Leaders' }],
  'greek-monsters': [{ cat: 'Greek legendary creatures' }, { cat: 'Monsters in Greek mythology', depth: 1, skip: SKIP + '|films|albums|songs|television|works|popular culture|video|novels|comics' }],
  'mythical-creatures': [{ cat: 'Mythological hybrids' }, { cat: 'Legendary creatures', depth: 1, skip: SKIP + '|in popular culture|films|games|lists' }],
  'holiday-folklore-figures': [{ cat: 'Christmas characters', drop: 'church|parish|cathedral|chapel' }, { cat: 'Holiday characters' }, { cat: 'Folklore characters', depth: 1, skip: SKIP }],
  // not the Flying Dutchman's operas and cartoons, the Haunted Mansion's rides, or the films made from the novels
  'books-scary': [{ cat: 'Horror short stories' }, { cat: 'Ghost stories', depth: 1, skip: SKIP + '|don juan|flying dutchman|haunted mansion|sleepy hollow|narrator' },
    { cat: 'Horror novels', depth: 1, skip: SKIP + '|by country|by writer|novelists|films based' }],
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
  // not the emperors, the "characters from fictional countries", the kings of Atlantis or the works set there
  'kinds-places': ['Fictional countries', 'Fictional kingdoms', 'Fictional continents', 'Fictional islands', 'Fictional city-states'].map((cat) => ({ cat, depth: 1,
    skip: SKIP + '|emperors|empresses|characters|works set|galactic empires|^atlantis$|adventure island|fantasy island|gilligan' })),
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
  /* ---- new prompts for 31 Dec (easy/new-dec31.json) ---- */
  'beatles-songs': [{ cat: 'The Beatles songs', depth: 0, skip: SKIP }],
  'adventure-time-chars': [{ cat: 'Adventure Time characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'adventuretime.fandom.com', depth: 1, skip: SKIP }],
  'fnaf-chars': [{ cat: "Five Nights at Freddy's characters", depth: 0, skip: SKIP }, { cat: 'Characters', host: 'freddy-fazbears-pizza.fandom.com', depth: 1, skip: SKIP }],
  'despicable-me-chars': [{ cat: 'Despicable Me characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'despicableme.fandom.com', depth: 1, skip: SKIP }],
  /* ---- new prompts for 29 Dec (easy/new-dec29.json) ---- */
  'board-games': [{ cat: 'Board games', depth: 0, skip: SKIP }],
  'sonic-chars': [{ cat: 'Sonic the Hedgehog characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'sonic.fandom.com', depth: 1, skip: SKIP }],
  'breaking-bad-chars': [{ cat: 'Breaking Bad characters', depth: 0, skip: SKIP }, { cat: 'Better Call Saul characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'breakingbad.fandom.com', depth: 1, skip: SKIP }],
  'zelda-chars': [{ cat: 'The Legend of Zelda characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'zelda.fandom.com', depth: 1, skip: SKIP }],
  'boy-bands': [{ cat: 'Boy bands', depth: 1, skip: SKIP }],
  'goosebumps-books': [{ cat: 'Goosebumps books', depth: 0, skip: SKIP }],
  'sanrio-chars': [{ cat: 'Sanrio characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'sanrio.fandom.com', depth: 1, skip: SKIP }],
  /* ---- new prompts for 28 Dec (easy/new-dec28.json) ---- */
  'taylor-swift-songs': [{ cat: 'Taylor Swift songs', depth: 0, skip: SKIP }],
  'musicals': [{ cat: 'Broadway musicals', depth: 0, skip: SKIP }, { cat: 'West End musicals', depth: 0, skip: SKIP }],
  'sitcoms': [{ cat: 'American television sitcoms', depth: 1, skip: SKIP }, { cat: 'British television sitcoms', depth: 1, skip: SKIP }, { cat: 'American sitcoms', depth: 1, skip: SKIP }, { cat: 'British sitcoms', depth: 1, skip: SKIP }],
  'addams-family-chars': [{ cat: 'The Addams Family characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'addamsfamily.fandom.com', depth: 1, skip: SKIP }],
  'tim-burton-films': [{ cat: 'Films directed by Tim Burton', depth: 0, skip: SKIP }],
  'avatar-tla-chars': [{ cat: 'Avatar: The Last Airbender characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'avatar.fandom.com', depth: 1, skip: SKIP }],
  'kung-fu-panda-chars': [{ cat: 'Kung Fu Panda characters', depth: 0, skip: SKIP }, { cat: 'Characters', host: 'kungfupanda.fandom.com', depth: 1, skip: SKIP }],
  'bluey-chars': [{ cat: 'Characters', host: 'blueypedia.fandom.com', depth: 1, skip: SKIP }],
  'best-picture': [{ cat: 'Best Picture Academy Award winners', depth: 0, skip: SKIP }],
  /* ---- new prompts for 26-27 Dec (easy/new-dec26.json) ---- */
  'friends-chars': [{ cat: 'Friends (1994 TV series) characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'friends.fandom.com', depth: 1, skip: SKIP }],
  'mcu-films': [{ cat: 'Marvel Cinematic Universe films', depth: 0, skip: SKIP }],
  'stranger-things-chars': [{ cat: 'Stranger Things characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'strangerthings.fandom.com', depth: 1, skip: SKIP }],
  'mario-chars': [{ cat: 'Mario (franchise) characters', depth: 1, skip: SKIP }, { cat: 'Mario franchise characters', depth: 1, skip: SKIP }],
  'pixar-chars': [{ cat: 'Pixar characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'pixar.fandom.com', depth: 1, skip: SKIP }],
  'starwars-chars': [{ cat: 'Star Wars characters', depth: 1, skip: SKIP }],
  'pokemon': [{ cat: 'Pokémon species', depth: 0, skip: SKIP }],
  'simpsons-chars': [{ cat: 'The Simpsons characters', depth: 1, skip: SKIP }, { cat: 'Recurring characters', host: 'simpsons.fandom.com', skip: SKIP }],
  'spongebob-chars': [{ cat: 'SpongeBob SquarePants characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'spongebob.fandom.com', depth: 1, skip: SKIP }],
  'looney-tunes': [{ cat: 'Looney Tunes characters', depth: 1, skip: SKIP }, { cat: 'Merrie Melodies characters', depth: 0, skip: SKIP }],
  'scooby-doo': [{ cat: 'Scooby-Doo characters', depth: 1, skip: SKIP }, { cat: 'Characters', host: 'scoobydoo.fandom.com', depth: 1, skip: SKIP }, { cat: 'Villains', host: 'scoobydoo.fandom.com', skip: SKIP }],
  'muppets': [{ cat: 'The Muppets characters', depth: 1, skip: SKIP }, { cat: 'Sesame Street characters', depth: 1, skip: SKIP }, { cat: 'Fraggle Rock characters', depth: 0, skip: SKIP }],
  'kinds-ducks': [{ cat: 'Fictional ducks', depth: 1, skip: SKIP }],
  'kinds-lions': [{ cat: 'Fictional lions', depth: 1, skip: SKIP }],
  'kinds-elephants': [{ cat: 'Fictional elephants', depth: 1, skip: SKIP }],
  'kinds-owls': [{ cat: 'Fictional owls', depth: 1, skip: SKIP }],
  'kinds-aliens': [{ cat: 'Fictional extraterrestrial characters', depth: 0, skip: SKIP }, { cat: 'Extraterrestrial superheroes', depth: 0, skip: SKIP }],
  'kinds-cars': [{ cat: 'Cars Characters', host: 'pixar.fandom.com', skip: SKIP }, { cat: 'Cars 2 Characters', host: 'pixar.fandom.com', skip: SKIP }, { cat: 'Cars 3 Characters', host: 'pixar.fandom.com', skip: SKIP }, { cat: 'Cars on the Road Characters', host: 'pixar.fandom.com', skip: SKIP }, { cat: 'Fictional cars', depth: 0, skip: SKIP }, { cat: 'Fictional automobiles', depth: 0, skip: SKIP }],
  'ghibli': [{ cat: 'Studio Ghibli animated films', depth: 0, skip: SKIP }],
  'mad-scientists': [{ cat: 'Fictional mad scientists', depth: 0, skip: SKIP }],
  'kinds-wolves': [{ cat: 'Fictional wolves', depth: 1, skip: SKIP }, { cat: 'Fictional werewolves', depth: 0, skip: SKIP }],
  'kinds-snakes': [{ cat: 'Fictional snakes', depth: 1, skip: SKIP }],
  'kinds-dinosaurs': [{ cat: 'Fictional dinosaurs', depth: 1, skip: SKIP }],
  'mr-men': [{ cat: 'Mr. Men', host: 'mrmen.fandom.com', skip: SKIP }, { cat: 'Little Misses', host: 'mrmen.fandom.com', skip: SKIP }],
  'magic-spells': [{ cat: 'Charms', host: 'harrypotter.fandom.com', skip: SKIP }],
  'kinds-foxes': [{ cat: 'Fictional foxes', depth: 1, skip: SKIP }],
  'kinds-frogs': [{ cat: 'Fictional frogs', depth: 1, skip: SKIP }, { cat: 'Fictional toads', depth: 0, skip: SKIP }],
  'kinds-apes': [{ cat: 'Fictional monkeys', depth: 1, skip: SKIP }, { cat: 'Fictional apes', depth: 1, skip: SKIP }, { cat: 'Fictional gorillas', depth: 0, skip: SKIP }, { cat: 'Fictional chimpanzees', depth: 0, skip: SKIP }],
  'kinds-giants': [{ cat: 'Fictional giants', depth: 1, skip: SKIP }, { cat: 'Giants', depth: 0, skip: SKIP }],
  'fairytale-villains': [{ cat: 'Fairy tale villains', depth: 0, skip: SKIP }],
  'thomas-chars': [{ cat: 'Thomas & Friends characters', depth: 1, skip: SKIP }, { cat: 'The Railway Series characters', depth: 0, skip: SKIP }],
  'startrek-chars': [{ cat: 'Star Trek characters', depth: 1, skip: SKIP }],
};

// prompts that ask for a character (or a fictional place or group): Wikipedia pages Wikidata knows as something real
// are left out. Myths and legends aren't here: Zeus, King Arthur and Bigfoot aren't "fictional" to Wikidata.
export const FICTIONAL_ONLY = new Set(['chars-harry-potter', 'chars-seuss', 'chars-dahl', 'chars-pooh', 'peanuts-characters', 'hogwarts-staff', 'cats',
  'disney-villains', 'chars-tolkien', 'chars-narnia', 'chars-peter-pan', 'chars-oz', 'chars-sherlock', 'chars-hunger-games', 'chars-percy-jackson',
  'twilight-chars', 'got-chars', 'shrek-chars', 'alice-characters', 'tmnt-characters', 'bond-villains', 'pirates', 'wizards-witches', 'vampires',
  'detectives', 'dogs', 'monsters', 'kinds-ghosts', 'kinds-robots', 'kinds-bears', 'kinds-horses', 'kinds-pigs', 'kinds-rabbits', 'kinds-mice',
  'kinds-book-villains', 'marvel-heroes', 'dc-heroes', 'marvel-villains', 'superhero-teams', 'comic-places', 'disney-princesses', 'disney-heroes',
  'chars-austen', 'chars-dickens', 'chars-shakespeare', 'chars-discworld', 'chars-christie', 'bond-characters', 'xmen-characters',
  'european-comics', 'archie-characters', 'pixar-chars', 'starwars-chars', 'simpsons-chars', 'spongebob-chars', 'looney-tunes', 'scooby-doo', 'muppets',
  'kinds-ducks', 'kinds-lions', 'kinds-elephants', 'kinds-owls', 'kinds-aliens', 'mad-scientists', 'kinds-foxes', 'kinds-frogs', 'kinds-apes', 'thomas-chars', 'startrek-chars', 'mr-men', 'stranger-things-chars', 'mario-chars', 'friends-chars', 'kinds-ships', 'kinds-places', 'kinds-spies', 'manga-characters',
  'addams-family-chars', 'avatar-tla-chars', 'kung-fu-panda-chars', 'bluey-chars', 'sonic-chars', 'zelda-chars', 'breaking-bad-chars', 'sanrio-chars',
  'adventure-time-chars', 'fnaf-chars', 'despicable-me-chars']);

// answers checked by hand and found wrong for one prompt, whatever source brought them in (regex on the name):
// a category drags in its neighbours (Ranulph Fiennes wrote about Arabia, L. Frank Baum also wrote Santa Claus)
export const OFF = {
  'detectives': '^(Clayface|Paladin)$',
  'chars-oz': '^(Santa Claus|Jack Frost|Saint Nicholas|Mrs\\.? Claus|Kris Kringle)$',
  'chars-christie': ' - |^(CL|CX|GF|MR|RT|XVB) \\d+$|^Murder by the Book$|^(Arsène Lupin|Arsene Lupin|Sherlock Holmes|Dr\\.? Watson|Father Brown|Lord Peter Wimsey)$',
  'chars-shakespeare': '^(Wisdom of Hamlet)$| Characters$| Plot$| - |Plot Overview$|Great Lines Page|^(Fairy Queen|Faerie Queene|Leir of Britain|Page)$',
  'got-places': '^Strongholds$',
  'bond-characters': '^Bond girls?$',
  'pirates': '^(Conan the Barbarian|Princess Zelda|Link|Ganon|Mario)$',
  'monsters': '^Clayface$',
  'marvel-heroes': '^(Jocasta|Paladin)$',
  'dc-heroes': '^(Justice League|Teen Titans|Clayface|Teenage Mutant Ninja Turtles|He-Man|She-Ra|Spawn|The Shadow|Lex Luthor|Sinestro)$',
  'marvel-villains': '^Nomad$',
  'archie-characters': '^(Sonic|Doctor Eggman|Shadow the Hedgehog|Knuckles|Miles "Tails" Prower|Tails|Amy Rose|Mega Man|Dr\\.? Wily|Cream the Rabbit|Rouge the Bat|Silver the Hedgehog|Blaze the Cat|Metal Sonic|Big the Cat|Espio|Vector the Crocodile|Charmy Bee)',
  'disney-songs': '^(DuckTales Theme|Countdown to Fun!?|Bohemian Rhapsody|Can\'t Help Falling in Love|I Knew It, I Knew You)$',
  'fairy-tale-titles': '^(Literary fairy tale|Atlantis of the Sands)$|Psychiatric Study|^Schneewittchen - |^(The Graveyard Book|Hans Christian Andersen|Brothers Grimm|Charles Perrault|One Thousand and One Nights)$' +
    // ideas about fairy tales, not tales: tropes, books about them, theme parks, and the "Jack" of nursery rhymes and sayings
    '|^(Fairy tale|Romance|Rule of three|Shapeshifting|Disney Princess|Disneyland|Ever After High|Iram of the Pillars|Incantation|Golden apple|Feminine beauty ideal|Enchanted forest|Happy ending|Magic in fiction|On Fairy-Stories|Magic carpet|Once upon a time|Seven-league boots|Wish|Princess and dragon|Cloak of invisibility|Witch|The Uses of Enchantment|Origin of the Snow White tale|Iona and Peter Opie|German Fairy Tale Route|Fairy tale parody|Fairytale fantasy|Fairytale Forest|Anti-fairy tale|Rash promise|Someday|Epic Laws of Folk Narrative|Golden Treasure|Everyone on the Moon Is Essential Personnel|The Brocks of Cambridge|Encyclopedia of Fairy Tales|Timeless Stories of El Salvador|Folklore, legends and myths in Dombey and Son|Classic Myths|Gossip from the Forest|Migratory Legends|Australian Fairy Tale Society|Honeycomb|Grimms. Fairy Tales|Jack Frost|Jack and Jill|Little Jack Horner|Jack Sprat|Jack Be Nimble|This Is the House That Jack Built|Jack Robinson|Jack of all trades|Spring-heeled Jack|Jack in the Green|Jack O.The Lantern|Jack of Fables|Jack)$|^Fairy Tales Told for Children|^New Fairy Tales|Thousand Nights|Mille et Une Nuits|mille nuits|One Hundred and One Nights',
  'kinds-ghosts': '^(Grigori Rasputin|Ghost of David Bowie|Ghost of Pablo Picasso)$|^(Luke Skywalker|Qui-Gon Jinn|Obi-Wan Kenobi|Jor-El|Oliver Queen|Spike|Starscream|Pat Butcher|Roxy Mitchell|Brook|Éponine|Elongated Man|Ichigo Kurosaki|Man in Black|Jack Torrance|Chucky|Princess Leia|Dick Hallorann|Darth Vader|Freddy Krueger|Ghost Rider|Obi-Wan Kenobi|Yoda|Anakin Skywalker)$',
  'kinds-robots': '^(Human Torch|Dutch Schaefer)$',
  'kinds-pigs': '^(Big Bad Wolf|Ganon)$',
  'kinds-rabbits': '^Jessica Rabbit$',
  'kinds-magic-objects': '^(Cordyline fruticosa|Biblical clothing|Cross necklace|Mirrors in Mesoamerican culture|Chinese numismatic charm)$|^(Star of David|Evil eye|Swastika|Noah\'s Ark|Tower of Babel)$',
  'kinds-places': '^(Princess Irulan|Kahless)$|^(Paul Atreides)$' +
    // rulers, peoples and things of a fictional country rather than the country
    '|^(Ghanima Atreides|Black Adam|Dormammu|Elric of Melniboné|Invincible|Kitana|Lelouch Lamperouge|Liu Kang|Maestro|Omni-Man|Padishah Emperor|The Presence|Shalla-Bal|Shao Kahn|Tin Woodman|Orichalcum|Decepticon|Galactic Empire|Combine|Political geography of Nineteen Eighty-Four|Mileena|Davros|Lilandra Neramani|J.son|Deathbird|Hoshi Sato|Londo Mollari|Serpentor|Edelgard von Hresvelg|Kain|Emerald Empress|Nunnally Lamperouge|Lucius Tiberius|Geppetto|Zaladane|Emperor Belos|Kuzco|Emperor Kuzco|Duke of Denver|Duke of Omnium|Kiritsubo Consort|Arawn Death-Lord|David Innes|Childlike Empress|Ling Yao|Haroun El Poussah|Sigmar|Commodus|Butterworth Stavely|Kaidou|Dagobert IX|Salvador Corrino|Roderick Corrino|Jane Crocker|Anirul|Elora Danan|Island Lady|Mammon|Malebolgia|Tolkien.s legendarium|Rohan, Middle-earth|Null Island|Evil empire|Hall of Records|Candle Cove|Dominion|Covenant|Ori|Goa.uld Empire|Armada|Central 47|Dagonaut|Mestor|Leucippe|Cleito|Azaes|Evenor|Ampheres|Euaemon|Autochthon|Diaprepes|Elasippus|Mneseus|Eumelus)$',
  'kinds-spies': '^(Sherlock Holmes|Dr\\.? Watson|Hercule Poirot)$',
  'greek-monsters': '^(Venus|Unico|Sphinx tiling|Villa Solitaria|Tritón y Sirena)$|^(Moloch|Great Sphinx of Giza|Orion|Minos|Labyrinth|Lamassu|Lorelei|Krull|Drag Me to Hell|Scoob!|The Lamb Lies Down on Broadway|Sinbad.*|Ouroboros|Sagittarius|Laestrygonians)$',
  'mythical-creatures': '^(Yakub|Ravana)$',
  'cryptids': '^(Macrophilia|Energy being)$|^(Yakub|SM U.*)$|^(Ancient astronauts|Ashtar Sheran|Grey alien|Nordic aliens|Reptilian conspiracy theory|Xenu|Giant|Giantess|Saint Christopher|Lernaean Hydra|Cetus|Charybdis|Scylla|Humbaba|Giant human skeletons|The Mothman Prophecies|Mothman Festival|Little green men|Star people|Arcturians|Space Brothers|Nommo|Patagons|Cipactli|Tlaltecuhtli|Fereydun|Daitya|Rahab|Tannin|Cacus|Caca|Robinsons Galleria|Starkad|Fierabras|Ferragut|Teutobochus|Druon Antigoon|Lange Wapper|Zelph|Antero Vipunen|Morholt|Krun|Uriaș|Varberg Fortress|Fasolt|Jobar|Kallana|Mago Halmi|Sea-lion|UB-85 monster hoax)$',
  'arabian-nights': '^Juris Zarins$|Kampfgruppe|Green Lantern|^(Ranulph Fiennes|Mu\'awiya I|Harun al-Rashid\'s .*)$',
  'legendary-heroes': '^(Hero\'s journey|Labours of Hercules|Tower of Hercules|Colonel Tomb|Nine Worthies|Hermes Trismegistus)$|^(Apollo|David)$',
  'japanese-folklore': '^(Huli jing|Elekid|Tanuki)$|^(Touhou Project|Weasel)$|^(Catgirl|Pom Poko|Emishi|Black Turtle-Snake|Fenghuang|Qilin|Japanese raccoon dog|Yotsuya Kaidan|Setsubun|Tanuki statue|Mawile|Super Leaf|Hồ ly tinh|Luanniao|Spirit turtle|Penghou|Momiji|Kotobuki|Erma|Mazoku|Abe no Seimei|One Hundred Ghost Stories|Banchō Sarayashiki|Botan Dōrō|Kachi-kachi Yama|White Hare of Inaba)$|^Samurai Rabbit|^Gazu Hyakki|^Konjaku ',
  'holiday-folklore-figures': '^(Bob Cratchit|Gawain|Nutcracker doll|Ebenezer Scrooge|Jack Skellington|Tiny Tim|Wenceslaus I, Duke of Bohemia|Hero|Villain|Count of St\\. Germain|Cinderella|Hansel and Gretel|Little Red Riding Hood|Pinocchio|Puss in Boots|Sleeping Beauty|Snow White|The Ugly Duckling|Abraham|El Cid|David|Elijah|Esther|Gideon|Jael|Jonah|Hero\'s journey|Michael|Moses|Noah|Samson|Saul|Ectoplasm|Rishabhanatha|The Frog Prince|Mr\\. Fezziwig|George Bailey|Haunted house|Folk hero|Cunning folk|Nine Worthies|Ghost hunting|Jacob Marley|Ghost Festival|Clarence Odbody|Vashti|Billy|Spirit|Electronic voice phenomenon|Mr\\. Potter|Spirit photography|Vanishing hitchhiker|Coca-Cola polar bears|The Goose Girl|Loathly lady|The Christmas Pig|Christmas gift-bringer|Nephi, son of Lehi|Ghostlore|Ehud|Jack|Spectrophilia|Culture hero|Mr\\. Bingle|Annie Palmer|Ghost train|Apparitional experience|Mary Hatch Bailey|Zimri|Stone Tape theory|Chaoskampf|Haunted doll|Hag|Crone|Shield-maiden|Snowman|Grinch|The Cricket on the Hearth|The Elves and the Shoemaker|Colonel Tomb|Great Pumpkin|Shade|Eidolon|Big Bad Wolf|Einherjar|Vengeful ghost|Seven Sleepers|Nasreddin|Abu Nuwas|Luqman|Muchukunda|King asleep in the mountain|Holly King and Oak King|Lord of Misrule|May Queen|Sanxing|Caishen|Balthazar|Melchior|Caspar|Wiedergänger|Rostam|Oisín|Till Eulenspiegel|Pan Twardowski|John the Conqueror|Jesús Malverde|Luce|Hermes Trismegistus|Gilgamesh|Hercules|Māui|Sinbad the Sailor)$|^Ghost of Christmas|^Holy Spirit|^The Haunted Man',
  'kinds-bears': '^(Maisy Mouse|Adil Akyuz|Mr\\.? Haney)$|^(Fuwa|Ursa Major|Miga, Quatchi, Sumi and Mukmuk)$',
  'egyptian-gods': '^Ancient Egyptian deities$',
  'greek-heroes': '^Lives of Jason and Medea$',
  'shrek-chars': 'Former Lives$|^(Aflac Duck)$',
  'kinds-ships': '^(Generation ship|Sleeper ship|Runabout|Shuttlecraft|Spacecraft in Star Trek|Kazon ship classes)$| starships$',
  'comic-strips': '^(Betty Boop|Charlie Chan|The Shadow|Pepe the Frog|Kewpie|Fritz the Cat)$',
  'scifi-books': '^(1984|Frankenstein|SCP Foundation|Lord of the Flies|The Little Prince|Animal Farm|Watchmen|Infinite Jest|The Camp of the Saints)$',
  'book-animals': '^(Hedwig)$',
  'aesop-fables': '^Labyrinth of Versailles$',
  'hp-creatures': '^(Jacob\'s American relatives|Veela hair|Horklump juice)$',
  'mythical-places': '^(Angel|Pelléas et Mélisande|Hyperborean maidens|Sigurd)$| - The .*Musical$|^Epic - ',
  'nursery-rhymes': '^(Mots d|Tommy Thumb|John, the Lord Chamberlain)',
  'king-arthur': '^(Matthew|Mark) \\d+$',
  // the Disney wiki's "Princes": its villains and the princes of other studios' shows aren't heroes
  'disney-heroes': '^(Scar|Mor.du|Prince John|Hans|Hans. Brothers|Amin Damoola|Baliyo|Classic Loki|Boastful Loki|Loki Laufeyson|Migs, Luna, and Skylar|Majinuni and Hafifu|Baasho|Glordon|Surak|Henry Mills|Prince Henry Mills|Dave Barbarian|King Agnarr|Prince Achmed|Prince Phobos|King Leopold|The Wicked King|Sab Than|Prince Uncouthma|Nico di Angelo|Tyson Monroe|Borg|Gargon|Garsiv|Tus)$',
  'trojan-war': '^(Achaeans|Troad|Aeolus|Ganymede)$',
  'christmas-stories': '^(The Corrections|Looking for Alaska)$',
  // index pages of the Hunger Games wiki, and Ripred, who is from Gregor the Overlander
  'chars-hunger-games': '^(District \\d+ .*|Career Tribute|Capitol families|Escort|Mentor|Rebels|The Government of Panem|The Newcomers|Tribute|Victor|Squad 451|Avox|Morphlings|Female morphling|Male morphling|(First|Second) \\w+ (child|son)|The Snows. cook|Ripred)$',
  // films, rides and things that came in with the novels' and ghost stories' categories
  'books-scary': '^(Pirates of the Caribbean.*|Flying Dutchman|Der fliegende Holländer.*|De Vliegende Hollander|Flying Dutch|Pandora and the Flying Dutchman|SpongeBob.*|Castaways of the Flying Dutchman|Death Came Through a Phantom Ship|Audition|Lifeforce|Pulse|Nosferatu|Bram Stoker.s Dracula|Eyes Without a Face|Witchfinder General|One Missed Call|Cemetery Man|Berlin Syndrome|Muppets Haunted Mansion|The Haunted Mansion|Haunted Mansion Holiday|Phantom Manor|Mystic Manor|Hatbox Ghost|Grim Grinning Ghosts|Bats Day in the Fun Park|Davy Jones|Ichabod Crane|Old Dutch Church of Sleepy Hollow|Jack-o.-lantern|Jack O.The Lantern|Don Juan|Don Juanism|Dybbuk box|Tarot|Pepper.s ghost|Magical creatures in Harry Potter|Battle of White Plains|Woodside Store|Morris Ranch, Texas|The Penguin Podcast|The NoSleep Podcast|Pseudopod|Works based on the Amityville haunting|Ouvertüre.*|Mashup novel|Being Human novels|Twilight)$' +
    // novels the categories file under ghosts or horror that nobody would call scary
    '|^(Wuthering Heights|The Hunchback of Notre-Dame|Never Let Me Go|The Lovely Bones|Northanger Abbey|The BFG|The Glass Hotel|Shoeless Joe|Galápagos|Xeelee Sequence|Dirk Gently.s Holistic Detective Agency|Zuleika Dobson|Swamplandia!|The Alchemist|Dead Souls|Comical History of the States and Empires of the Moon|The Blazing World|Foe|Saving Fish from Drowning|Dona Flor and Her Two Husbands|Ghostwritten|Grief Is the Thing with Feathers|The Andromeda Strain)$',
};

for (const [id, r] of Object.entries(REVIEW)) if (r.off) OFF[id] = OFF[id] ? `${OFF[id]}|${r.off}` : r.off;   // tools/answers/review.mjs

// other names (redirects, Wikidata aliases) checked by hand and found to be someone or something else; regex on the name
export const NOT_ALIAS = {
  'xmen-characters': '^(Kang|Kamala Kang|Destiny|Pandemic|Caldecott County, Mississippi|Cody Robbins|Banshee|Shepard|Prudence|Prudence Leighton|Serpent Crown|Captain Barracuda|Dragonrider|Muramasa Blade|Punch dimension|New Xavier School|Xavier Protocols|Grey Genome|Way of X|Uncanny Spider-Man|Norton McCoy|Edna McCoy|Vera Cantor|Thawing Out|Absolute Zero|Crimson Gem of Cyttorak|No Stopping Now|The Juggernaut Bitch!*|Sadie Sinclair|Generation Hope|Omega Gang|Soulsword|Soul dagger|Souldagger|Shortpack|Abergylid|Mystic Marvel|Innocence Lost|The Killing Dream|Target X|Megan Kinney|Debbie Kinney|Dinosaur Man|Moira Engine|Moira Kinross|Lady xorn|Jacob Gavin Jr\\.?|Sniktbub|Lt\\. Ethan Warren|Wolverine.s (Costumes|Skeleton)|Cyclops.s Visor)$',
  'batman-villains': '^(Martha Wayne|Actors to portray the Penguin|Bibliography of Riddler|Batman vs\\.? Ra.s al Ghul|Scarecrow in the DC Comics Animated Universe|Harley Quinn and Power Girl|Joker the villian|Joker villian)$',
  'kinds-bears': '^(Tiger Lily|The Wise Old Goat|Bill Badger|Darkest Peru|Uncle Pastuzo|When Paddington Met the Queen|Paddington Hits the Jackpot|Please Look After This Bear|Jellystone Park|Swift Heart Rabbit|Brave Heart Lion|Forest of Feelings|Care-a-lot|Care Bears Live|Carrock|Beornings|Grimbeorn|Winnie Sanders|Hein Blöd|Penny|Nev|Kazooie|Mascots of the 2008 Summer Olympics|Good-luck dolls|Beijing 2008 mascots|Jingjing|Beibei|Yingying|Nini|Fu Wa|Chinese fuwa|Hotfoot Teddy|Barnaby|Jeremy the Bear|Hosuni|Bear)$',
  'kinds-places': '^(Sub Diego|Thierna Na Oge|Tuatha De Danann|Venturia|Homo Magi|Seven Kingdoms|Atlanteans|The Atlantis Chronicles|Kline River|Zorba|Prince Zorba|Alexander Flynn|Gert Hauptmann|Magic belt|Powder of Life|White Gorilla Cult|Kanga|Mayor McCheese|Hamburglar|Birdie the Early Bird|Fry Kids|Fryguy|McNugget Buddies|Captain Crook|Grimace|Ronald McDonald|Officer Big Mac|Imrahil|Steward Kings|Stewards? of Gondor|The Legend of El Dorado|El Rey Dorado)$',
  'chars-hunger-games': '^(local|Wedding Dress|Mockingjay Uniform|Gloss Ritchson|Lieutenant|I volunteer as tribute|Fossa)$',
  'chars-shakespeare': '^(Statue of Juliet|Club di Giulietta|Juliet Club|Su casa|Britain|Page|Shylocking|Prospero.s speech|Our revels now are ended|Horatioism|Falstaffian|Fairy|Duke of Milan|Henry Plantagenet|A pound of flesh|If you prick us.*|Witch)$',
  'fairy-tale-titles': '^(Evil Stepsisters|Evil Step Sisters|Dame Gothel|Sleeping spell|Sleeping curse|Sleeping princess|Eternal sleep|Beast|Magic beans|Trail of breadcrumbs|History of the Little Red Riding Hood tale|Liisa and the Prince|Saglana Salchak|LRRH|Kiss me, and I.ll turn into a beautiful prince\\.?|The Frg Princess|Gagliuso|Costantino Fortunato|Anne, my sister Anne, do you see anybody coming\\?|The Elves|Ali Baba vs\\.? the Forty Thieves|Ali Baba defeats the Forty Thieves)$',
  'books-scary': '^(Carfax Abbey|Horror of Dracula|Dracula 2025|Victor Moritz|Little Maria|Fritz|Frankenstein 1931|Before the Play|After the Play|Horace Derwent|Stuart Ullman|Lorraine Massey|Chris Hargensen|Tommy Ross|Norma Watson|Black Prom|Flu Buddy|The Plague|The Dreams|The Betrayal|Project Blue|The Monster in the Closet|The Hollow|Phalanx|Breckinridge Scott|Battle of yonkers|Enemies in World War Z|Redeker Plan|Belvedere, Ohio|Théâtre des Vampires|Ivy Pearson|Abstinence porn|Spazm|Allied Mastercomputer|Gorrister|Nimdok|Adaptive Manipu.*)$',
  'christmas-stories': '^(Martha Cratchit|Mrs\\.? Fezziwig|Fred Honeywell|Fred|Max the Dog|Mensch on the Bench|Christa Pitts|The Lumistella Company|Gorston Hall|Kilter|Forest of Burzee|The Great Ak|Burzee|James Ryder|Verruca gnome|Banjo Lilywhite|Four and Twenty Blackbirds|Greenshaw.s Folly|The Under Dog|The Dream|Diary of a Wimpy Kid|Gabriel Conroy|Kate Morkan|Julia Morkan|Gretta Conroy|Freddy Malins|Molly Ivors|Bartell D.Arcy|Greta Conroy|Mary Jane M.*|Alaska Young|The Worst Kids in the World)$',
};
NOT_ALIAS['greek-heroes'] = NOT_ALIAS['trojan-war'] = '^(Hylaeus and Rhoecus|Rheacus|Hylaeus and Rheacus|Hylaeus and rhaecus|Diana and the Golden Apples|Letters of Bellerophon|Bellerophontic letter|Diomedes. necessity|Diomedean choice|Asklepieion of Trikke|Discrete Telemachus|Telemachus and the suitors|Adventures of Telemachus|The order of the kadmos|Cadmeians|Cadmean|Kadmeians|Hektor.s death|Quarrelman|Eperitus|Ulysses. Bow|Girdle Of Hippolyta|Achilles lover|HERCULEAN|Glory of Hera|Father of songs?|Orphean|Myth of Orpheus|Mythology Perseus|Perseus and Pegasus)$';

// other names that are never a name, on any prompt: a fan wiki's pages about an answer ("Wolverine in other media",
// "Alternate versions of Storm"), its comic issues ("Harley Quinn - Rebirth") and lists ("Bibliography of Riddler")
export const ALIAS_JUNK = / - |\bin other media$|^alternat(e|ive) versions? of |^fictional history of |^bibliography of |^actors (who|to) portray|^untitled .* film$/i;

// a crawled Wikipedia page that Wikidata knows as a real person, or as a film, album, show or game, is a neighbour of the
// category, not an answer (Ranulph Fiennes in "One Thousand and One Nights", "Drag Me to Hell" in "Monsters in Greek
// mythology") — except where the prompt asks for people or for titles
export const HUMAN = 'Q5';
export const WORK = new Set(['Q11424', 'Q202866', 'Q24869', 'Q506240', 'Q24862', 'Q24856', 'Q482994', 'Q208569', 'Q7366', 'Q134556', 'Q105543609',
  'Q5398426', 'Q581714', 'Q63952888', 'Q15416', 'Q21191270', 'Q7889', 'Q7058673', 'Q215380', 'Q2088357', 'Q4830453', 'Q43229', 'Q2743', 'Q1344', 'Q3305213', 'Q196600']);
export const PEOPLE_OK = new Set(['japanese-folklore', 'legendary-heroes', 'holiday-folklore-figures', 'christmas-characters', 'king-arthur', 'trojan-war', 'greek-heroes', 'brand-mascots']);
export const WORKS_OK = new Set(['dystopian-books', 'books-scary', 'books-kids-series', 'picture-books', 'christmas-stories', 'fairy-tale-titles', 'nursery-rhymes', 'aesop-fables',
  'disney-songs', 'manga-series', 'comic-strips', 'superhero-movies', 'famous-graphic-novels', 'european-comics', 'ghibli', 'kinds-cars', 'magic-spells', 'mcu-films',
  'taylor-swift-songs', 'musicals', 'sitcoms', 'tim-burton-films', 'best-picture', 'brand-mascots',
  'board-games', 'toys', 'game-shows', 'goosebumps-books', 'fictional-companies', 'schools-fiction',
  'beatles-songs', 'dinosaurs-real', 'game-consoles', 'theme-parks', 'fast-food-chains', 'magazines', 'famous-paintings', 'dance-crazes', 'social-media-apps', 'landmarks', 'fonts']);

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
