// All site content from Sam's "Website Ideas" doc. Edit here; the page renders from it.

// Where the booking form posts (e.g. a Formspree or backend URL).
// PLACEHOLDER: while empty, the form runs in demo mode and shows the success state without sending anything.
export const BOOKING_ENDPOINT = '';

// `start`/`end` are ISO dates. A show is "upcoming" until its end date has passed.
export const SHOWS = [
  {
    start: '2026-11-14', end: '2026-11-14',
    day: '14', month: 'Nov', year: '2026', time: '5–8 PM',
    venue: 'Cabin Creek Brewing', city: 'Georgetown, CO',
  },
  {
    start: '2027-01-01', end: '2027-01-31',
    day: 'Jan', month: '', year: '2027', time: 'Dates TBA',
    venue: 'Historic Schoolhouse', city: '',
    note: 'Musical Director of the play',
  },
];

export const SETS = [
  {
    name: 'Full Live Set',
    body: 'Original live-looped music, including some covers.',
    gear: ['Saxophone', 'Guitar', 'Bass', 'Keyboard', 'Synth', 'Drum machine'],
  },
  {
    name: 'Jazz Standards',
    body: 'A live-looped set of jazz standards.',
    gear: ['Alto saxophone', 'Guitar', 'Keyboards'],
  },
  {
    name: 'Acoustic Set',
    body: 'Folk, blues, and pop on acoustic guitar.',
    gear: ['Acoustic guitar'],
  },
  {
    name: 'DJ Style Dance Set',
    body: 'Upbeat live loops with live synth accompaniment.',
    gear: ['Electric guitar', 'Saxophone', 'Synth'],
  },
];

export const LESSONS = [
  'Saxophone', 'Guitar', 'Bass', 'Keyboard', 'Synth',
  'Band / group', 'Music production', 'Drum machine & looping',
];
export const LESSON_NOTES = {
  'Music production': 'Pro Tools, Logic',
};

export const CREDITS = [
  { years: '2027', role: 'Musical Director', who: 'Snow White, British pantomime comedy', where: 'Georgetown, CO' },
  { years: '2022–2025', role: 'Founder', who: 'Rocky Mountain Music School', where: 'Breckenridge, CO', note: 'Grant-funded after-school program with the Summit County School District' },
  { years: '2023', role: 'BA, Music Performance & Music Production', who: 'Berklee College of Music', where: 'Boston, MA' },
  { years: '2020–now', role: 'Bass', who: 'Saxon Sound', where: 'Georgetown, CO' },
  { years: '2020', role: 'Keys, synth, guitar, vocals, alto sax', who: 'Habilis', where: 'Nashville, TN' },
  { years: '2019–2020', role: 'Synth', who: 'Austin Campbell', where: 'Nashville, TN' },
  { years: '2018–2020', role: 'Keys, synth, guitar, alto sax', who: 'COCO', where: 'Nashville, TN' },
  { years: '2017–2020', role: 'Keys, synth, alto sax', who: 'Everyday Museum', where: 'Nashville, TN' },
];
