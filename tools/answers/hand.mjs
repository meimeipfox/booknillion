// Hand edits on top of the built lists (tools/answers/build.mjs), for any prompt, whatever its source:
//   add:   answers to add, or other names for answers already there: { t: Wikipedia title, n: shown name (when the
//          page is about something bigger, e.g. the book a minor character is in), a: [other names], w: weight }.
//          An item whose name is already an answer only adds its other names (and its weight, if given).
//          Other names given here always point to this answer, even if another answer has the same one
//          ("Green Lantern" -> Hal Jordan, not the other Green Lanterns).
//   boost: { 'Shown name': factor }: how well known an answer is, against its Wikipedia page views
//          (Frodo's page gets fewer views than Tom Bombadil's, but far more players say Frodo).
// Wrong answers are taken out in harvest.mjs (OFF).
const T = (t, a = [], w) => ({ t, a, ...(w ? { w } : {}) });
const N = (n, t, a = [], w) => ({ n, t, a, ...(w ? { w } : {}) });   // a name shown on a bigger page

export const HAND = {
  'dc-heroes': {
    add: [
      N('The Flash', 'Flash (Barry Allen)', ['Flash', 'Barry Allen'], 3), T('Green Lantern', [], 2), T('Blue Beetle'),
      N('Nightwing', 'Nightwing', ['Dick Grayson']), T('Kid Flash'), T('Superboy'), N('Roy Harper', 'Roy Harper (character)', ['Arsenal', 'Red Arrow', 'Speedy']),
      T('Terry McGinnis', ['Batman Beyond']), N('Hal Jordan', 'Hal Jordan', ['Green Lantern Hal Jordan']),
    ],
    boost: { 'Wonder Woman': 1.35, 'Green Lantern': 10, 'Flash': 2, 'Aquaman': 1.5, 'Blue Beetle': 40, 'Starfire': 40, 'Kid Flash': 15, 'Raven': 3, 'Beast Boy': 3, 'Robin': 2.5, 'Nightwing': 2, 'Supergirl': 2, 'Cyborg': 2, 'Batgirl': 2, 'Shazam': 2, 'Green Arrow': 2, 'Martian Manhunter': 1.5 },
  },
  'chars-tolkien': {
    add: [T('Balrog', ['Balrogs']), T('Uruk-hai', ['Uruk hai', 'Uruks']), N('Ents', 'Ent', ['Ent']), N('Orcs', 'Orc (Middle-earth)', ['Orc'])],
    boost: { 'Frodo Baggins': 12, 'Samwise Gamgee': 10, 'Gandalf': 3, 'Legolas': 8, 'Gimli': 8, 'Bilbo Baggins': 6, 'Meriadoc Brandybuck': 6,
      'Peregrin Took': 6, 'Boromir': 3, 'Aragorn': 1.5, 'Tom Bombadil': 0.2, 'Morgoth': 0.3, 'Thranduil': 0.5, 'Smaug': 3, 'Treebeard': 3 },
  },
  'holiday-folklore-figures': {
    add: [
      T('Baba Yaga'), N('Pied Piper', 'Pied Piper of Hamelin', ['Pied Piper of Hamelin', 'The Pied Piper']), T('Johnny Appleseed'), T('Rip Van Winkle'),
      T('Banshee'), N('Puck', 'Puck (folklore)', ['Robin Goodfellow']), T("Will-o'-the-wisp", ['Will o the wisp', "Jack-o'-lantern"]),
      N('The Gingerbread Man', 'The Gingerbread Man', ['Gingerbread Man']), N('The Three Wise Men', 'Biblical Magi', ['Three Wise Men', 'Wise Men', 'Magi', 'Three Kings']),
      T('Saint Lucy', ['Lucia', 'Santa Lucia', 'St. Lucy', 'St Lucy']), T('Frau Holle', ['Mother Holle']),
    ],
    boost: { 'Santa Claus': 6, 'Tooth Fairy': 2, 'Easter Bunny': 4, 'Leprechaun': 4, 'Rudolph the Red-Nosed Reindeer': 4, 'Cupid': 2, 'Mrs. Claus': 2, 'Bogeyman': 1.5 },
  },
  'manga-characters': {
    add: [
      T('Kyojuro Rengoku', ['Rengoku']), T('Muzan Kibutsuji', ['Muzan']), T('Roy Mustang', ['Mustang']), N('Hisoka', 'List of Hunter × Hunter characters', ['Hisoka Morow', 'Hisoka Morrow'], 0.05), T('Kurapika'),
      T('Rukia Kuchiki', ['Rukia']), T('Sōsuke Aizen', ['Aizen', 'Sosuke Aizen']), T('Sesshomaru'), T('Ranma Saotome', ['Ranma']),
      N('Black Jack', 'Black Jack (manga)'), N('Conan Edogawa', 'Conan Edogawa', ['Detective Conan']), T('Arsène Lupin III', ['Lupin III', 'Lupin']),
      T('Kenshiro'), N('Griffith', 'Griffith (Berserk)'), T('Dio Brando', ['Dio']), T('Giorno Giovanna', ['Giorno']), T('Josuke Higashikata', ['Josuke']),
      T('Erza Scarlet', ['Erza']), T('Shoyo Hinata', ['Hinata Shoyo']), N('Tobio Kageyama', 'List of Haikyu!! characters', ['Kageyama'], 0.05), T('Senku Ishigami', ['Senku']),
      N('Thorfinn', 'Thorfinn (Vinland Saga)'), N('Mob', 'Shigeo Kageyama', ['Shigeo Kageyama']), N('Kaneda', 'Shotaro Kaneda', ['Shotaro Kaneda', 'Shōtarō Kaneda']),
      T('Tetsuo Shima', ['Tetsuo']), T('Franky (One Piece)', ['Franky']), T('Brook (One Piece)', ['Brook']), T('Jinbe'),
      N('Whitebeard', 'Edward Newgate', ['Edward Newgate']), N('Blackbeard', 'Marshall D. Teach', ['Marshall D. Teach']), T('Buggy (One Piece)', ['Buggy', 'Buggy the Clown']),
      T('Boa Hancock'), T('Trafalgar D. Water Law', ['Trafalgar Law', 'Law']), T('Tsunade'), T('Madara Uchiha', ['Madara']), T('Obito Uchiha', ['Obito', 'Tobi']),
      N('Pain', 'Pain (Naruto)', ['Nagato']), T('Minato Namikaze', ['Minato']), T('Rock Lee'), T('Shikamaru Nara', ['Shikamaru']), T('Neji Hyuga', ['Neji']),
      T('Boruto Uzumaki', ['Boruto']), N('Goten', 'Goten'), N('Master Roshi', 'Master Roshi', ['Roshi']), T('Yusuke Urameshi', ['Yusuke']),
      T('Sailor Mercury'), N('Tuxedo Mask', 'Mamoru Chiba', ['Mamoru Chiba']), T('Rei Ayanami'), T('Asuka Langley Soryu', ['Asuka']),
      T('Gintoki Sakata', ['Gintoki']), T('Mitsuri Kanroji', ['Mitsuri']), T('Shinobu Kocho', ['Shinobu']), T('Giyu Tomioka', ['Giyu']), T('Tengen Uzui', ['Tengen']),
      T('Nobara Kugisaki', ['Nobara']), T('Toji Fushiguro', ['Toji']), T('Suguru Geto', ['Geto']), T('Maki Zenin', ['Maki']), T('Yuta Okkotsu', ['Yuta']),
      T('Erwin Smith', ['Erwin']), T('Reiner Braun', ['Reiner']), T('Annie Leonhart', ['Annie']), T('Historia Reiss', ['Historia', 'Krista Lenz']),
      N('Hange Zoë', 'List of Attack on Titan characters', ['Hange', 'Hanji', 'Hange Zoe'], 0.5), T('Zeke Yeager', ['Zeke']),
    ],
    boost: { 'Goku': 6, 'Monkey D. Luffy': 2, 'Light Yagami': 3, 'L': 2, 'Eren Yeager': 3, 'Levi Ackerman': 3, 'Tanjiro Kamado': 3, 'Satoru Gojo': 3, 'Izuku Midoriya': 3,
      'Sailor Moon': 3, 'Ichigo Kurosaki': 2, 'Edward Elric': 3, 'Doraemon': 2 },
  },
  'book-animals': {
    add: [
      T('Winnie-the-Pooh', ['Pooh', 'Pooh Bear', 'Winnie the Pooh'], 3), T('Tigger', [], 2), N('Piglet', 'Piglet (Winnie-the-Pooh)', [], 2), T('Eeyore', [], 2),
      N('Kanga', 'Kanga (Winnie-the-Pooh)', ['Kanga and Roo']), N('Roo', 'Roo (Winnie-the-Pooh)'), N('Owl', 'Owl (Winnie-the-Pooh)'), N('Rabbit', 'Rabbit (Winnie-the-Pooh)'),
      N('Templeton', "Charlotte's Web", ['Templeton the Rat'], 0.03), T('Aslan', [], 2), T('Reepicheep'), T('Lassie'), N('Old Yeller', 'Old Yeller', [], 0.5),
      N('Bambi', 'Bambi, a Life in the Woods', [], 0.5), N('Fantastic Mr Fox', 'Fantastic Mr Fox', ['Mr Fox', 'Mr. Fox', 'Fantastic Mr. Fox']),
      N('Ratty', 'Ratty', ['Water Rat', 'Rat']), N('Mr. Toad', 'Mr. Toad', ['Toad']), T('The Tiger Who Came to Tea', ['Tiger Who Came to Tea']),
      N('The Pigeon', "Don't Let the Pigeon Drive the Bus!", ['Pigeon']), N('Elephant and Piggie', 'Elephant and Piggie', ['Gerald', 'Piggie', 'Gerald and Piggie']),
      N('Olivia', 'Olivia (book)', ['Olivia the pig']), N('Franklin', 'Franklin (TV series)', ['Franklin the Turtle'], 0.3),
      N('Little Nutbrown Hare', 'Guess How Much I Love You', ['Big Nutbrown Hare', 'Nutbrown Hare'], 0.5), N('Brown Bear', 'Brown Bear, Brown Bear, What Do You See?', [], 0.5),
      T('Stellaluna'), T('The Cat in the Hat', ['Cat in the Hat']), T('Horton the Elephant', ['Horton']),
      N('The Three Little Pigs', 'The Three Little Pigs', ['Three Little Pigs']), T('Hank the Cowdog'), T('Bunnicula'), N('Mrs. Frisby', 'Mrs. Frisby', ['Mrs. Brisby', 'Mrs Brisby']),
      T("Mr. Popper's Penguins", ["Mr Popper's Penguins"]), T('Harry the Dirty Dog'), T('Make Way for Ducklings'),
      N('The Wild Things', 'Where the Wild Things Are', ['Wild Things'], 0.3),
    ],
    boost: { 'Winnie-the-Pooh': 150, 'Tigger': 30, 'Piglet': 25, 'Eeyore': 25, 'Aslan': 30, 'Bambi': 4, 'Peter Rabbit': 0.6, 'Clifford the Big Red Dog': 6, 'Charlotte A. Cavatica': 6, 'Wilbur': 15, 'Frog and Toad': 3, 'Corduroy': 2, 'Babe': 2 },
  },
  'chars-seuss': {
    add: [
      N('Sam-I-Am', 'Green Eggs and Ham', ['Sam I Am', 'Sam'], 0.4), T('The Lorax', ['Lorax'], 2), N('Once-ler', 'The Lorax', ['Onceler', 'The Once-ler'], 0.4),
      N('Yertle the Turtle', 'Yertle the Turtle and Other Stories', ['Yertle'], 0.5), N('The Sneetches', 'The Sneetches and Other Stories', ['Sneetches', 'Sneetch'], 0.5),
      N('Fox in Socks', 'Fox in Socks', ['Fox'], 0.5), N('Knox', 'Fox in Socks', ['Mr. Knox'], 0.1), N('Gertrude McFuzz', 'Yertle the Turtle and Other Stories', [], 0.05),
      N('Sylvester McMonkey McBean', 'The Sneetches and Other Stories', ['McMonkey McBean'], 0.1), N('Thidwick', 'Thidwick the Big-Hearted Moose', ['Thidwick the Big-Hearted Moose']),
      N('The Zax', 'The Sneetches and Other Stories', ['Zax', 'Zaxes'], 0.05), N('Sally', 'The Cat in the Hat', [], 0.1), N('Conrad', 'The Cat in the Hat', [], 0.05),
      N('Max', 'How the Grinch Stole Christmas!', ['Max the dog'], 0.1), N('JoJo', 'Horton Hears a Who!', ['Jo-Jo'], 0.1), N('The Mayor of Whoville', 'Horton Hears a Who!', ['Mayor of Whoville'], 0.1),
      N('Vlad Vladikoff', 'Horton Hears a Who!', [], 0.05), N('The Whos', 'Who (Dr. Seuss)', ['Whos', 'Who']), N('Marvin K. Mooney', 'Marvin K. Mooney Will You Please Go Now!', ['Marvin K Mooney']),
      N('Daisy-Head Mayzie', "Daisy-Head Mayzie", [], 0.3), N('Gerald McGrew', 'If I Ran the Zoo', [], 0.2), N('Marco', 'And to Think That I Saw It on Mulberry Street', [], 0.2),
      N('The Yooks', 'The Butter Battle Book', ['Yooks', 'Zooks', 'The Zooks'], 0.3), N('Mr. Brown', 'Mr. Brown Can Moo! Can You?', ['Mr Brown']),
      N('The Wickersham Brothers', 'Horton Hears a Who!', ['Wickersham Brothers'], 0.05), N('Martha May Whovier', 'How the Grinch Stole Christmas! (2000 film)', [], 0.05),
      N('Little Cat A', 'The Cat in the Hat Comes Back', ['Little Cats'], 0.2), N('Mrs. McCave', "Too Many Daves", ['Dave'], 0.2),
      N('Bar-ba-loots', 'The Lorax', ['Bar-ba-loot', 'Brown Bar-ba-loots'], 0.05), N('Swomee-Swans', 'The Lorax', [], 0.03), N('Humming-Fish', 'The Lorax', [], 0.03),
      N('Wocket', "There's a Wocket in My Pocket!", [], 0.2), N('Mayzie', 'Horton Hatches the Egg', ['Mayzie the bird', 'Mayzie Lazybird'], 0.3),
      N('Thing 1', 'The Cat in the Hat', ['Thing One'], 0.3), N('Thing 2', 'The Cat in the Hat', ['Thing Two'], 0.3), N('Cindy Lou Who', 'Cindy Lou Who'),
    ],
    boost: { 'The Cat in the Hat': 900, 'Grinch': 1.5, 'The Lorax': 0.4, 'Thing 1': 4, 'Thing 2': 4, 'Cindy Lou Who': 4 },
  },
  'shrek-chars': {
    add: [N('Rapunzel', 'Shrek the Third', [], 0.02), N('Sleeping Beauty', 'Shrek the Third', [], 0.02), N('Ogres', 'Shrek!', ['Ogre'], 0.02)],
  },
  'japanese-folklore': {
    add: [N('Bake-danuki', 'Bake-danuki', ['Tanuki']), N('Japanese dragon', 'Japanese dragon', ['Ryu', 'Ryū', 'Tatsu']), T('Raijin', ['Raiden']), N('Fūjin', 'Fūjin', ['Fujin']), T('Hyakume'), T('Dorotabō', ['Dorotabo']), T('Kawauso')],
    boost: { 'Yūrei': 6, 'Onryō': 3, 'Kodama': 3, 'Baku': 2, 'Shinigami': 2 },
  },
  'comic-strips': {
    add: [N('Peanuts', 'Peanuts', ['Charlie Brown', 'Snoopy']), N('Tarzan', 'Tarzan (comic strip)', [], 0.5), T('Agnes (comic strip)', ['Agnes']),
      T('Grand Avenue (comic strip)', ['Grand Avenue']), T('Speed Bump (comic strip)', ['Speed Bump']), T('Strange Brew (comic strip)', ['Strange Brew']),
      T('Bound and Gagged (comic strip)', ['Bound and Gagged']), N('WuMo', 'WuMo', ['Wumo'])],
    boost: { 'Blondie': 1.2, 'Popeye': 3, 'Dennis the Menace and Gnasher': 0.3 },
  },
  'chars-austen': {
    add: [
      N('Elizabeth Bennet', 'Elizabeth Bennet', ['Lizzy', 'Lizzie', 'Lizzy Bennet', 'Lizzie Bennet', 'Eliza Bennet']), N('Charles Bingley', 'Charles Bingley', ['Bingley']),
      N('Lady Catherine de Bourgh', 'Lady Catherine de Bourgh', ['Lady Catherine']), N('Frederick Wentworth', 'Frederick Wentworth', ['Captain Wentworth']),
      ...[['Harriet Smith', 'Emma (novel)'], ['Frank Churchill', 'Emma (novel)'], ['Jane Fairfax', 'Emma (novel)'], ['Mr. Elton', 'Emma (novel)', ['Mr Elton', 'Philip Elton']],
        ['Mrs. Elton', 'Emma (novel)', ['Mrs Elton', 'Augusta Elton']], ['Mrs. Weston', 'Emma (novel)', ['Mrs Weston', 'Miss Taylor', 'Anne Weston']], ['Robert Martin', 'Emma (novel)'],
        ['Sir Walter Elliot', 'Persuasion (novel)'], ['Elizabeth Elliot', 'Persuasion (novel)'], ['Mary Musgrove', 'Persuasion (novel)'], ['Louisa Musgrove', 'Persuasion (novel)'],
        ['Henrietta Musgrove', 'Persuasion (novel)'], ['Charles Musgrove', 'Persuasion (novel)'], ['William Elliot', 'Persuasion (novel)', ['Mr Elliot', 'Mr. Elliot']],
        ['Lady Russell', 'Persuasion (novel)'], ['Mrs. Clay', 'Persuasion (novel)', ['Mrs Clay', 'Penelope Clay']], ['Admiral Croft', 'Persuasion (novel)'],
        ['Mrs. Croft', 'Persuasion (novel)', ['Mrs Croft', 'Sophia Croft']], ['Captain Benwick', 'Persuasion (novel)'], ['Captain Harville', 'Persuasion (novel)'],
        ['Mrs. Smith', 'Persuasion (novel)', ['Mrs Smith']], ['Margaret Dashwood', 'Sense and Sensibility'], ['Mrs. Dashwood', 'Sense and Sensibility', ['Mrs Dashwood']],
        ['Robert Ferrars', 'Sense and Sensibility'], ['Lucy Steele', 'Sense and Sensibility'], ['Anne Steele', 'Sense and Sensibility', ['Nancy Steele']],
        ['Fanny Dashwood', 'Sense and Sensibility'], ['John Dashwood', 'Sense and Sensibility'], ['Mrs. Jennings', 'Sense and Sensibility', ['Mrs Jennings']],
        ['Sir John Middleton', 'Sense and Sensibility'], ['Lady Middleton', 'Sense and Sensibility'], ['Mrs. Ferrars', 'Sense and Sensibility', ['Mrs Ferrars']],
        ['Sir Thomas Bertram', 'Mansfield Park'], ['Lady Bertram', 'Mansfield Park'], ['Mrs. Norris', 'Mansfield Park', ['Mrs Norris', 'Aunt Norris']],
        ['Julia Bertram', 'Mansfield Park'], ['William Price', 'Mansfield Park'], ['Eleanor Tilney', 'Northanger Abbey'], ['General Tilney', 'Northanger Abbey'],
        ['Frederick Tilney', 'Northanger Abbey', ['Captain Tilney']], ['Isabella Thorpe', 'Northanger Abbey'], ['John Thorpe', 'Northanger Abbey'], ['James Morland', 'Northanger Abbey'],
        ['Mrs. Allen', 'Northanger Abbey', ['Mrs Allen']], ['Mr. Allen', 'Northanger Abbey', ['Mr Allen']], ['Lady Susan Vernon', 'Lady Susan', ['Lady Susan']],
        ['Frederica Vernon', 'Lady Susan'], ['Charlotte Heywood', 'Sanditon'], ['Sidney Parker', 'Sanditon'], ['Tom Parker', 'Sanditon'], ['Lady Denham', 'Sanditon'],
        ['Emma Watson', 'The Watsons']].map(([n, t, a]) => N(n, t, a || [], 0.01)),
    ],
    boost: { 'Jane Bennet': 500, 'Lydia Bennet': 440, 'Mrs Bennet': 30000, 'Mr Bennet': 6, 'Charles Bingley': 3.5, 'Mary Bennet': 12000, 'Catherine Bennet': 10000,
      'Caroline Bingley': 15000, 'Charlotte Lucas': 15000, 'Georgiana Darcy': 10000 },   // no pages of their own: these set their popularity
  },
  'kinds-ships': {
    add: [
      N('Jolly Roger', 'Captain Hook', ['The Jolly Roger'], 0.05), N('Hispaniola', 'Treasure Island', ['The Hispaniola'], 0.02), N('Heart of Gold', 'Technology in The Hitchhiker\'s Guide to the Galaxy', [], 0.3),
      N('Rocinante', 'The Expanse (novel series)', ['The Rocinante', 'Roci'], 0.05), N('Normandy', 'Normandy (Mass Effect)', ['SSV Normandy', 'Normandy SR-2']),
      N('Event Horizon', 'Event Horizon (film)', [], 0.1), N('Planet Express Ship', 'Planet Express Ship', ['Planet Express']), N('Red Dwarf', 'Red Dwarf', ['The Red Dwarf'], 0.05),
      N('Liberator', 'Liberator (Blake\'s 7)', []), N('Sulaco', 'Aliens (film)', ['USS Sulaco'], 0.02), N('Hermes', 'The Martian (Weir novel)', [], 0.02),
      N('Endurance', 'Interstellar (film)', [], 0.01), N('Axiom', 'WALL-E', ['The Axiom'], 0.01), N('Bebop', 'Cowboy Bebop', ['The Bebop'], 0.02),
      N('Arcadia', 'Captain Harlock', [], 0.02), N('Space Battleship Yamato', 'Space Battleship Yamato', ['Yamato'], 0.3), N('X-wing', 'X-wing fighter', ['X-wing fighter', 'X wing']),
      N('Razor Crest', 'The Mandalorian', ['The Razor Crest'], 0.02), N('Ghost', 'Star Wars Rebels', ['The Ghost'], 0.01), N('Interceptor', 'Pirates of the Caribbean: The Curse of the Black Pearl', ['HMS Interceptor'], 0.005),
      N('Orca', 'Jaws (film)', ['The Orca'], 0.01), N('Swordfish II', 'Cowboy Bebop', [], 0.005), N('Thunderbird 2', 'Thunderbirds (TV series)', ['Thunderbird 1', 'Thunderbird 3'], 0.05),
      N('Ebon Hawk', 'Star Wars: Knights of the Old Republic', [], 0.005), N('Pillar of Autumn', 'Halo: Combat Evolved', ['The Pillar of Autumn'], 0.01),
      N('Leonov', '2010: Odyssey Two', ['Alexei Leonov'], 0.02), N('Starbug', 'Red Dwarf', [], 0.005), N('Rama', 'Rendezvous with Rama', [], 0.05),
      N('Black Freighter', 'Tales of the Black Freighter', ['The Black Freighter']), N('Patna', 'Lord Jim', ['SS Patna'], 0.05),
    ],
    boost: { 'Millennium Falcon': 5, 'USS Enterprise': 6, 'Death Star': 2, 'TARDIS': 8, 'Serenity': 3, 'Battlestar Galactica': 4, 'Generation ship': 0.1, 'Sleeper ship': 0.1 },
  },
  'disney-live-action-remakes': {
    boost: { 'The Lion King': 10, 'Aladdin': 6, 'Beauty and the Beast': 6, 'The Little Mermaid': 6, 'The Jungle Book': 3, 'Cinderella': 2, 'Mulan': 3, 'Lilo & Stitch': 8,
      'Snow White': 3, '101 Dalmatians': 0.3, '102 Dalmatians': 0.4, 'Alice Through the Looking Glass': 0.5, 'Maleficent - Mistress of Evil': 0.6 },
  },
  'cryptids': {
    add: [T('Skinwalker'), T('Tatzelwurm'), N('Momo', 'Momo the Monster', ['Missouri Monster']), T('Van Meter visitor'), T('Batsquatch'), T('Emela-ntouka'),
      T('Ahool'), T('Spring-heeled Jack', ['Spring Heeled Jack']), T('Black Shuck'), T('Wampus cat'), T('Mngwa'), N('Cadborosaurus', 'Cadborosaurus', ['Caddy']),
      T('Morgawr'), T('Beast of Exmoor'), N('Hopkinsville Goblins', 'Kelly–Hopkinsville encounter', ['Kelly-Hopkinsville goblins', 'Hopkinsville goblin']),
      N('Fresno nightcrawler', 'Fresno nightcrawler', ['Fresno nightcrawlers', 'Nightcrawlers'])],
    boost: { 'Kraken': 5, 'Wendigo': 4, 'Thunderbird': 2, 'Skinwalker': 2, 'Jackalope': 2, 'Megalodon': 2 },
  },
  'scifi-books': {
    add: [N('Nineteen Eighty-Four', 'Nineteen Eighty-Four', ['1984', 'Nineteen Eighty Four', 'Nineteen-Eighty Four']),
      N('Frankenstein, or, The Modern Prometheus', 'Frankenstein', ['Frankenstein']),
      N("The Hitchhiker's Guide to the Galaxy", "The Hitchhiker's Guide to the Galaxy", ["Hitchhiker's Guide", "Hitchhikers Guide to the Galaxy"]),
      N('Project Hail Mary', 'Project Hail Mary', ['Hail Mary'])],
    boost: { 'Nineteen Eighty-Four': 8, 'Dune': 8, 'Frankenstein, or, The Modern Prometheus': 6, 'Brave New World': 4, 'Fahrenheit 451': 5, 'The War of the Worlds': 3,
      'The Time Machine': 4, "The Hitchhiker's Guide to the Galaxy": 8, "Ender's Game": 4, 'Foundation': 4, 'I, Robot': 3, 'The Martian': 4, 'Ready Player One': 3,
      'Sunrise on the Reaping': 0.08, 'The Ballad of Songbirds and Snakes': 0.15, 'Mockingjay': 0.5, 'Catching Fire': 0.5, 'The Feeling of Power': 0.1,
      'I Have No Mouth, and I Must Scream': 0.4, 'All Tomorrows': 0.3 },
  },
};
