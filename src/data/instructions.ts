/** What each lesson step asks, in Khmer. Each is read aloud (src/data/khmer-words-audio.json), so keep them in this one list. */
export const ASK = {
  newWord: 'ពាក្យថ្មី',
  listenPick: 'ស្ដាប់ រួចជ្រើសរូប',
  whatIsThis: 'តើនេះជាអ្វី?',
  readPick: 'អាន រួចជ្រើសរូប',
  readWordPick: 'អានពាក្យ រួចជ្រើសរូប',
  whatName: 'តើនេះហៅថាអ្វី?',
  whichEnglish: 'ពាក្យអង់គ្លេសមួយណា?',
  whatMeaning: 'មានន័យថាអ្វី?',
  pictureMatches: 'រូប និងពាក្យ ត្រូវគ្នាទេ?',
  firstLetter: 'ផ្ដើមដោយអក្សរអ្វី?',
  missingLetter: 'បាត់អក្សរអ្វី?',
  oddOne: 'មួយណាមិនមែនក្រុមនេះ?',
  whichSentence: 'អ្នកឮប្រយោគណា?',
  fillGap: 'បំពេញចន្លោះ',
  spell: 'ប្រកបពាក្យ',
  orderSentence: 'តម្រៀបប្រយោគ',
  tapToHear: 'ចុចលើប្រយោគ ដើម្បីស្ដាប់',
  memory: 'រកគូរូប និងពាក្យ',
  write: 'សរសេរពាក្យជាភាសាអង់គ្លេស',
  match: 'ផ្គូផ្គងពាក្យ និងរូប',
  rightAnswer: 'ជ្រើសចម្លើយត្រឹមត្រូវ',
} as const;

export const INSTRUCTIONS: string[] = Object.values(ASK);
