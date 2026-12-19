/* BOOKNILLION — prompt pool.
 *
 * Each prompt has a curated "crowd" list: Name|alias|alias:pct
 * where pct is the (simulated) share of readers who gave that answer.
 * Answers that aren't on the list are looked up live:
 *   kind 'book' → Open Library search (popularity = reading-log count)
 *   kind 'wiki' → Wikipedia (popularity = monthly page views)
 * and must pass the prompt's check to count.
 */
(function () {
  const COLORS = /\b(red|orange|yellow|green|blue|indigo|violet|purple|pink|black|white|grey|gray|brown|gold|golden|silver|scarlet|crimson|amber|azure|ivory|ebony|emerald|ruby|sapphire|turquoise|teal|lavender|maroon|vermilion|saffron|jade|copper|bronze|rose|rainbow|colou?r)/i;
  const ANIMALS = /(cat|dog|horse|mouse|mice|rat|rabbit|hare|fox|wolf|wolves|bear|lion|tiger|leopard|panther|elephant|whale|shark|fish|bird|owl|eagle|hawk|crow|raven|swan|goose|duck|hen|chicken|rooster|pig|cow|bull|ox|sheep|lamb|goat|deer|stag|monkey|ape|gorilla|snake|serpent|dragon|frog|toad|turtle|tortoise|spider|bee|butterfly|caterpillar|ant|beetle|bat|badger|otter|mole|hedgehog|squirrel|lizard|crocodile|alligator|camel|zebra|giraffe|hippo|rhino|kangaroo|koala|penguin|parrot|dove|pigeon|sparrow|finch|mockingbird|cuckoo|lark|nightingale|seagull|gull|heron|crane|stork|crawdad|crab|lobster|octopus|squid|seal|walrus|dolphin|unicorn|griffin|phoenix|moose|bison|buffalo|donkey|mule|pony|stallion|mare|kitten|puppy|hound|jaguar|lynx|cheetah|hyena|jackal|mockingjay|animal|beast|dodo|vulture|magpie|wren|robin|jay)/i;
  const NUMBERS = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|first|second|third|fourth|fifth|half|double|twice)\b/i;
  const WOMEN = /\b(girl|girls|woman|women|lady|ladies|wife|wives|daughter|daughters|sister|sisters|mother|mothers|queen|princess|witch|witches|bride|maid|handmaid|mistress|madame|mrs|miss|duchess|heroine)/i;

  // books with no subjects on record get the benefit of the doubt
  const subj = (re) => (d) => !d.subject || !d.subject.length || re.test(d.subject.join(' | '));
  const title = (re) => (d) => re.test(d.title || '');
  const author = (re) => (d) => re.test((d.author_name || []).join(' | '));

  window.PROMPTS = [
    {
      q: 'Name a book that was turned into a movie',
      kind: 'wiki', hint: 'novel film',
      re: /(novel|book|novella|memoir|story|stories)[^.]*(film|movie|adapt)|(film|movie|adapt)[^.]*(novel|book|novella|memoir)/i,
      a: `Harry Potter|harry potter and the philosophers stone|harry potter and the sorcerers stone:14; The Lord of the Rings|lotr|fellowship of the ring|the fellowship of the ring:9; The Hunger Games:8; Pride and Prejudice:6; Twilight:5; The Great Gatsby|gatsby:5; Gone Girl:3; Little Women:3; The Hobbit:3; Jurassic Park:3; To Kill a Mockingbird:2.5; Dune:2.5; The Fault in Our Stars:2.5; Fight Club:2; The Notebook:2; Alice in Wonderland|alices adventures in wonderland:2; Charlie and the Chocolate Factory:2; The Wizard of Oz|the wonderful wizard of oz:1.5; The Shining:1.5; Holes:1.2; Forrest Gump:1; Matilda:1; The Princess Bride:1; Life of Pi:1; The Martian:1; Frankenstein:1; Coraline:0.8; Dracula:0.8; The Godfather:0.8; Jaws:0.6; Howl's Moving Castle:0.6; Atonement:0.6; Rita Hayworth and Shawshank Redemption|shawshank redemption|the shawshank redemption:0.6; Mary Poppins:0.5; Bridget Jones's Diary:0.5; Stardust:0.4; Fantastic Mr Fox:0.4; The NeverEnding Story|the never ending story:0.4; Jumanji:0.4; Never Let Me Go:0.3; Annihilation:0.3; Room:0.3; The Prestige:0.3; The Remains of the Day:0.25; Brooklyn:0.2; Shrek!|shrek:0.2; The Invention of Hugo Cabret|hugo:0.15; Starship Troopers:0.12; Logan's Run:0.06; Picnic at Hanging Rock:0.06`
    },
    {
      q: 'Name a book with a colour in its title',
      kind: 'book', check: title(COLORS),
      a: `The Color Purple|the colour purple:20; Anne of Green Gables:12; Black Beauty:8; The Scarlet Letter:8; Green Eggs and Ham:7; A Clockwork Orange:6; Fifty Shades of Grey|fifty shades of gray:6; White Fang:5; The Picture of Dorian Gray:4; Red Rising:4; Red, White & Royal Blue|red white and royal blue:3; Brown Bear, Brown Bear, What Do You See?|brown bear brown bear:3; The Green Mile:2.5; The Red Badge of Courage:1.5; The Golden Compass:1.5; Orange Is the New Black:1; The Woman in White:0.8; The Yellow Wallpaper:0.8; The Red Tent:0.6; Purple Hibiscus:0.6; The Silver Chair:0.6; The Blue Castle:0.5; The Black Cauldron:0.4; White Teeth:0.4; Goldfinger:0.3; The Grey King:0.1; Blue Like Jazz:0.1; The Black Arrow:0.08; The Yellow Birds:0.06; The Blue Flower:0.04`
    },
    {
      q: 'Name a fictional detective',
      kind: 'wiki', hint: 'fictional detective',
      re: /detective|investigator|sleuth|inspector|private eye/i,
      a: `Sherlock Holmes|sherlock|holmes:40; Hercule Poirot|poirot:15; Miss Marple|jane marple:7; Nancy Drew:7; The Hardy Boys|hardy boys:2; Jack Reacher:1.5; Philip Marlowe:1.2; Sam Spade:1; Cormoran Strike:1; Enola Holmes:1; Encyclopedia Brown:1; Lisbeth Salander:0.8; Inspector Clouseau:0.8; Benoit Blanc:0.6; Inspector Morse|morse:0.6; Columbo:0.6; Father Brown:0.5; Alex Cross:0.5; Batman:0.5; Precious Ramotswe|mma ramotswe:0.4; Harry Bosch:0.4; Lord Peter Wimsey|peter wimsey:0.3; C. Auguste Dupin|auguste dupin|dupin:0.3; Veronica Mars:0.3; Nero Wolfe:0.2; Maigret|jules maigret:0.2; Harriet the Spy:0.2; Inspector Rebus|john rebus:0.15; Flavia de Luce:0.15; Dirk Gently:0.15; Jackson Brodie:0.1; Kinsey Millhone:0.1; Brother Cadfael|cadfael:0.08; Adam Dalgliesh:0.07; Easy Rawlins:0.06; Hamish Macbeth:0.05; Judge Dee:0.03`
    },
    {
      q: 'Name a book with an animal in its title',
      kind: 'book', check: title(ANIMALS),
      a: `To Kill a Mockingbird:18; The Lion, the Witch and the Wardrobe|the lion the witch and the wardrobe:9; The Very Hungry Caterpillar:9; Of Mice and Men:8; The Cat in the Hat:8; Animal Farm:6; The Girl with the Dragon Tattoo:4; One Flew Over the Cuckoo's Nest:4; Fantastic Mr Fox:3; Where the Crawdads Sing:3; The Silence of the Lambs:3; The Tiger Who Came to Tea:2; The Goldfinch:2; I Know Why the Caged Bird Sings:2; Mockingjay:2; Brown Bear, Brown Bear, What Do You See?|brown bear brown bear:2; Fox in Socks:1; The Wolf of Wall Street:1; A Bear Called Paddington:1; Jonathan Livingston Seagull:0.5; Steppenwolf:0.4; Rabbit, Run|rabbit run:0.3; The Elephant Man:0.3; The Snow Goose:0.2; The Owl Service:0.1; The Spider and the Fly:0.1; The Hare with Amber Eyes:0.08; The Dog of the South:0.03`
    },
    {
      q: 'Name a villain from a book',
      kind: 'wiki', hint: 'fictional villain',
      re: /villain|antagonist|fictional character|character in/i,
      a: `Lord Voldemort|voldemort|tom riddle|he who must not be named:25; Sauron:6; Count Dracula|dracula:5; Dolores Umbridge|umbridge:5; Count Olaf:4; Captain Hook:3.5; The White Witch|jadis:3; Professor Moriarty|moriarty|james moriarty:3; President Snow|coriolanus snow:3; Pennywise|it:2.5; Miss Trunchbull|agatha trunchbull|trunchbull:2.5; Hannibal Lecter:2; Cruella de Vil|cruella:2; The Queen of Hearts|queen of hearts:2; Bellatrix Lestrange|bellatrix:2; Iago:1.5; Smaug:1.5; Big Brother:1; Draco Malfoy|draco:1; Mr Hyde|edward hyde:1; Patrick Bateman:1; Annie Wilkes:0.8; Saruman:0.8; Amy Dunne:0.8; Long John Silver:0.6; Frankenstein's Monster|frankensteins monster:0.6; Nurse Ratched:0.6; The Grand High Witch:0.6; Heathcliff:0.6; Captain Ahab|ahab:0.5; The Other Mother|the beldam:0.5; Fagin:0.4; Mrs Danvers:0.4; Bill Sikes:0.3; Randall Flagg:0.3; Uriah Heep:0.2; Mrs Coulter|marisa coulter:0.2; Judge Holden:0.15; Madame Defarge:0.15; Milady de Winter:0.15; Alec d'Urberville:0.08; Count Fosco:0.05`
    },
    {
      q: 'Name a children\u2019s author',
      kind: 'wiki', hint: 'children\u2019s author',
      re: /writer|author|novelist|poet|illustrator/i,
      a: `Roald Dahl:30; Dr. Seuss|dr seuss|theodor geisel:15; J.K. Rowling|jk rowling|j k rowling:10; Beatrix Potter:4; Lewis Carroll:3; C.S. Lewis|cs lewis|c s lewis:3; Judy Blume:2.5; Enid Blyton:2.5; Eric Carle:2; Jacqueline Wilson:1.5; A.A. Milne|aa milne|a a milne:1.5; Shel Silverstein:1.5; Rick Riordan:1.5; Julia Donaldson:1.5; Maurice Sendak:1.2; Beverly Cleary:1; E.B. White|eb white|e b white:1; Jeff Kinney:1; Mo Willems:0.8; Lemony Snicket|daniel handler:0.8; Dav Pilkey:0.8; Kate DiCamillo:0.6; Michael Morpurgo:0.6; Lois Lowry:0.6; Astrid Lindgren:0.4; Philip Pullman:0.4; Neil Gaiman:0.4; Louis Sachar:0.4; Madeleine L'Engle:0.4; Cressida Cowell:0.3; Tove Jansson:0.2; Arnold Lobel:0.2; Quentin Blake:0.2; Diana Wynne Jones:0.15; Oliver Jeffers:0.1; E. Nesbit|e nesbit|edith nesbit:0.08; Joan Aiken:0.04; Tomi Ungerer:0.03`
    },
    {
      q: 'Name a Stephen King book',
      kind: 'book', check: author(/stephen king|richard bachman/i),
      a: `It:25; The Shining:18; Carrie:8; Misery:7; Pet Sematary:6; The Stand:5; The Green Mile:3; 'Salem's Lot|salems lot:2.5; Cujo:2; 11/22/63|112263:2; The Dark Tower|the gunslinger:2; Christine:1.5; Doctor Sleep:1; Under the Dome:1; Firestarter:0.8; The Body|stand by me:0.6; Rita Hayworth and Shawshank Redemption|shawshank redemption|the shawshank redemption:0.6; Gerald's Game:0.5; The Institute:0.5; The Mist:0.5; The Long Walk:0.4; Needful Things:0.3; Fairy Tale:0.3; The Outsider:0.3; Mr. Mercedes|mr mercedes:0.3; Dolores Claiborne:0.25; Billy Summers:0.2; Holly:0.2; Thinner:0.2; Duma Key:0.15; The Talisman:0.15; Joyland:0.15; Bag of Bones:0.15; Lisey's Story:0.1; Insomnia:0.1; Revival:0.1; Cell:0.1; Rose Madder:0.05; From a Buick 8:0.03; Blaze:0.03`
    },
    {
      q: 'Name a Jane Austen character',
      kind: 'wiki', hint: 'Jane Austen character',
      re: /austen|pride and prejudice|sense and sensibility|mansfield park|northanger|persuasion|emma/i,
      a: `Elizabeth Bennet|lizzy bennet|lizzie bennet|elizabeth:30; Mr Darcy|darcy|fitzwilliam darcy:25; Emma Woodhouse|emma:6; Mr Knightley|knightley:3; Jane Bennet:2.5; Mr Bingley|bingley|charles bingley:2; Lydia Bennet:2; Mrs Bennet:2; Mr Collins|william collins:2; Anne Elliot:1.5; Captain Wentworth|frederick wentworth:1.5; Marianne Dashwood:1.5; Mr Wickham|wickham|george wickham:1.5; Elinor Dashwood:1.2; Lady Catherine de Bourgh|lady catherine:1; Mr Bennet:1; Colonel Brandon:0.6; Mary Bennet:0.6; Willoughby|john willoughby:0.6; Caroline Bingley:0.6; Catherine Morland:0.5; Fanny Price:0.5; Edward Ferrars:0.5; Charlotte Lucas:0.5; Henry Tilney:0.3; Harriet Smith:0.3; Kitty Bennet:0.3; Georgiana Darcy:0.3; Mr Woodhouse:0.2; Mr Elton:0.2; Frank Churchill:0.15; Miss Bates:0.15; Edmund Bertram:0.1; Jane Fairfax:0.1; Lucy Steele:0.08; Isabella Thorpe:0.06; Mary Crawford:0.06; Mrs Norris:0.05; Mrs Jennings:0.05; Lady Susan:0.04; Sir Walter Elliot:0.04; John Thorpe:0.03`
    },
    {
      q: 'Name a classic novel written before 1900',
      kind: 'book', check: (d) => d.first_publish_year && d.first_publish_year < 1900,
      a: `Pride and Prejudice:15; Frankenstein:7; Jane Eyre:6; Wuthering Heights:6; Moby-Dick|moby dick:5; Dracula:5; Great Expectations:4; Little Women:4; A Tale of Two Cities:3; Crime and Punishment:3; Les Misérables|les miserables:3; The Picture of Dorian Gray:3; Anna Karenina:2.5; War and Peace:2.5; Alice's Adventures in Wonderland|alice in wonderland:2.5; Don Quixote:2; The Count of Monte Cristo:2; Oliver Twist:2; The Scarlet Letter:1.5; Adventures of Huckleberry Finn|huckleberry finn:1.5; Emma:1; Middlemarch:1; Madame Bovary:1; Treasure Island:1; Tess of the d'Urbervilles|tess:0.8; The Brothers Karamazov:0.8; Gulliver's Travels:0.8; Robinson Crusoe:0.8; Vanity Fair:0.4; North and South:0.4; Bleak House:0.3; Far from the Madding Crowd:0.3; The Tenant of Wildfell Hall:0.3; The Woman in White:0.2; Silas Marner:0.2; Ivanhoe:0.15; The Moonstone:0.1; Tristram Shandy:0.06; Germinal:0.05; Evelina:0.03; Oblomov:0.03; Effi Briest:0.03`
    },
    {
      q: 'Name a book with a number in its title',
      kind: 'book', check: title(NUMBERS),
      a: `Nineteen Eighty-Four|1984|nineteen eighty four:30; Fahrenheit 451:12; Catch-22|catch 22:8; The Seven Husbands of Evelyn Hugo:5; Twenty Thousand Leagues Under the Sea|20000 leagues under the sea:4; Around the World in Eighty Days|around the world in 80 days:4; A Tale of Two Cities:4; Slaughterhouse-Five|slaughterhouse five:3; One Hundred Years of Solitude:3; Thirteen Reasons Why|13 reasons why:2; 11/22/63|112263:1.5; The Five People You Meet in Heaven:1.5; 2001: A Space Odyssey|2001 a space odyssey:1.5; The Three Musketeers:1.5; Fifty Shades of Grey:1.5; A Thousand Splendid Suns:1.2; The Hundred and One Dalmatians|101 dalmatians:1; Station Eleven:1; The Two Towers:1; 1Q84:0.6; The Seven Deaths of Evelyn Hardcastle|the 7 12 deaths of evelyn hardcastle:0.6; The Thirty-Nine Steps|the 39 steps:0.5; The Famous Five:0.5; The Sign of the Four|the sign of four:0.4; Three Men in a Boat:0.4; Nineteen Minutes:0.4; Five Children and It:0.3; The 100:0.3; Cheaper by the Dozen:0.2; 2666:0.15; Seven Pillars of Wisdom:0.1`
    },
    {
      q: 'Name a fantasy book or series',
      kind: 'book', check: subj(/fantas|magic|wizard|dragon/i),
      a: `Harry Potter:25; The Lord of the Rings|lotr:18; A Game of Thrones|game of thrones|a song of ice and fire:7; The Hobbit:6; The Chronicles of Narnia|narnia:5; Percy Jackson|percy jackson and the olympians|the lightning thief:3; A Court of Thorns and Roses|acotar:3; Fourth Wing:2.5; Mistborn:2; The Name of the Wind:2; Eragon:2; His Dark Materials|northern lights|the golden compass:1.5; The Wheel of Time|the eye of the world:1.5; Discworld:1.2; The Way of Kings|the stormlight archive:1; Throne of Glass:1; Six of Crows:1; Shadow and Bone:0.8; Circe:0.8; A Wizard of Earthsea|earthsea:0.6; Howl's Moving Castle:0.6; The Night Circus:0.6; The Priory of the Orange Tree:0.4; Redwall:0.4; American Gods:0.4; Jonathan Strange & Mr Norrell|jonathan strange and mr norrell:0.3; The Last Unicorn:0.3; Piranesi:0.3; Uprooted:0.3; Stardust:0.3; Malazan|gardens of the moon:0.2; Sabriel:0.15; Elantris:0.15; The Dark Is Rising:0.15; The Black Company:0.08; Gormenghast|titus groan:0.06; The Worm Ouroboros:0.02; Lud-in-the-Mist|lud in the mist:0.012`
    },
    {
      q: 'Name an animal character from a book',
      kind: 'wiki', hint: 'fictional animal character',
      re: /fictional|character/i,
      a: `Winnie-the-Pooh|winnie the pooh|pooh|pooh bear:15; Peter Rabbit:8; Charlotte|charlotte the spider:6; Aslan:6; Paddington Bear|paddington:6; The Cheshire Cat|cheshire cat:4; The White Rabbit|white rabbit:2; Wilbur:2; Hedwig:2; Tigger:2; Eeyore:2; Black Beauty:1.5; Mr Toad|toad of toad hall:1.5; Fantastic Mr Fox|mr fox:1.5; Piglet:1.5; Clifford|clifford the big red dog:1.5; The Gruffalo|gruffalo:1.5; White Fang:1; Shere Khan:1; Baloo:1; Napoleon:1; Stuart Little:1; Smaug:1; Buck:0.8; Bagheera:0.8; Hazel:0.6; Puss in Boots:0.6; Ratty|water rat:0.5; Crookshanks:0.5; Moby Dick:0.5; Mole:0.4; Boxer:0.4; Snowball:0.4; Fawkes:0.3; Reepicheep:0.3; Despereaux:0.3; Fiver:0.3; Toothless:0.3; Bigwig:0.2; Iorek Byrnison:0.2; Pantalaimon:0.15; Mrs Frisby:0.1; Martin the Warrior:0.08; Greyfriars Bobby:0.05; Tarka the Otter|tarka:0.03`
    },
    {
      q: 'Name a dystopian novel',
      kind: 'book', check: subj(/dystop|totalitarian|utopia|post.?apocalyp|science fiction/i),
      a: `Nineteen Eighty-Four|1984:25; The Hunger Games:15; Brave New World:8; The Handmaid's Tale:8; Fahrenheit 451:7; Divergent:4; The Giver:4; The Maze Runner:2; A Clockwork Orange:1.5; The Road:1.5; Lord of the Flies:1; Never Let Me Go:1; Mockingjay:1; Ready Player One:0.8; Station Eleven:0.6; Uglies:0.6; Red Rising:0.6; Parable of the Sower:0.5; The Children of Men:0.4; Scythe:0.4; Do Androids Dream of Electric Sheep?|do androids dream of electric sheep:0.4; We:0.3; Delirium:0.3; Oryx and Crake:0.3; Legend:0.3; The Power:0.3; Wool:0.3; Matched:0.2; Snow Crash:0.2; The Running Man:0.2; Klara and the Sun:0.15; The Machine Stops:0.05; The Drowned World:0.04; Riddley Walker:0.04; The Iron Heel:0.03; Shades of Grey:0.03; Swastika Night:0.015; Kallocain:0.012`
    },
    {
      q: 'Name a book that became a TV series',
      kind: 'wiki', hint: 'novel television series',
      re: /(television|tv series|miniseries|series)[^.]*(novel|book|based)|(novel|book)[^.]*(television|tv series|miniseries)/i,
      a: `A Game of Thrones|game of thrones:15; Bridgerton|the duke and i:8; Outlander:6; The Handmaid's Tale:6; The Witcher:4; Big Little Lies:3; Normal People:3; Shadow and Bone:2; Anne of Green Gables|anne with an e:2; Gossip Girl:2; The Vampire Diaries:2; Pretty Little Liars:2; Pride and Prejudice:1.5; Dexter|darkly dreaming dexter:1.5; Good Omens:1.5; The Queen's Gambit:1.5; Heartstopper:1.5; Shōgun|shogun:1; Sharp Objects:1; Little Fires Everywhere:1; Daisy Jones & the Six|daisy jones and the six:1; The Three-Body Problem|three body problem:0.8; The Haunting of Hill House:0.8; The Boys:0.8; Wolf Hall:0.6; Lessons in Chemistry:0.6; The Expanse|leviathan wakes:0.6; Slow Horses:0.6; Reacher:0.6; Station Eleven:0.4; Poldark:0.4; The Last Kingdom:0.4; Foundation:0.4; His Dark Materials:0.4; The Wheel of Time:0.4; The Night Manager:0.3; The Leftovers:0.3; Pachinko:0.3; Bosch:0.2; The Underground Railroad:0.2; Codename Villanelle|killing eve:0.15; A Gentleman in Moscow:0.15; Fleishman Is in Trouble:0.1; Fellow Travelers:0.1`
    },
    {
      q: 'Name a book with a girl or woman in the title',
      kind: 'book', check: title(WOMEN),
      a: `Gone Girl:18; The Girl with the Dragon Tattoo:12; Little Women:12; The Girl on the Train:8; The Handmaid's Tale:3; The Time Traveler's Wife:3; Mrs Dalloway|mrs. dalloway:2; Girl with a Pearl Earring:2; The Princess Bride:2; The Woman in White:1.5; The Queen's Gambit:1.5; The Witches:1.5; The Girl Who Played with Fire:1; Girl, Interrupted|girl interrupted:1; The Other Boleyn Girl:1; The Woman in the Window:1; Lady Chatterley's Lover:1; A Little Princess:1; The Girl Who Drank the Moon:0.5; Girl, Woman, Other|girl woman other:0.5; The Paris Wife:0.4; Daughter of Smoke & Bone|daughter of smoke and bone:0.4; The French Lieutenant's Woman:0.3; Women in Love:0.3; The Lady of Shalott:0.2; Mrs. Frisby and the Rats of NIMH|mrs frisby and the rats of nimh:0.2; Sister Carrie:0.1; The Daughter of Time:0.08; Lady Susan:0.06; The Daughters of Mars:0.02`
    },
    {
      q: 'Name a book that became an animated film',
      kind: 'wiki', hint: 'animated film based on book',
      re: /animat/i,
      a: `Alice in Wonderland|alices adventures in wonderland:10; The Jungle Book:8; Charlotte's Web:5; Winnie-the-Pooh|winnie the pooh:6; Peter Pan:6; Coraline:6; Howl's Moving Castle:5; How to Train Your Dragon:5; Fantastic Mr Fox:4; The Hundred and One Dalmatians|101 dalmatians:3; Pinocchio|the adventures of pinocchio:3; The Wild Robot:3; Watership Down:2; Bambi:2; Shrek!|shrek:2; How the Grinch Stole Christmas!|the grinch:2; Kiki's Delivery Service:1.5; The Little Prince:1.5; The Polar Express:1.5; Cloudy with a Chance of Meatballs:1.5; The Lorax:1.5; The Iron Man|the iron giant:1; Mrs. Frisby and the Rats of NIMH|the secret of nimh:1; Horton Hears a Who!|horton hears a who:1; The Hobbit:1; The Tale of Despereaux:0.8; The Borrowers|arrietty:0.8; The Snowman:0.6; The Gruffalo:0.6; The Last Unicorn:0.4; Persepolis:0.3; The Black Cauldron:0.3; The Rescuers:0.3; Animal Farm:0.2; When Marnie Was There:0.15; The Plague Dogs:0.06; The Little Broomstick|mary and the witchs flower:0.06; Tales from Earthsea:0.06; Earwig and the Witch:0.04`
    },
    {
      q: 'Name a romance novel',
      kind: 'book', check: subj(/romance|love stor|love|courtship|man-woman/i),
      a: `Pride and Prejudice:15; The Notebook:8; It Ends with Us:6; Me Before You:5; Twilight:4; Outlander:3; Fifty Shades of Grey:3; Jane Eyre:2; The Hating Game:2; Beach Read:2; Red, White & Royal Blue|red white and royal blue:2; People We Meet on Vacation:2; The Love Hypothesis:2; The Duke and I|bridgerton:2; Book Lovers:1.5; Normal People:1.5; Wuthering Heights:1.5; Gone with the Wind:1.5; Persuasion:1; The Kiss Quotient:0.8; Rebecca:0.8; The Flatshare:0.6; North and South:0.5; A Room with a View:0.5; The Thorn Birds:0.3; The Grand Sophy:0.06; Frederica:0.05; Lord of Scoundrels:0.05; Venetia:0.03; Flowers from the Storm:0.02; These Old Shades:0.02`
    },
    {
      q: 'Name a character from Alice in Wonderland',
      kind: 'wiki', hint: 'Alice in Wonderland character',
      re: /carroll|wonderland|looking.glass|jabberwocky|snark/i,
      a: `The Mad Hatter|mad hatter|hatter:20; The Cheshire Cat|cheshire cat:18; The Queen of Hearts|queen of hearts:15; The White Rabbit|white rabbit:12; Alice:6; The March Hare|march hare:5; The Caterpillar|caterpillar|absolem:5; The Dormouse|dormouse:3; Tweedledum and Tweedledee|tweedledum|tweedledee:3; The Jabberwock|jabberwock|jabberwocky:1.5; The Red Queen|red queen:1; The King of Hearts|king of hearts:1; The Knave of Hearts|knave of hearts:0.8; Humpty Dumpty:0.8; The Mock Turtle|mock turtle:0.6; The Dodo|dodo:0.6; The White Queen|white queen:0.6; The Duchess|duchess:0.5; The Gryphon|gryphon|griffin:0.4; The Walrus and the Carpenter|the walrus|walrus:0.4; Dinah:0.4; Bill the Lizard|bill:0.2; The White Knight|white knight:0.2; The Bandersnatch|bandersnatch:0.1; The Lion and the Unicorn:0.1; Tiger-lily|tiger lily:0.08; The Frog-Footman|frog footman:0.06; The Fish-Footman|fish footman:0.05; The Cook:0.05; Mary Ann:0.05; The Lory|lory:0.03; The Jubjub Bird|jubjub bird|jubjub:0.03; Hatta:0.02; The Borogoves|borogove|borogoves:0.02; Haigha:0.012`
    },
    {
      q: 'Name a science fiction novel',
      kind: 'book', check: subj(/science fiction|sci-fi|space|robot|time travel|extraterrestrial/i),
      a: `Dune:20; The Hitchhiker's Guide to the Galaxy|hitchhikers guide to the galaxy:8; Ender's Game:6; The Martian:5; Frankenstein:4; Project Hail Mary:4; Foundation:3; Nineteen Eighty-Four|1984:3; The Three-Body Problem|three body problem:3; Neuromancer:2; Do Androids Dream of Electric Sheep?|do androids dream of electric sheep:2; Brave New World:2; The War of the Worlds:2; The Time Machine:2; Ready Player One:2; Fahrenheit 451:1.5; The Left Hand of Darkness:1; Hyperion:1; Red Rising:1; A Wrinkle in Time:1; Snow Crash:0.8; Children of Time:0.6; Leviathan Wakes:0.6; Starship Troopers:0.5; Stranger in a Strange Land:0.4; Solaris:0.4; The Dispossessed:0.4; Rendezvous with Rama:0.4; Kindred:0.4; Contact:0.3; Childhood's End:0.3; Ancillary Justice:0.3; A Memory Called Empire:0.2; Blindsight:0.2; The Stars My Destination:0.1; Roadside Picnic:0.1; The Sparrow:0.1; Perdido Street Station:0.08; Dhalgren:0.03; Stand on Zanzibar:0.03; Engine Summer:0.012`
    },
    {
      q: 'Name a Shakespeare play',
      kind: 'wiki', hint: 'Shakespeare play',
      re: /shakespeare/i,
      a: `Romeo and Juliet:30; Hamlet:20; Macbeth:15; A Midsummer Night's Dream:7; Othello:5; King Lear:4; Julius Caesar:4; The Tempest:3; Twelfth Night:2.5; Much Ado About Nothing:2.5; The Merchant of Venice:2; The Taming of the Shrew:2; As You Like It:1; Richard III:1; Henry V:0.8; Antony and Cleopatra:0.6; The Winter's Tale:0.4; Titus Andronicus:0.4; The Comedy of Errors:0.3; Measure for Measure:0.2; Henry IV|henry iv part 1:0.2; Coriolanus:0.15; All's Well That Ends Well:0.15; Love's Labour's Lost:0.1; The Two Gentlemen of Verona:0.1; The Merry Wives of Windsor:0.1; Richard II:0.1; Troilus and Cressida:0.08; Cymbeline:0.06; Pericles|pericles prince of tyre:0.05; Timon of Athens:0.05; Henry VI|henry vi part 1:0.05; Henry VIII:0.03; King John:0.03; The Two Noble Kinsmen:0.02; Edward III:0.012`
    }
  ];
})();
