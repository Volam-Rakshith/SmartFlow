// Question banks for the built-in Quiz app. The topic is picked from the user's words
// ("quiz about space", "maths quiz") — the general bank is used when nothing matches.
// Every question: q, options (4), answer (index into options), why (one-line explanation).

export interface QuizQuestion { q: string; options: string[]; answer: number; why: string }
export interface QuizBank { id: string; topic: string; match: RegExp; questions: QuizQuestion[] }

export const QUIZ_BANKS: QuizBank[] = [
  {
    id: 'space',
    topic: 'Space Quiz',
    match: /\b(?:space|planets?|solar\s+system|astronomy|stars?|galax(?:y|ies)|universe|moon|nasa|isro)\b/i,
    questions: [
      { q: 'Which planet is closest to the Sun?', options: ['Venus', 'Mercury', 'Mars', 'Earth'], answer: 1, why: 'Mercury orbits closest to the Sun, about 58 million km away.' },
      { q: 'What is the largest planet in our solar system?', options: ['Saturn', 'Neptune', 'Jupiter', 'Uranus'], answer: 2, why: 'Jupiter is so big that all the other planets could fit inside it.' },
      { q: 'Which planet is known as the Red Planet?', options: ['Mars', 'Venus', 'Mercury', 'Jupiter'], answer: 0, why: 'Iron oxide (rust) in its soil makes Mars look red.' },
      { q: 'What is the name of India’s first mission to Mars?', options: ['Chandrayaan', 'Gaganyaan', 'Mangalyaan', 'Aditya-L1'], answer: 2, why: 'Mangalyaan (Mars Orbiter Mission) reached Mars orbit in 2014.' },
      { q: 'How long does sunlight take to reach Earth?', options: ['About 8 seconds', 'About 8 minutes', 'About 8 hours', 'About 1 day'], answer: 1, why: 'Light travels about 150 million km from the Sun in roughly 8 minutes 20 seconds.' },
      { q: 'Which planet has the most famous rings?', options: ['Jupiter', 'Uranus', 'Saturn', 'Neptune'], answer: 2, why: 'Saturn’s rings are made of ice and rock and are visible with a small telescope.' },
      { q: 'What is the Moon’s gravity compared with Earth’s?', options: ['About the same', 'About one sixth', 'About half', 'Twice as strong'], answer: 1, why: 'You would weigh about one sixth as much on the Moon.' },
      { q: 'Which galaxy do we live in?', options: ['Andromeda', 'Milky Way', 'Whirlpool', 'Sombrero'], answer: 1, why: 'Our solar system is in one of the Milky Way’s spiral arms.' },
    ],
  },
  {
    id: 'science',
    topic: 'Science Quiz',
    match: /\b(?:science|physics|chemistry|biology|scientific|elements?|human\s+body)\b/i,
    questions: [
      { q: 'What is the chemical symbol for water?', options: ['O2', 'H2O', 'CO2', 'HO'], answer: 1, why: 'Water is two hydrogen atoms bonded to one oxygen atom.' },
      { q: 'What gas do plants take in for photosynthesis?', options: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Helium'], answer: 2, why: 'Plants use carbon dioxide, water and sunlight to make glucose and oxygen.' },
      { q: 'What is the hardest natural substance?', options: ['Gold', 'Iron', 'Diamond', 'Quartz'], answer: 2, why: 'Diamond is carbon arranged in a very strong crystal structure.' },
      { q: 'How many bones are in an adult human body?', options: ['186', '206', '226', '306'], answer: 1, why: 'Babies have around 300 bones; many fuse together, leaving 206.' },
      { q: 'What is the speed of light (approximately)?', options: ['300,000 km/s', '30,000 km/s', '3,000 km/s', '300 km/s'], answer: 0, why: 'Light travels about 299,792 km every second in a vacuum.' },
      { q: 'Which organ pumps blood around the body?', options: ['Lungs', 'Liver', 'Brain', 'Heart'], answer: 3, why: 'The heart beats about 100,000 times a day.' },
      { q: 'What is the centre of an atom called?', options: ['Electron', 'Nucleus', 'Proton', 'Shell'], answer: 1, why: 'The nucleus holds protons and neutrons; electrons move around it.' },
      { q: 'At what temperature does water boil at sea level?', options: ['90 °C', '100 °C', '110 °C', '120 °C'], answer: 1, why: 'At normal air pressure water boils at 100 °C (212 °F).' },
    ],
  },
  {
    id: 'computers',
    topic: 'Computer & Coding Quiz',
    match: /\b(?:computers?|coding|programming|tech(?:nology)?|software|internet|computer\s+science)\b/i,
    questions: [
      { q: 'What does CPU stand for?', options: ['Central Processing Unit', 'Computer Personal Unit', 'Central Program Utility', 'Core Power Unit'], answer: 0, why: 'The CPU carries out the instructions of a program.' },
      { q: 'What does HTML stand for?', options: ['Hyper Trainer Marking Language', 'HyperText Markup Language', 'High Text Machine Language', 'Hyperlink and Text Markup Language'], answer: 1, why: 'HTML describes the structure of web pages.' },
      { q: 'Which of these is a programming language?', options: ['HTTP', 'Python', 'USB', 'Wi-Fi'], answer: 1, why: 'Python is a popular, beginner-friendly programming language.' },
      { q: 'What is 1 kilobyte in bytes (decimal)?', options: ['100', '1,000', '10,000', '1,000,000'], answer: 1, why: 'In decimal (SI) units, kilo means 1,000.' },
      { q: 'What does RAM do?', options: ['Stores files permanently', 'Holds data while programs run', 'Connects to Wi-Fi', 'Cools the computer'], answer: 1, why: 'RAM is fast, temporary memory that is cleared when power is off.' },
      { q: 'Which symbol starts a comment in Python?', options: ['//', '#', '<!--', '--'], answer: 1, why: 'Everything after # on a line is ignored by Python.' },
      { q: 'What does a web browser do?', options: ['Writes code', 'Displays web pages', 'Builds computers', 'Stores electricity'], answer: 1, why: 'Browsers download HTML, CSS and JavaScript and show the page.' },
      { q: 'What is binary made of?', options: ['0s and 1s', 'Letters A–Z', 'Numbers 0–9', 'Colours'], answer: 0, why: 'Computers store everything as bits that are either 0 or 1.' },
    ],
  },
  {
    id: 'maths',
    topic: 'Maths Quiz',
    match: /\b(?:maths?|mathematics|arithmetic|algebra|times\s+tables?)\b/i,
    questions: [
      { q: 'What is 12 × 12?', options: ['124', '144', '154', '132'], answer: 1, why: '12 × 12 = 144, also called a gross.' },
      { q: 'What is the square root of 81?', options: ['7', '8', '9', '10'], answer: 2, why: '9 × 9 = 81.' },
      { q: 'What is 15% of 200?', options: ['15', '20', '30', '35'], answer: 2, why: '10% of 200 is 20 and 5% is 10, so 15% is 30.' },
      { q: 'How many degrees are in a triangle?', options: ['90', '180', '270', '360'], answer: 1, why: 'The three angles of any triangle add up to 180°.' },
      { q: 'What is the next prime number after 7?', options: ['9', '10', '11', '13'], answer: 2, why: '11 can only be divided by 1 and itself.' },
      { q: 'What is 7 + 8 × 2?', options: ['30', '23', '22', '16'], answer: 1, why: 'Multiply first: 8 × 2 = 16, then 7 + 16 = 23.' },
      { q: 'What is the value of π (pi) to two decimal places?', options: ['3.12', '3.14', '3.16', '3.41'], answer: 1, why: 'π ≈ 3.14159…' },
      { q: 'How many sides does a hexagon have?', options: ['5', '6', '7', '8'], answer: 1, why: '“Hexa” means six.' },
    ],
  },
  {
    id: 'india',
    topic: 'India Quiz',
    match: /\b(?:india|indian|bharat|hyderabad|telangana|states?\s+of\s+india)\b/i,
    questions: [
      { q: 'What is the capital of India?', options: ['Mumbai', 'New Delhi', 'Kolkata', 'Chennai'], answer: 1, why: 'New Delhi has been the capital since 1931.' },
      { q: 'Which is the national animal of India?', options: ['Lion', 'Elephant', 'Bengal tiger', 'Peacock'], answer: 2, why: 'The Bengal tiger has been the national animal since 1973.' },
      { q: 'Which city is famous for the Charminar?', options: ['Hyderabad', 'Jaipur', 'Lucknow', 'Agra'], answer: 0, why: 'The Charminar was built in Hyderabad in 1591.' },
      { q: 'How many states does India have (2024)?', options: ['26', '28', '29', '31'], answer: 1, why: 'India has 28 states and 8 union territories.' },
      { q: 'Who wrote India’s national anthem?', options: ['Bankim Chandra Chatterjee', 'Rabindranath Tagore', 'Sarojini Naidu', 'Subramania Bharati'], answer: 1, why: 'Rabindranath Tagore wrote “Jana Gana Mana”.' },
      { q: 'Which is the longest river in India?', options: ['Yamuna', 'Godavari', 'Ganga', 'Krishna'], answer: 2, why: 'The Ganga flows about 2,500 km through India.' },
      { q: 'When is India’s Independence Day?', options: ['26 January', '15 August', '2 October', '14 November'], answer: 1, why: 'India became independent on 15 August 1947.' },
      { q: 'In which year did Telangana become a separate state?', options: ['2000', '2014', '2009', '2019'], answer: 1, why: 'Telangana was formed on 2 June 2014, with Hyderabad as its capital.' },
    ],
  },
  {
    id: 'general',
    topic: 'General Knowledge Quiz',
    match: /./,
    questions: [
      { q: 'How many continents are there?', options: ['5', '6', '7', '8'], answer: 2, why: 'Africa, Antarctica, Asia, Australia, Europe, North America and South America.' },
      { q: 'Which is the largest ocean?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], answer: 3, why: 'The Pacific covers about a third of Earth’s surface.' },
      { q: 'How many days are in a leap year?', options: ['364', '365', '366', '367'], answer: 2, why: 'A leap year adds 29 February.' },
      { q: 'Which is the tallest mountain on Earth?', options: ['K2', 'Kangchenjunga', 'Mount Everest', 'Lhotse'], answer: 2, why: 'Everest is about 8,849 metres above sea level.' },
      { q: 'What is the fastest land animal?', options: ['Lion', 'Cheetah', 'Horse', 'Greyhound'], answer: 1, why: 'Cheetahs can sprint at around 100 km/h.' },
      { q: 'Which language has the most native speakers?', options: ['English', 'Hindi', 'Spanish', 'Mandarin Chinese'], answer: 3, why: 'Mandarin has over 900 million native speakers.' },
      { q: 'How many colours are in a rainbow?', options: ['5', '6', '7', '8'], answer: 2, why: 'Red, orange, yellow, green, blue, indigo and violet.' },
      { q: 'Which instrument has 88 keys?', options: ['Guitar', 'Piano', 'Violin', 'Flute'], answer: 1, why: 'A standard piano has 52 white and 36 black keys.' },
    ],
  },
];

export function quizBankFor(text: string): QuizBank {
  // "quiz about computers" — prefer the words after "about/on" when present.
  const focus = /\b(?:about|on|of)\s+(.{2,60})/i.exec(text)?.[1] ?? text;
  return QUIZ_BANKS.find((b) => b.id !== 'general' && b.match.test(focus))
    ?? QUIZ_BANKS.find((b) => b.id !== 'general' && b.match.test(text))
    ?? QUIZ_BANKS[QUIZ_BANKS.length - 1];
}
