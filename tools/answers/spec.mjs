// Bookillion prompt pool. Each prompt says exactly which Wikidata facts make an answer valid.
// level 1 = everyday prompts (used for the daily 7); level 2 = trickier, Sequel Pack only.
//
// Source types (see build.mjs):
//   works      books/plays by an author (Wikidata "author")
//   chars      characters that appear in a series or in an author's works
//   people     people with an occupation (e.g. children's writer)
//   genreAuth  people who wrote at least `min` works in a genre
//   genre      books in a genre
//   award      books (or people) that won an award
//   adapted    books turned into films / TV series / animated films
//   inst       things that are an instance of a class (fictional dogs, fairy tales…)
//   title      well-known books whose title matches a pattern
//   before     well-known books first published before a year

const W = /writer|novelist|author|poet|playwright|dramatist|illustrator|cartoonist|essayist/i;
const a = (name, q, level = 1, extra = {}) => ({ id: 'by-' + name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''), q, level, src: { type: 'works', authors: [name] }, ...extra });
const c = (id, q, scope, level = 1) => ({ id: 'chars-' + id, q, level, src: { type: 'chars', ...scope } });

// Hand-picked lists for prompts that started as Wikidata queries: { t: Wikipedia title, a: [other names], n: shown name when the
// answer borrows a page (a minor character -> its book), w: weight on that page's views }. Order matters: it is most of the rank.
const SHAKESPEARE = [{"t": "Prince Hamlet", "a": ["Hamlet"]}, {"t": "Romeo", "a": ["Romeo Montague"]}, {"t": "Juliet", "a": ["Juliet Capulet"]}, {"t": "Macbeth (character)", "a": ["Macbeth"]}, {"t": "Lady Macbeth", "a": []}, {"t": "Othello (character)", "a": ["Othello"]}, {"t": "King Lear", "a": ["Lear"], "n": "King Lear", "w": 0.3}, {"t": "Iago", "a": []}, {"t": "Ophelia", "a": []}, {"t": "Puck (A Midsummer Night's Dream)", "a": ["Puck", "Robin Goodfellow"]}, {"t": "Prospero", "a": []}, {"t": "Shylock", "a": []}, {"t": "John Falstaff", "a": ["Sir John Falstaff", "John Falstaff"], "n": "Falstaff"}, {"t": "Mercutio", "a": []}, {"t": "Julius Caesar (play)", "a": ["Caesar"], "n": "Julius Caesar", "w": 0.3}, {"t": "Marcus Junius Brutus", "a": ["Marcus Brutus"], "n": "Brutus", "w": 0.1}, {"t": "Antony and Cleopatra", "a": ["Queen Cleopatra"], "n": "Cleopatra", "w": 0.3}, {"t": "Mark Antony (character)", "a": ["Antony", "Marc Antony"], "n": "Mark Antony"}, {"t": "Richard III (play)", "a": ["King Richard III", "Richard the Third", "Richard 3"], "n": "Richard III", "w": 0.3}, {"t": "Desdemona", "a": []}, {"t": "Tybalt", "a": []}, {"t": "Caliban", "a": []}, {"t": "Ariel (The Tempest)", "a": ["Ariel"]}, {"t": "Oberon", "a": []}, {"t": "Titania", "a": []}, {"t": "Nick Bottom", "a": ["Bottom", "Bottom the Weaver"]}, {"t": "Polonius", "a": []}, {"t": "Horatio (Hamlet)", "a": ["Horatio"]}, {"t": "Yorick", "a": []}, {"t": "Banquo", "a": []}, {"t": "Macduff (Macbeth)", "a": ["Macduff"]}, {"t": "Three Witches", "a": ["Weird Sisters", "The Witches"]}, {"t": "King Claudius", "a": ["Claudius"]}, {"t": "Gertrude (Hamlet)", "a": ["Gertrude", "Queen Gertrude"]}, {"t": "Laertes (Hamlet)", "a": ["Laertes"]}, {"t": "Cordelia (King Lear)", "a": ["Cordelia"]}, {"t": "Portia (The Merchant of Venice)", "a": ["Portia"]}, {"t": "Miranda (The Tempest)", "a": ["Miranda"]}, {"t": "Beatrice (Much Ado About Nothing)", "a": ["Beatrice"]}, {"t": "Benedick", "a": []}, {"t": "Viola (Twelfth Night)", "a": ["Viola", "Cesario"]}, {"t": "Malvolio", "a": []}, {"t": "Rosalind (As You Like It)", "a": ["Rosalind"]}, {"t": "Petruchio", "a": []}, {"t": "Katherina Minola", "a": ["Katherina", "Kate", "Katherine"]}, {"t": "Prince Hal", "a": ["Henry V", "King Henry V", "Hal", "Henry the Fifth"]}, {"t": "Friar Laurence", "a": ["Friar Lawrence"]}, {"t": "Nurse (Romeo and Juliet)", "a": ["The Nurse", "Juliet's Nurse"]}, {"t": "Lady Capulet", "a": []}, {"t": "Benvolio", "a": []}, {"t": "Rosencrantz and Guildenstern", "a": ["Rosencrantz", "Guildenstern"]}, {"t": "Gaius Cassius Longinus", "a": ["Caius Cassius"], "n": "Cassius", "w": 0.1}, {"t": "Lysander", "a": []}, {"t": "Hermia", "a": []}, {"t": "Helena (A Midsummer Night's Dream)", "a": ["Helena"]}, {"t": "Demetrius (A Midsummer Night's Dream)", "a": ["Demetrius"]}, {"t": "Goneril", "a": []}, {"t": "Regan (King Lear)", "a": ["Regan"]}, {"t": "Edmund (King Lear)", "a": ["Edmund"]}, {"t": "Edgar (King Lear)", "a": ["Edgar"]}, {"t": "Michael Cassio", "a": ["Cassio"]}, {"t": "Emilia (Othello)", "a": ["Emilia"]}, {"t": "Sir Toby Belch", "a": ["Toby Belch"]}, {"t": "Feste", "a": []}, {"t": "Olivia (Twelfth Night)", "a": ["Olivia"]}, {"t": "Orsino", "a": []}, {"t": "Jaques (As You Like It)", "a": ["Jaques"]}, {"t": "Touchstone (As You Like It)", "a": ["Touchstone"]}, {"t": "Orlando (As You Like It)", "a": ["Orlando"]}, {"t": "Henry Percy (Hotspur)", "a": ["Harry Hotspur"], "n": "Hotspur", "w": 0.1}, {"t": "Dogberry", "a": []}, {"t": "Bassanio", "a": []}, {"t": "Antonio (The Merchant of Venice)", "a": ["Antonio"]}, {"t": "Jessica (The Merchant of Venice)", "a": ["Jessica"]}, {"t": "Titus Andronicus (character)", "a": ["Titus Andronicus", "Titus"]}, {"t": "Coriolanus", "a": [], "n": "Coriolanus", "w": 0.3}, {"t": "Lady Macduff", "a": []}, {"t": "Duncan I of Scotland", "a": ["Duncan"], "n": "King Duncan", "w": 0.1}, {"t": "Fleance", "a": []}, {"t": "Count Paris", "a": ["Paris"]}, {"t": "Hero (Much Ado About Nothing)", "a": ["Hero"]}, {"t": "Sir Andrew Aguecheek", "a": ["Andrew Aguecheek"]}, {"t": "Egeus", "a": []}, {"t": "Queen Mab", "a": []}, {"t": "A Midsummer Night's Dream", "a": ["Duke Theseus"], "n": "Theseus", "w": 0.01}, {"t": "A Midsummer Night's Dream", "a": ["Queen Hippolyta"], "n": "Hippolyta", "w": 0.01}, {"t": "Macbeth", "a": [], "n": "Angus", "w": 0.002}, {"t": "Macbeth", "a": [], "n": "Hecate", "w": 0.002}, {"t": "Macbeth", "a": ["Porter"], "n": "The Porter", "w": 0.002}, {"t": "Macbeth", "a": [], "n": "Malcolm", "w": 0.002}, {"t": "The Tempest", "a": [], "n": "Alonso", "w": 0.002}, {"t": "The Tempest", "a": [], "n": "Gonzalo", "w": 0.002}, {"t": "The Tempest", "a": [], "n": "Ferdinand", "w": 0.002}, {"t": "Trinculo", "a": []}, {"t": "Stephano (The Tempest)", "a": ["Stephano"]}, {"t": "The Merchant of Venice", "a": [], "n": "Lorenzo", "w": 0.002}, {"t": "Launcelot Gobbo", "a": ["Lancelot Gobbo"]}, {"t": "Gratiano", "a": []}, {"t": "The Merchant of Venice", "a": [], "n": "Tubal", "w": 0.002}, {"t": "The Merchant of Venice", "a": [], "n": "Nerissa", "w": 0.002}, {"t": "The Merchant of Venice", "a": [], "n": "Prince of Morocco", "w": 0.002}, {"t": "The Merchant of Venice", "a": [], "n": "Prince of Aragon", "w": 0.002}, {"t": "The Merchant of Venice", "a": [], "n": "Salarino", "w": 0.002}, {"t": "The Merchant of Venice", "a": [], "n": "Salanio", "w": 0.002}, {"t": "The Merchant of Venice", "a": [], "n": "Duke of Venice", "w": 0.002}, {"t": "The Merry Wives of Windsor", "a": [], "n": "Anne Page", "w": 0.002}, {"t": "The Merry Wives of Windsor", "a": ["Mrs Quickly"], "n": "Mistress Quickly", "w": 0.002}, {"t": "The Taming of the Shrew", "a": ["Baptista"], "n": "Baptista Minola", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Bianca", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Grumio", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Tranio", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Gremio", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Hortensio", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Lucentio", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Biondello", "w": 0.002}, {"t": "The Taming of the Shrew", "a": [], "n": "Vincentio", "w": 0.002}, {"t": "Othello", "a": [], "n": "Lodovico", "w": 0.002}, {"t": "Othello", "a": [], "n": "Montano", "w": 0.002}, {"t": "Othello", "a": [], "n": "Roderigo", "w": 0.002}, {"t": "Othello", "a": [], "n": "Brabantio", "w": 0.002}, {"t": "Romeo and Juliet", "a": ["Balthazar"], "n": "Balthasar", "w": 0.002}, {"t": "Romeo and Juliet", "a": ["Escalus"], "n": "Prince Escalus", "w": 0.002}, {"t": "Romeo and Juliet", "a": [], "n": "Rosaline", "w": 0.002}, {"t": "Love's Labour's Lost", "a": ["Berowne"], "n": "Biron", "w": 0.002}, {"t": "Love's Labour's Lost", "a": [], "n": "Princess of France", "w": 0.002}, {"t": "Measure for Measure", "a": [], "n": "Isabella", "w": 0.002}, {"t": "Measure for Measure", "a": [], "n": "Angelo", "w": 0.002}, {"t": "Measure for Measure", "a": [], "n": "Mariana", "w": 0.002}, {"t": "Measure for Measure", "a": [], "n": "Barnardine", "w": 0.002}, {"t": "Iachimo", "a": []}, {"t": "Cymbeline", "a": ["Innogen"], "n": "Imogen", "w": 0.002}, {"t": "Coriolanus", "a": ["Menenius Agrippa"], "n": "Menenius", "w": 0.002}, {"t": "Coriolanus", "a": [], "n": "Volumnia", "w": 0.002}, {"t": "Don John", "a": []}, {"t": "Much Ado About Nothing", "a": [], "n": "Don Pedro", "w": 0.002}, {"t": "Much Ado About Nothing", "a": [], "n": "Claudio", "w": 0.002}, {"t": "Much Ado About Nothing", "a": [], "n": "Margaret", "w": 0.002}, {"t": "As You Like It", "a": [], "n": "Audrey", "w": 0.002}, {"t": "As You Like It", "a": [], "n": "Celia", "w": 0.002}, {"t": "As You Like It", "a": [], "n": "Oliver Martext", "w": 0.002}, {"t": "The Two Gentlemen of Verona", "a": [], "n": "Silvia", "w": 0.002}, {"t": "The Two Gentlemen of Verona", "a": [], "n": "Proteus", "w": 0.002}, {"t": "The Two Gentlemen of Verona", "a": [], "n": "Valentine", "w": 0.002}, {"t": "A Midsummer Night's Dream", "a": [], "n": "Pyramus", "w": 0.002}, {"t": "A Midsummer Night's Dream", "a": [], "n": "Thisbe", "w": 0.002}, {"t": "A Midsummer Night's Dream", "a": ["Quince"], "n": "Peter Quince", "w": 0.002}, {"t": "A Midsummer Night's Dream", "a": [], "n": "Snug", "w": 0.002}, {"t": "A Midsummer Night's Dream", "a": ["Francis Flute"], "n": "Flute", "w": 0.002}, {"t": "A Midsummer Night's Dream", "a": ["Tom Snout"], "n": "Snout", "w": 0.002}];
const BEATRIX_POTTER = [{"t": "Peter Rabbit", "a": ["Peter"]}, {"t": "Squirrel Nutkin", "a": ["Nutkin"]}, {"t": "Benjamin Bunny", "a": ["Benjamin"]}, {"t": "Jemima Puddle-Duck", "a": ["Jemima", "Jemima Puddleduck"]}, {"t": "Mrs. Tiggy-Winkle", "a": ["Mrs Tiggy-Winkle", "Tiggy-Winkle", "Mrs. Tiggywinkle", "Mrs Tiggywinkle"]}, {"t": "Tom Kitten", "a": []}, {"t": "The Tale of Peter Rabbit", "a": ["McGregor", "Mr McGregor", "Farmer McGregor"], "n": "Mr. McGregor", "w": 0.1}, {"t": "Flopsy Rabbit", "a": ["Flopsy"]}, {"t": "The Tale of the Flopsy Bunnies", "a": ["Mopsy Rabbit"], "n": "Mopsy", "w": 0.05}, {"t": "The Tale of Peter Rabbit", "a": ["Cotton-tail", "Cottontail Rabbit"], "n": "Cottontail", "w": 0.05}, {"t": "Josephine Rabbit", "a": ["Mrs. Rabbit", "Mrs Rabbit", "Mother Rabbit", "Old Mrs. Rabbit"]}, {"t": "Mr. Jeremy Fisher", "a": ["Jeremy Fisher", "Mr Jeremy Fisher"]}, {"t": "Mrs. Tittlemouse", "a": ["Mrs Tittlemouse", "Thomasina Tittlemouse"]}, {"t": "Hunca Munca", "a": []}, {"t": "Mr. Tod", "a": ["Mr Tod"]}, {"t": "Tommy Brock", "a": []}, {"t": "Samuel Whiskers", "a": []}, {"t": "Tabitha Twitchit", "a": ["Mrs. Tabitha Twitchit"]}, {"t": "Timmy Tiptoes", "a": []}, {"t": "Johnny Town-Mouse", "a": ["Johnny Town Mouse"]}, {"t": "Timmy Willie", "a": []}, {"t": "Pigling Bland", "a": []}, {"t": "Pig-Wig", "a": ["Pig Wig"]}, {"t": "Miss Moppet", "a": []}, {"t": "Mittens (Beatrix Potter)", "a": ["Mittens"]}, {"t": "The Tale of Tom Kitten", "a": [], "n": "Moppet", "w": 0.02}, {"t": "Old Brown", "a": ["Old Mr. Brown"]}, {"t": "Ribby", "a": []}, {"t": "The Tale of the Pie and the Patty-Pan", "a": [], "n": "Duchess", "w": 0.05}, {"t": "Ginger and Pickles", "a": ["Ginger", "Pickles"]}, {"t": "Simpkin", "a": []}, {"t": "Tom Thumb (Beatrix Potter)", "a": ["Tom Thumb"]}, {"t": "Anna Maria (Beatrix Potter)", "a": ["Anna Maria"]}, {"t": "Lucie (Beatrix Potter)", "a": ["Lucie"]}, {"t": "Rebeccah Puddle-Duck", "a": ["Rebeccah"]}, {"t": "The Tale of Jemima Puddle-Duck", "a": ["Foxy Gentleman", "Foxy-Whiskered Gentleman", "The Fox"], "n": "The Foxy-Whiskered Gentleman", "w": 0.05}, {"t": "The Tale of Jemima Puddle-Duck", "a": ["Kep the Collie"], "n": "Kep", "w": 0.02}, {"t": "The Tale of Little Pig Robinson", "a": ["Little Pig Robinson"], "n": "Little Pig Robinson", "w": 0.3}, {"t": "Cecily Parsley's Nursery Rhymes", "a": ["Cecily Parsley"], "n": "Cecily Parsley", "w": 0.3}, {"t": "The Tale of Mr. Jeremy Fisher", "a": ["Ptolemy Tortoise", "Mr. Alderman Ptolemy Tortoise"], "n": "Ptolemy Tortoise", "w": 0.02}, {"t": "The Tale of Mr. Jeremy Fisher", "a": ["Sir Isaac Newton the Newt"], "n": "Sir Isaac Newton", "w": 0.02}, {"t": "The Tale of Squirrel Nutkin", "a": [], "n": "Twinkleberry", "w": 0.02}, {"t": "The Tale of Benjamin Bunny", "a": ["Mr. Bouncer", "Old Mr Bouncer"], "n": "Old Mr. Bouncer", "w": 0.02}, {"t": "The Tale of Timmy Tiptoes", "a": ["Goody"], "n": "Goody Tiptoes", "w": 0.02}, {"t": "The Tale of Timmy Tiptoes", "a": ["Chippy Hackee"], "n": "Chippy Hackee", "w": 0.02}, {"t": "The Tale of Mrs. Tittlemouse", "a": ["Mr Jackson", "Mr. Jackson the toad"], "n": "Mr. Jackson", "w": 0.02}, {"t": "The Tale of Tom Kitten", "a": ["Drake Puddle-Duck"], "n": "Mr. Drake Puddle-Duck", "w": 0.02}, {"t": "The Tale of Ginger and Pickles", "a": ["Sally Henny Penny"], "n": "Sally Henny-Penny", "w": 0.02}];
const HUNGER_GAMES = [{"t": "Katniss Everdeen", "a": ["Katniss", "Catniss", "The Girl on Fire", "The Mockingjay"]}, {"t": "Peeta Mellark", "a": ["Peeta", "Peter Mellark"]}, {"t": "Gale Hawthorne", "a": ["Gale"]}, {"t": "Coriolanus Snow", "a": ["President Snow", "Snow", "Coriolanus"]}, {"t": "Haymitch Abernathy", "a": ["Haymitch"]}, {"t": "Primrose Everdeen", "a": ["Prim", "Primrose"]}, {"t": "Rue (The Hunger Games)", "a": ["Rue"]}, {"t": "Effie Trinket", "a": ["Effie"]}, {"t": "Finnick Odair", "a": ["Finnick"]}, {"t": "Cinna (The Hunger Games)", "a": ["Cinna"]}, {"t": "Johanna Mason", "a": ["Johanna"]}, {"t": "Lucy Gray Baird", "a": ["Lucy Gray"]}, {"t": "Cato (The Hunger Games)", "a": ["Cato"]}, {"t": "Caesar Flickerman", "a": ["Caesar"]}, {"t": "Foxface", "a": []}, {"t": "Clove (The Hunger Games)", "a": ["Clove"]}, {"t": "Thresh (The Hunger Games)", "a": ["Thresh"]}, {"t": "Glimmer (The Hunger Games)", "a": ["Glimmer"]}, {"t": "Marvel (The Hunger Games)", "a": ["Marvel"]}, {"t": "Alma Coin", "a": ["President Coin", "Coin"]}, {"t": "Plutarch Heavensbee", "a": ["Plutarch"]}, {"t": "Seneca Crane", "a": ["Seneca"]}, {"t": "Annie Cresta", "a": ["Annie"]}, {"t": "Beetee", "a": ["Beetee Latier"]}, {"t": "Madge Undersee", "a": ["Madge"]}, {"t": "Sejanus Plinth", "a": ["Sejanus"]}, {"t": "Tigris Snow", "a": ["Tigris"]}, {"t": "Enobaria", "a": []}, {"t": "Wiress", "a": []}, {"t": "Gloss (The Hunger Games)", "a": ["Gloss"]}, {"t": "Cashmere (The Hunger Games)", "a": ["Cashmere"]}, {"t": "Brutus (The Hunger Games)", "a": ["Brutus"]}, {"t": "Cressida (The Hunger Games)", "a": ["Cressida"]}, {"t": "Delly Cartwright", "a": ["Delly"]}, {"t": "Volumnia Gaul", "a": ["Dr. Gaul"]}, {"t": "Casca Highbottom", "a": ["Dean Highbottom"]}, {"t": "Claudius Templesmith", "a": ["Claudius"]}, {"t": "Venia", "a": []}, {"t": "List of The Hunger Games characters", "a": ["Mags Flanagan"], "n": "Mags", "w": 0.0005}, {"t": "List of The Hunger Games characters", "a": [], "n": "Coral", "w": 0.0002}, {"t": "List of The Hunger Games characters", "a": [], "n": "Dill", "w": 0.0002}];

export const PROMPTS = [
  /* ---------------- books by an author: everyday names ---------------- */
  a('Roald Dahl', 'Name a book by Roald Dahl'),
  a('Dr. Seuss', 'Name a Dr. Seuss book'),
  a('J. K. Rowling', 'Name a book by J.K. Rowling'),
  a('Stephen King', 'Name a Stephen King book'),
  a('Agatha Christie', 'Name an Agatha Christie novel'),
  a('Charles Dickens', 'Name a book by Charles Dickens'),
  a('Jane Austen', 'Name a Jane Austen novel'),
  { id: 'shakespeare-plays', q: 'Name a Shakespeare play', level: 1, src: { type: 'fixed', book: true, author: 'William Shakespeare',
    // the canon (Wikidata files most of these as generic "literary work"): English Wikipedia article titles
    titles: ['Hamlet', 'Macbeth', 'Romeo and Juliet', 'Othello', 'King Lear', "A Midsummer Night's Dream", 'The Tempest', 'Twelfth Night',
      'Much Ado About Nothing', 'Julius Caesar (play)', 'The Merchant of Venice', 'As You Like It', 'The Taming of the Shrew', 'Antony and Cleopatra',
      'Richard III (play)', 'Henry V (play)', 'The Comedy of Errors', "The Winter's Tale", 'Coriolanus', 'Titus Andronicus', 'Measure for Measure',
      'The Merry Wives of Windsor', "All's Well That Ends Well", 'Cymbeline', 'Pericles, Prince of Tyre', 'Timon of Athens', 'Troilus and Cressida',
      'The Two Gentlemen of Verona', "Love's Labour's Lost", 'Richard II (play)', 'Henry IV, Part 1', 'Henry IV, Part 2', 'Henry VI, Part 1',
      'Henry VI, Part 2', 'Henry VI, Part 3', 'Henry VIII (play)', 'King John (play)', 'The Two Noble Kinsmen', 'Edward III (play)'],
    // the names players actually type: short forms, numbers spelled out, and the common mix-ups ("Midnight Summer Dream")
    aliases: {
      'Macbeth': ['The Scottish Play', 'MacBeth'],
      'Romeo and Juliet': ['Romeo', 'Romeo Juliet', 'Romeo + Juliet'],
      'King Lear': ['Lear', 'The Tragedy of King Lear'],
      'Hamlet': ['Hamlet Prince of Denmark', 'The Tragedy of Hamlet'],
      'Othello': ['The Moor of Venice', 'Othello the Moor of Venice'],
      "A Midsummer Night's Dream": ['Midnight Summer Dream', "Midnight Summer's Dream", "Midnight Summer Night's Dream", 'Midnight Summer Night Dream', "Midsummer Night's Dream",
        "Midsummer's Night Dream", "Midsummer's Night's Dream", "A Midsummer's Night Dream", "Mid Summer Night's Dream", "Midnight Summers Night Dream",
        "Summer Night's Dream", 'Midsummer Dream', 'Midsummer'],
      'Much Ado About Nothing': ['Much Ado', 'Much Adoe About Nothing'],
      'Twelfth Night': ['Twelfth Night or What You Will', '12th Night', 'Twelve Night', 'Twelfth Knight'],
      'The Merchant of Venice': ['Merchant of Venice', 'Merchant of Venus'],
      'The Taming of the Shrew': ['Taming of a Shrew', 'The Shrew'],
      'Julius Caesar (play)': ['Caesar', 'Julius Cesar', 'Julius Ceasar'],
      'Antony and Cleopatra': ['Anthony and Cleopatra', 'Mark Antony and Cleopatra'],
      'Richard III (play)': ['Richard 3', 'King Richard 3', 'Richard the Third', 'King Richard III', 'King Richard the Third'],
      'Richard II (play)': ['Richard 2', 'Richard the Second', 'King Richard II'],
      'Henry V (play)': ['Henry 5', 'King Henry 5', 'Henry the Fifth', 'King Henry V'],
      'Henry IV, Part 1': ['Henry IV', 'Henry 4', 'Henry the Fourth', 'Henry IV Part One', 'Henry 4 Part 1', '1 Henry IV'],
      'Henry IV, Part 2': ['Henry IV Part Two', 'Henry 4 Part 2', '2 Henry IV'],
      'Henry VI, Part 1': ['Henry VI', 'Henry 6', 'Henry the Sixth', 'Henry VI Part One', 'Henry 6 Part 1', '1 Henry VI'],
      'Henry VI, Part 2': ['Henry VI Part Two', 'Henry 6 Part 2', '2 Henry VI'],
      'Henry VI, Part 3': ['Henry VI Part Three', 'Henry 6 Part 3', '3 Henry VI'],
      'Henry VIII (play)': ['Henry 8', 'Henry the Eighth', 'All Is True'],
      'King John (play)': ['The Life and Death of King John'],
      'Edward III (play)': ['Edward 3', 'Edward the Third'],
      'Titus Andronicus': ['Titus'],
      'Timon of Athens': ['Timon'],
      'Troilus and Cressida': ['Troilus'],
      'Pericles, Prince of Tyre': ['Pericles'],
      'The Merry Wives of Windsor': ['Merry Wives', 'The Merry Wives'],
      'The Two Gentlemen of Verona': ['Two Gentlemen', 'Two Gents', '2 Gentlemen of Verona'],
      'The Two Noble Kinsmen': ['Two Noble Kinsmen', '2 Noble Kinsmen'],
      "Love's Labour's Lost": ["Love's Labor's Lost", 'Loves Labour Lost', "Love's Labours Lost"],
      "All's Well That Ends Well": ["All's Well", 'All Is Well That Ends Well', "All's Well That End's Well"],
      'The Comedy of Errors': ['Comedy of Errors', 'A Comedy of Errors'],
      "The Winter's Tale": ['A Winters Tale', 'Winter Tale'],
      'The Tempest': ['Tempest'],
    } } },
  a('Rick Riordan', 'Name a book by Rick Riordan'),
  a('Judy Blume', 'Name a book by Judy Blume'),
  a('Colleen Hoover', 'Name a Colleen Hoover book'),
  a('Dan Brown', 'Name a Dan Brown novel'),
  a('James Patterson', 'Name a James Patterson book'),
  a('Nicholas Sparks', 'Name a Nicholas Sparks novel'),
  a('John Green', 'Name a book by John Green'),
  a('Mark Twain', 'Name a book by Mark Twain'),
  a('C. S. Lewis', 'Name a book by C.S. Lewis'),
  a('J. R. R. Tolkien', 'Name a book by J.R.R. Tolkien'),
  a('Beatrix Potter', 'Name a Beatrix Potter book'),
  a('Enid Blyton', 'Name a book by Enid Blyton'),
  a('R. L. Stine', 'Name a book by R.L. Stine'),
  a('Jeff Kinney', 'Name a Diary of a Wimpy Kid book'),
  a('Sarah J. Maas', 'Name a book by Sarah J. Maas'),
  a('Neil Gaiman', 'Name a book by Neil Gaiman'),
  a('Edgar Allan Poe', 'Name a story or poem by Edgar Allan Poe'),
  a('Arthur Conan Doyle', 'Name a book or story by Arthur Conan Doyle'),
  a('Beverly Cleary', 'Name a book by Beverly Cleary'),
  a('Michael Crichton', 'Name a Michael Crichton novel'),
  a('John Grisham', 'Name a John Grisham novel'),
  a('Suzanne Collins', 'Name a book by Suzanne Collins'),
  a('Stephenie Meyer', 'Name a book by Stephenie Meyer'),
  a('George Orwell', 'Name a book by George Orwell'),
  a('Lewis Carroll', 'Name a book or poem by Lewis Carroll'),
  a('Julia Donaldson', 'Name a book by Julia Donaldson'),
  a('David Walliams', 'Name a book by David Walliams'),
  a('Eric Carle', 'Name a book by Eric Carle'),
  a('Shel Silverstein', 'Name a book by Shel Silverstein'),
  a('Louisa May Alcott', 'Name a book by Louisa May Alcott'),
  a('L. Frank Baum', 'Name an Oz book by L. Frank Baum'),
  a('Ernest Hemingway', 'Name a book by Ernest Hemingway'),
  a('F. Scott Fitzgerald', 'Name a book by F. Scott Fitzgerald'),
  a('John Steinbeck', 'Name a book by John Steinbeck'),
  a('Jules Verne', 'Name a novel by Jules Verne'),
  a('H. G. Wells', 'Name a novel by H.G. Wells'),
  a('Oscar Wilde', 'Name a work by Oscar Wilde'),
  a('Robert Louis Stevenson', 'Name a book by Robert Louis Stevenson'),
  a('Rudyard Kipling', 'Name a work by Rudyard Kipling'),
  a('Hans Christian Andersen', 'Name a fairy tale by Hans Christian Andersen'),
  a('Brothers Grimm', 'Name a Brothers Grimm fairy tale', 1, { src: { type: 'works', authors: ['Brothers Grimm'], also: ['Jacob Grimm', 'Wilhelm Grimm'] } }),
  a('Lemony Snicket', 'Name a book by Lemony Snicket'),
  a('Kate DiCamillo', 'Name a book by Kate DiCamillo', 2),
  a('Michael Morpurgo', 'Name a book by Michael Morpurgo', 2),
  a('Jacqueline Wilson', 'Name a book by Jacqueline Wilson', 2),
  a('Anthony Horowitz', 'Name a book by Anthony Horowitz', 2),
  a('Philip Pullman', 'Name a book by Philip Pullman', 2),
  a('Terry Pratchett', 'Name a book by Terry Pratchett', 2),
  a('Margaret Atwood', 'Name a book by Margaret Atwood', 2),
  a('Toni Morrison', 'Name a novel by Toni Morrison', 2),
  a('Ray Bradbury', 'Name a book by Ray Bradbury', 2),
  a('Isaac Asimov', 'Name a book by Isaac Asimov', 2),
  a('Philip K. Dick', 'Name a book by Philip K. Dick', 2),
  a('Ursula K. Le Guin', 'Name a book by Ursula K. Le Guin', 2),
  a('Kurt Vonnegut', 'Name a book by Kurt Vonnegut', 2),
  a('Douglas Adams', 'Name a book by Douglas Adams', 2),
  a('Leo Tolstoy', 'Name a work by Leo Tolstoy', 2),
  a('Fyodor Dostoevsky', 'Name a novel by Fyodor Dostoevsky', 2),
  a('Virginia Woolf', 'Name a book by Virginia Woolf', 2),
  a('Haruki Murakami', 'Name a novel by Haruki Murakami', 2),
  a('Kazuo Ishiguro', 'Name a novel by Kazuo Ishiguro', 2),
  a('Gabriel García Márquez', 'Name a book by Gabriel García Márquez', 2),
  a('Anne Rice', 'Name a novel by Anne Rice', 2),
  a('Ian Fleming', 'Name a James Bond novel by Ian Fleming', 2),
  a('Tom Clancy', 'Name a Tom Clancy novel', 2),
  a('Danielle Steel', 'Name a Danielle Steel novel', 2),
  a('Brandon Sanderson', 'Name a book by Brandon Sanderson', 2),
  a('George R. R. Martin', 'Name a book by George R.R. Martin', 2),
  a('Jodi Picoult', 'Name a Jodi Picoult novel', 2),
  a('Taylor Jenkins Reid', 'Name a novel by Taylor Jenkins Reid', 2),
  a('Cassandra Clare', 'Name a book by Cassandra Clare', 2),
  a('Leigh Bardugo', 'Name a book by Leigh Bardugo', 2),
  a('Lee Child', 'Name a Jack Reacher novel by Lee Child', 2),
  a('Thomas Hardy', 'Name a novel by Thomas Hardy', 2),
  a('Charlotte Brontë', 'Name a novel by Charlotte Brontë', 2),
  a('Mary Shelley', 'Name a work by Mary Shelley', 2),
  a('Victor Hugo', 'Name a work by Victor Hugo', 2),
  a('Alexandre Dumas', 'Name a novel by Alexandre Dumas', 2),
  a('L. M. Montgomery', 'Name a book by L.M. Montgomery', 2),
  a('Cormac McCarthy', 'Name a novel by Cormac McCarthy', 2),
  a('Dean Koontz', 'Name a Dean Koontz novel', 2),
  a('Rainbow Rowell', 'Name a book by Rainbow Rowell', 2),
  a('Emily Henry', 'Name a novel by Emily Henry', 2),

  /* ---------------- characters ---------------- */
  c('harry-potter', 'Name a Harry Potter character', { series: 'Harry Potter', universe: 'Wizarding World' }),
  c('tolkien', 'Name a character from The Hobbit or The Lord of the Rings', { author: 'J. R. R. Tolkien', universe: 'Middle-earth' }),
  c('narnia', 'Name a character from The Chronicles of Narnia', { series: 'The Chronicles of Narnia' }),
  c('alice', 'Name a character from Alice in Wonderland', { author: 'Lewis Carroll' }),
  c('dahl', 'Name a Roald Dahl character', { author: 'Roald Dahl' }),
  c('seuss', 'Name a Dr. Seuss character', { author: 'Dr. Seuss' }),
  c('pooh', 'Name a Winnie-the-Pooh character', { author: 'A. A. Milne' }),
  c('peter-pan', 'Name a character from Peter Pan', { author: 'J. M. Barrie' }),
  c('oz', 'Name a character from The Wizard of Oz', { author: 'L. Frank Baum' }),
  c('sherlock', 'Name a Sherlock Holmes character', { author: 'Arthur Conan Doyle' }),
  // hand-ranked (most of these characters are only a section of a list page, so page views can't rank them); the fan wiki adds the rest
  { id: 'chars-hunger-games', q: 'Name a Hunger Games character', level: 1, src: { type: 'fixed', chars: true, items: HUNGER_GAMES } },
  c('percy-jackson', 'Name a Percy Jackson character', { author: 'Rick Riordan' }),
  c('austen', 'Name a Jane Austen character', { author: 'Jane Austen' }),
  c('dickens', 'Name a Charles Dickens character', { author: 'Charles Dickens' }, 2),
  // hand-ranked: by page views alone Ophelia came first and King Lear (a play's page, not a character's) near last
  { id: 'chars-shakespeare', q: 'Name a Shakespeare character', level: 1, src: { type: 'fixed', chars: true, items: SHAKESPEARE } },
  c('asoiaf', 'Name a Game of Thrones character', { series: 'A Song of Ice and Fire' }, 2),
  c('twilight', 'Name a Twilight character', { series: 'Twilight' }, 2),
  c('discworld', 'Name a Discworld character', { series: 'Discworld' }, 2),
  c('christie', 'Name an Agatha Christie character', { author: 'Agatha Christie' }, 2),
  { id: 'chars-potter-beatrix', q: 'Name a Beatrix Potter character', level: 2, src: { type: 'fixed', chars: true, items: BEATRIX_POTTER } },

  /* ---------------- people ---------------- */
  { id: 'children-authors', q: 'Name a children\u2019s author', level: 1, src: { type: 'kidsAuth', minPop: 3000, exclude: ['Madonna'],
    // classic children's authors with only one children's work recorded on Wikidata (checked by hand)
    include: ['Antoine de Saint-Exup\u00e9ry', 'Charles Perrault', 'Kenneth Grahame', 'Maurice Sendak', 'Michael Bond', 'Shel Silverstein', 'Felix Salten',
      'Robert Louis Stevenson', 'Philip Reeve', 'Charles Kingsley', 'Eduard Uspensky'] } },
  { id: 'poets', q: 'Name a poet', level: 1, src: { type: 'people', occupations: ['poet'], minPop: 20000, minSl: 15, desc: 'poet' } },
  { id: 'playwrights', q: 'Name a playwright', level: 2, src: { type: 'people', occupations: ['playwright'], minPop: 15000, minSl: 12, desc: 'playwright|dramatist' } },
  { id: 'novelists', q: 'Name a famous novelist', level: 1, src: { type: 'people', occupations: ['novelist'], minPop: 40000, minSl: 20, desc: 'novelist' } },
  { id: 'scifi-authors', q: 'Name a science fiction author', level: 2, src: { type: 'people', occupations: ['science fiction writer'], minPop: 4000, desc: 'science.fiction|sci-fi|novelist|writer|author' } },
  { id: 'fantasy-authors', q: 'Name a fantasy author', level: 2, src: { type: 'genreAuth', genre: 'fantasy', min: 2, minPop: 4000 } },
  { id: 'horror-authors', q: 'Name a horror author', level: 2, src: { type: 'genreAuth', genre: 'horror fiction', also: ['horror literature'], min: 2, minPop: 3000 } },
  { id: 'mystery-authors', q: 'Name a mystery or crime author', level: 2, src: { type: 'genreAuth', genre: 'detective fiction', also: ['crime novel'], min: 2, minPop: 3000 } },
  { id: 'romance-authors', q: 'Name a romance author', level: 2, src: { type: 'genreAuth', genre: 'romance novel', min: 2, minPop: 2000 } },
  { id: 'nobel-literature', q: 'Name a winner of the Nobel Prize in Literature', level: 2, src: { type: 'award', award: 'Nobel Prize in Literature', people: true } },

  /* ---------------- books by kind ---------------- */
  { id: 'book-to-movie', q: 'Name a book that was turned into a movie', level: 1, src: { type: 'adapted', to: 'film', minPop: 8000 } },
  { id: 'book-to-tv', q: 'Name a book that was turned into a TV series', level: 1, src: { type: 'adapted', to: 'tv', minPop: 5000 } },
  { id: 'book-to-animated', q: 'Name a book that became an animated film', level: 1, src: { type: 'adapted', to: 'animated', minPop: 3000 } },
  { id: 'fantasy-books', q: 'Name a fantasy book or series', level: 1, src: { type: 'genre', genre: 'fantasy', minPop: 6000, exclude: ['SCP Foundation', 'The Backrooms', 'Dune', 'Frankenstein, or, The Modern Prometheus'] } },
  { id: 'scifi-books', q: 'Name a science fiction novel', level: 1, src: { type: 'genre', genre: 'science fiction', minPop: 6000 } },
  { id: 'dystopian-books', q: 'Name a dystopian novel', level: 1, src: { type: 'genre', genre: 'dystopian fiction', minPop: 3000 } },
  { id: 'horror-books', q: 'Name a horror novel', level: 1, src: { type: 'genre', genre: 'horror fiction', also: ['horror literature'], minPop: 3000, exclude: ['The Backrooms', 'SCP Foundation', 'The Metamorphosis', 'Twilight'] } },
  { id: 'mystery-books', q: 'Name a mystery or detective novel', level: 1, src: { type: 'genre', genre: 'detective fiction', minPop: 4000, exclude: ['Lolita', 'Heat 2', 'Bleak House', 'Rita Hayworth and Shawshank Redemption', 'Rage',
      // urban fantasy, science fiction, alternate history and spy novels that Wikidata also files under detective fiction
      'The Dresden Files', 'Altered Carbon', 'Fatherland', 'The Spy Who Came in from the Cold'],
    // the best-known mysteries that Wikidata doesn't file as detective fiction
    alsoTitles: ['And Then There Were None', 'Death on the Nile', 'Gone Girl (novel)', 'The Girl with the Dragon Tattoo', 'The Moonstone',
      'The Woman in White (novel)', 'The Name of the Rose', 'Rebecca (novel)', 'The Big Sleep', 'The Girl on the Train (novel)', "The Cuckoo's Calling",
      'The Thursday Murder Club', "A Good Girl's Guide to Murder", 'The Silent Patient', 'Big Little Lies (novel)', 'The Curious Incident of the Dog in the Night-Time',
      'Shutter Island', 'The Westing Game', 'The Seven Deaths of Evelyn Hardcastle', 'Magpie Murders', 'One of Us Is Lying', 'Sharp Objects',
      'The Mystery of Edwin Drood', 'The Daughter of Time', 'Nancy Drew', 'The Hardy Boys', 'Encyclopedia Brown', 'Presumed Innocent (novel)',
      'The Woman in the Window (novel)', 'The Talented Mr. Ripley', 'Strangers on a Train (novel)', 'The Bone Collector (novel)', 'Kiss the Girls (novel)',
      'Along Came a Spider (novel)', 'Postmortem (novel)', 'Still Life (Penny novel)', 'The Thirteenth Tale'] } },
  { id: 'romance-books', q: 'Name a romance novel', level: 1, src: { type: 'genre', genre: 'romance novel', minPop: 2000 } },
  { id: 'ya-books', q: 'Name a young adult novel', level: 2, src: { type: 'genre', genre: 'young adult literature', minPop: 4000 } },
  { id: 'gothic-books', q: 'Name a Gothic novel', level: 2, src: { type: 'genre', genre: 'Gothic fiction', minPop: 2000 } },
  { id: 'historical-books', q: 'Name a historical novel', level: 2, src: { type: 'genre', genre: 'historical novel', minPop: 4000 } },
  { id: 'war-books', q: 'Name a war novel', level: 2, src: { type: 'genre', genre: 'war novel', minPop: 2000 } },
  { id: 'thriller-books', q: 'Name a thriller novel', level: 2, src: { type: 'genre', genre: 'thriller', minPop: 4000 } },
  { id: 'picture-books', q: 'Name a picture book', level: 1, src: { type: 'inst', classes: ['picture book'], minPop: 1000 } },
  { id: 'graphic-novels', q: 'Name a graphic novel', level: 2, src: { type: 'inst', classes: ['graphic novel'], minPop: 2000 } },
  { id: 'book-series', q: 'Name a book series', level: 1, src: { type: 'inst', classes: ['book series'], minPop: 5000 } },
  { id: 'fairy-tales', q: 'Name a fairy tale', level: 1, src: { type: 'inst', classes: ['fairy tale'], typeOnly: true, minPop: 2000,
    // the best-known tales, some of which Wikidata files as tale types or motifs rather than "fairy tale" (English Wikipedia article titles)
    alsoTitles: ['Cinderella', 'Snow White', 'Sleeping Beauty', 'Hansel and Gretel', 'Jack and the Beanstalk', 'The Three Little Pigs', 'Beauty and the Beast',
      'Puss in Boots', 'The Ugly Duckling', 'The Little Mermaid', 'Rumpelstiltskin', 'The Princess and the Pea', 'The Frog Prince', 'The Gingerbread Man',
      "The Emperor's New Clothes", 'Thumbelina', 'Aladdin', 'Bluebeard', 'The Elves and the Shoemaker', 'Rapunzel', 'Little Red Riding Hood',
      'Goldilocks and the Three Bears', 'The Snow Queen', 'Jack the Giant Killer', 'Tom Thumb', 'The Twelve Dancing Princesses', 'Pied Piper of Hamelin',
      'Ali Baba and the Forty Thieves', 'The Steadfast Tin Soldier', 'The Little Match Girl', 'The Three Billy Goats Gruff', 'Town Musicians of Bremen'] } },
  { id: 'poems', q: 'Name a famous poem', level: 2, src: { type: 'inst', classes: ['poem'], minPop: 8000 } },
  { id: 'newbery', q: 'Name a Newbery Medal winner', level: 2, src: { type: 'award', award: 'Newbery Medal' } },
  { id: 'booker', q: 'Name a Booker Prize-winning novel', level: 2, src: { type: 'award', award: 'Booker Prize' } },
  { id: 'pulitzer', q: 'Name a Pulitzer Prize-winning novel', level: 2, src: { type: 'award', award: 'Pulitzer Prize for Fiction' } },
  { id: 'hugo', q: 'Name a Hugo Award-winning novel', level: 2, src: { type: 'award', award: 'Hugo Award for Best Novel' } },
  { id: 'caldecott', q: 'Name a Caldecott Medal-winning picture book', level: 2, src: { type: 'award', award: 'Caldecott Medal' } },
  { id: 'classics-1900', q: 'Name a novel published before 1900', level: 2, src: { type: 'before', year: 1900, minPop: 10000 } },

  /* ---------------- titles ---------------- */
  { id: 'title-colour', q: 'Name a book with a colour in its title', level: 1, src: { type: 'title', re: '\\b(red|orange|yellow|green|blue|purple|pink|black|white|grey|gray|brown|gold|golden|silver|scarlet|crimson|violet|indigo|amber|ivory|emerald|ruby|turquoise|lavender|rainbow|colou?r)\\b', minPop: 3000 } },
  { id: 'title-animal', q: 'Name a book with an animal in its title', level: 1, src: { type: 'title', re: '\\b(cats?|dogs?|horses?|mouse|mice|rats?|rabbits?|hares?|fox|foxes|wol(f|ves)|bears?|lions?|tigers?|elephants?|whales?|sharks?|fish|birds?|owls?|eagles?|crows?|ravens?|swans?|geese|goose|ducks?|pigs?|cows?|bulls?|sheep|lambs?|goats?|deer|monkeys?|apes?|snakes?|serpents?|dragons?|frogs?|toads?|turtles?|spiders?|bees?|butterfl(y|ies)|caterpillars?|ants?|bats?|badgers?|otters?|moles?|hedgehogs?|squirrels?|crocodiles?|camels?|zebras?|giraffes?|kangaroos?|penguins?|parrots?|doves?|sparrows?|mockingbirds?|mockingjays?|nightingales?|seagulls?|gulls?|cranes?|crabs?|lobsters?|octopus|seals?|dolphins?|unicorns?|phoenix|ponies|pony|kittens?|puppies|puppy|hounds?|jaguars?|leopards?|panthers?|hippos?|rhinos?|gorillas?|beetles?|worms?|chickens?|hens?|roosters?|oxen|ox|moose|buffalo|donkeys?|mules?|stallions?|crawdads?|lizards?|bunny|bunnies|dinosaurs?|animals?)\\b', minPop: 3000 } },
  { id: 'title-number', q: 'Name a book with a number in its title', level: 1, src: { type: 'title', re: '(\\d|\\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|thirty|forty|fifty|hundred|thousand|million|billion|dozen|first|second|third|half)\\b)', minPop: 4000 } },
  { id: 'title-woman', q: 'Name a book with "girl" or "woman" in its title', level: 1, src: { type: 'title', re: '\\b(girls?|wom[ae]n|lady|ladies|wife|wives|daughters?|sisters?|mothers?|queens?|princess(es)?|witch(es)?|bride|maid|mistress)\\b', minPop: 3000 } },
  { id: 'title-man', q: 'Name a book with "boy" or "man" in its title', level: 1, src: { type: 'title', re: '\\b(boys?|m[ae]n|gentlem[ae]n|sons?|brothers?|fathers?|kings?|princes?|husbands?|lords?|sirs?|wizards?)\\b', minPop: 3000 } },
  { id: 'title-food', q: 'Name a book with a food in its title', level: 2, src: { type: 'title', re: '\\b(apples?|oranges?|lemons?|cherr(y|ies)|peach(es)?|pears?|plums?|grapes?|berr(y|ies)|strawberr(y|ies)|bananas?|cake|cakes|pies?|bread|cookies?|chocolate|candy|sweets?|honey|tea|coffee|milk|eggs?|ham|soup|salt|sugar|spice|pudding|jam|butter|cheese|pickles?|tomato(es)?|potato(es)?|beans?|rice|wine|rum|whisk(e)?y|beer|gingerbread|marmalade|biscuits?|pizza|noodles?|dumplings?|tortillas?)\\b', minPop: 2000 } },
  { id: 'title-place', q: 'Name a book with a house, castle or island in its title', level: 2, src: { type: 'title', re: '\\b(house|houses|castle|castles|island|islands|palace|manor|hall|tower|towers|cottage|farm|garden|gardens|school|city|town|village|kingdom|forest|wood|woods|mountain|mountains|river|sea|ocean|lake|library|hotel|inn|abbey|street|road|park)\\b', minPop: 4000 } },

  /* ---------------- fictional things ---------------- */
  { id: 'fictional-detectives', q: 'Name a fictional detective', level: 1, src: { type: 'inst', classes: ['fictional detective'], fiction: true } },
  { id: 'fictional-dogs', q: 'Name a famous dog from a book, film or cartoon', level: 1, src: { type: 'inst', classes: ['fictional dog'], fiction: true } },
  { id: 'fictional-cats', q: 'Name a famous cat from a book, film or cartoon', level: 1, src: { type: 'inst', classes: ['fictional cat'], fiction: true, exclude: ["Schr\u00f6dinger's cat", 'Kerfu\u015b', 'Cat'] } },
  { id: 'fictional-horses', q: 'Name a famous fictional horse', level: 2, src: { type: 'inst', classes: ['fictional horse'], fiction: true } },
  { id: 'fictional-bears', q: 'Name a famous fictional bear', level: 2, src: { type: 'inst', classes: ['fictional bear'], fiction: true } },
  { id: 'fictional-robots', q: 'Name a famous robot from a book, film or TV show', level: 2, src: { type: 'inst', classes: ['fictional robot'], fiction: true } },
  { id: 'fictional-wizards', q: 'Name a fictional wizard', level: 1, src: { type: 'inst', classes: ['wizard'], fiction: true } },
  { id: 'fictional-schools', q: 'Name a fictional school', level: 2, src: { type: 'inst', classes: ['fictional school'], fiction: true } },
  { id: 'fictional-places', q: 'Name a fictional place from a book', level: 1, src: { type: 'places', minPop: 1500 } },
];

export const DESC = {
  author: W,
  series: /series|novels|books|trilogy|sequence/i,
  universe: /fictional|universe|franchise|world|continent/i,
};

/* ---------------- the pool from NEW_DAY on (js/rules.js): no author prompts, easy for everyone ----------------
 * Prompts above keep their `level`, which only replays the launch days. The new pool is set by `pool` ('daily' | 'sequel')
 * and `cat` (a theme: no day gets two prompts of the same theme when it can be helped). */
const KEEP = {
  'chars-harry-potter': ['daily', 'potter'], 'chars-tolkien': ['daily', 'chars'], 'chars-narnia': ['daily', 'chars'], 
  'chars-dahl': ['daily', 'kids'], 'chars-seuss': ['daily', 'kids'], 'chars-pooh': ['daily', 'kids'], 'chars-peter-pan': ['daily', 'chars'],
  'chars-oz': ['daily', 'chars'], 'chars-sherlock': ['daily', 'chars'], 'chars-hunger-games': ['daily', 'chars'], 'chars-percy-jackson': ['daily', 'chars'],
  // Twilight, Game of Thrones and scary books: replaced by the hand-picked 'twilight-chars', 'got-chars' and 'books-scary'
  'book-to-movie': ['daily', 'books'], 'book-to-tv': ['daily', 'books'], 'book-to-animated': ['daily', 'books'],
  // fairy tales and Alice: replaced by the hand-picked 'fairy-tale-titles' and 'alice-characters'; fictional dogs and cats: replaced by the hand-picked 'dogs' and 'cats'
  'picture-books': ['sequel', 'kids'], 'fantasy-books': ['sequel', 'books'], 'scifi-books': ['sequel', 'books'],
  'mystery-books': ['sequel', 'books'], 'dystopian-books': ['sequel', 'books'], 'shakespeare-plays': ['sequel', 'books'],
  'chars-shakespeare': ['sequel', 'chars'], 'chars-austen': ['sequel', 'chars'], 'chars-dickens': ['sequel', 'chars'], 'chars-christie': ['sequel', 'chars'],
  'chars-discworld': ['sequel', 'chars'], 'chars-potter-beatrix': ['sequel', 'kids'],   // graphic novels: replaced by the hand-picked 'famous-graphic-novels'
};
for (const p of PROMPTS) if (KEEP[p.id]) [p.pool, p.cat] = KEEP[p.id];

// hand-picked lists (tools/answers/easy/*.json): [{ id, q, cat, level: 1 daily | 2 sequel, items: [{ t: Wikipedia title, a: [aliases] }] }]
{
  const fs = await import('node:fs'), path = await import('node:path');
  const dir = path.join(path.dirname(new URL(import.meta.url).pathname), 'easy');
  const taken = new Set(PROMPTS.map((p) => p.id));
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      if (taken.has(e.id)) continue; taken.add(e.id);
      PROMPTS.push({ id: e.id, q: e.q, pool: e.level === 2 ? 'sequel' : 'daily', cat: String(e.cat || 'misc').split('-')[0], ...(e.since ? { since: e.since } : {}), src: { type: 'fixed', items: e.items } });
    }
  }
}
