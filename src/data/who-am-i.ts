export type WhoAmICharacter = {
  id: string;
  answer: string;
  acceptedAnswers: string[];
  category: string;
  clues: [string, string, string];
  explanation: string;
  references?: string[];
};

export const WHO_AM_I_CHARACTERS: readonly WhoAmICharacter[] = [
  {
    id: 'moses',
    answer: 'Moses',
    acceptedAnswers: ['moses'],
    category: 'Biblical figure',
    clues: [
      'As a baby, I was placed in a basket among the reeds by a river.',
      'I encountered God in a bush that burned without being consumed.',
      'I led the Israelites out of Egypt and received the commandments at Mount Sinai.',
    ],
    explanation: 'Moses led the Israelites out of Egypt. The Exodus account describes his early life, his call, and the giving of the commandments.',
    references: ['Exodus 2:1–10', 'Exodus 3:1–10', 'Exodus 19–20'],
  },
  {
    id: 'esther',
    answer: 'Esther',
    acceptedAnswers: ['esther', 'queen esther'],
    category: 'Biblical figure',
    clues: [
      'I was a Jewish woman who became queen in the Persian Empire.',
      'My cousin Mordecai raised me, and I kept my heritage private at first.',
      'I risked approaching the king to plead for the safety of my people.',
    ],
    explanation: 'Esther used her position as queen to speak to the king on behalf of the Jewish people.',
    references: ['Esther 2:5–7', 'Esther 2:17', 'Esther 4:13–16'],
  },
  {
    id: 'nelson-mandela',
    answer: 'Nelson Mandela',
    acceptedAnswers: ['nelson mandela', 'mandela'],
    category: 'Historical figure',
    clues: [
      'I was born in 1918 in South Africa and trained as a lawyer.',
      'I spent 27 years in prison for opposing apartheid.',
      'I became South Africa’s first democratically elected president in 1994.',
    ],
    explanation: 'Nelson Mandela became a leading figure in the movement against apartheid and later served as South Africa’s president.',
  },
  {
    id: 'marie-curie',
    answer: 'Marie Curie',
    acceptedAnswers: ['marie curie', 'curie', 'madame curie'],
    category: 'Scientist',
    clues: [
      'I was born Maria Skłodowska in Warsaw in 1867.',
      'My research helped establish the study of radioactivity.',
      'I became the first woman to win a Nobel Prize and won in two scientific fields.',
    ],
    explanation: 'Marie Curie won the 1903 Nobel Prize in Physics and the 1911 Nobel Prize in Chemistry.',
  },
  {
    id: 'ada-lovelace',
    answer: 'Ada Lovelace',
    acceptedAnswers: ['ada lovelace', 'lovelace', 'ada'],
    category: 'Historical figure',
    clues: [
      'I was a 19th-century English mathematician.',
      'I wrote detailed notes about Charles Babbage’s proposed Analytical Engine.',
      'My notes described a method for the machine that is often regarded as an early computer program.',
    ],
    explanation: 'Ada Lovelace’s published notes on the Analytical Engine included an algorithm and insights about the machine’s potential.',
  },
  {
    id: 'sherlock-holmes',
    answer: 'Sherlock Holmes',
    acceptedAnswers: ['sherlock holmes', 'holmes', 'sherlock'],
    category: 'Fictional character',
    clues: [
      'I am a fictional character created by Arthur Conan Doyle.',
      'I share rooms at 221B Baker Street with Dr. Watson.',
      'I solve mysteries through observation and deduction.',
    ],
    explanation: 'Sherlock Holmes first appeared in Arthur Conan Doyle’s 1887 novel A Study in Scarlet.',
  },
];
