export type BibleLetterPrompt = {
  letter: string;
  answer: string;
  acceptedAnswers: string[];
  clue: string;
  reference: string;
  context?: string;
};

export const BIBLE_LETTER_PROMPTS: readonly BibleLetterPrompt[] = [
  { letter: 'A', answer: 'Abraham', acceptedAnswers: ['abraham', 'abram'], clue: 'God called me to leave my country and promised to make of me a great nation.', reference: 'Genesis 12:1–3' },
  { letter: 'B', answer: 'Boaz', acceptedAnswers: ['boaz'], clue: 'I was a relative of Naomi’s family who showed kindness to Ruth.', reference: 'Ruth 2:1–12' },
  { letter: 'C', answer: 'Caleb', acceptedAnswers: ['caleb'], clue: 'I was one of the spies who trusted that Israel could enter the promised land.', reference: 'Numbers 13:6, 30' },
  { letter: 'D', answer: 'Deborah', acceptedAnswers: ['deborah'], clue: 'I served as a judge and prophetess in Israel.', reference: 'Judges 4:4–6' },
  { letter: 'E', answer: 'Esther', acceptedAnswers: ['esther', 'queen esther'], clue: 'As queen in Persia, I risked approaching the king to plead for my people.', reference: 'Esther 4:13–16' },
  { letter: 'F', answer: 'Felix', acceptedAnswers: ['felix'], clue: 'I was a Roman governor who heard Paul speak about faith and judgment.', reference: 'Acts 24:24–27' },
  { letter: 'G', answer: 'Gideon', acceptedAnswers: ['gideon'], clue: 'An angel called me a mighty man of valour when I was hiding from the Midianites.', reference: 'Judges 6:11–16' },
  { letter: 'H', answer: 'Hannah', acceptedAnswers: ['hannah'], clue: 'I prayed for a child at the tabernacle and later brought Samuel to serve there.', reference: '1 Samuel 1:10–28' },
  { letter: 'I', answer: 'Isaac', acceptedAnswers: ['isaac'], clue: 'I was the son of Abraham and Sarah, born when they were old.', reference: 'Genesis 21:1–3' },
  { letter: 'J', answer: 'Joseph', acceptedAnswers: ['joseph'], clue: 'My brothers sold me, and I later interpreted Pharaoh’s dreams in Egypt.', reference: 'Genesis 37:28; 41:14–16' },
  { letter: 'K', answer: 'Kish', acceptedAnswers: ['kish'], clue: 'I was the father of Saul, Israel’s first king.', reference: '1 Samuel 9:1–2' },
  { letter: 'L', answer: 'Lydia', acceptedAnswers: ['lydia'], clue: 'I was a seller of purple from Thyatira who listened to Paul at Philippi.', reference: 'Acts 16:14–15' },
  { letter: 'M', answer: 'Mordecai', acceptedAnswers: ['mordecai'], clue: 'I raised Esther and urged her to speak for her people.', reference: 'Esther 2:7; 4:13–14' },
  { letter: 'N', answer: 'Naomi', acceptedAnswers: ['naomi'], clue: 'I returned to Bethlehem with Ruth after losing my husband and sons.', reference: 'Ruth 1:19–22' },
  { letter: 'O', answer: 'Obadiah', acceptedAnswers: ['obadiah'], clue: 'I hid one hundred of the LORD’s prophets from Jezebel.', reference: '1 Kings 18:3–4' },
  { letter: 'P', answer: 'Priscilla', acceptedAnswers: ['priscilla'], clue: 'With my husband Aquila, I helped explain the way of God more perfectly to Apollos.', reference: 'Acts 18:24–26' },
  { letter: 'Q', answer: 'Queen of Sheba', acceptedAnswers: ['queen of sheba', 'queen sheba'], clue: 'I came to test Solomon with hard questions and brought him gifts.', reference: '1 Kings 10:1–10' },
  { letter: 'R', answer: 'Ruth', acceptedAnswers: ['ruth'], clue: 'I left Moab with Naomi and gleaned in the fields of Boaz.', reference: 'Ruth 1:16–17; 2:2–3' },
  { letter: 'S', answer: 'Samuel', acceptedAnswers: ['samuel'], clue: 'As a boy serving in the temple, I heard the LORD call my name at night.', reference: '1 Samuel 3:1–10' },
  { letter: 'T', answer: 'Thomas', acceptedAnswers: ['thomas', 'doubting thomas'], clue: 'I asked to see the marks of the nails before I would believe Jesus had risen.', reference: 'John 20:24–29' },
  { letter: 'U', answer: 'Uzziah', acceptedAnswers: ['uzziah', 'azariah'], clue: 'I became king of Judah at sixteen and reigned in Jerusalem.', reference: '2 Chronicles 26:1–3' },
  { letter: 'V', answer: 'Vashti', acceptedAnswers: ['vashti'], clue: 'I was queen before Esther and refused the king’s command to appear at his feast.', reference: 'Esther 1:10–12' },
  { letter: 'W', answer: 'Wisdom', acceptedAnswers: ['wisdom'], clue: 'Proverbs personifies me as calling aloud in the streets.', reference: 'Proverbs 1:20–21' },
  { letter: 'X', answer: 'Xerxes', acceptedAnswers: ['xerxes'], clue: 'This historical name is commonly associated with Ahasuerus, the Persian king in Esther; the KJV text uses Ahasuerus.', reference: 'Esther 1:1', context: 'The identification is commonly made by historians but is not stated by name in the KJV text.' },
  { letter: 'Y', answer: 'Yoke', acceptedAnswers: ['yoke'], clue: 'Jesus invited the weary to take this upon them and learn of him.', reference: 'Matthew 11:28–30' },
  { letter: 'Z', answer: 'Zacchaeus', acceptedAnswers: ['zacchaeus'], clue: 'I was a chief publican who climbed a sycomore tree to see Jesus.', reference: 'Luke 19:1–10' },
];
