export type GameCategory =
  | 'faith'
  | 'bible'
  | 'culture'
  | 'general'
  | 'history'
  | 'technology'
  | 'relationships'
  | 'critical-thinking'
  | 'logic'
  | 'fun'
  | 'creative';

export type GameFormat =
  | 'knowledge'
  | 'guessing'
  | 'quick-thinking'
  | 'creative'
  | 'discussion';

export type GameDifficulty = 'easy' | 'medium' | 'hard';

export type GameDefinition = {
  id: string;
  title: string;
  description: string;
  categories: GameCategory[];
  format: GameFormat;
  difficulty: GameDifficulty;
  duration: string;
  emoji: string;
  available: boolean;
};

export const GAME_CATEGORIES: readonly { id: GameCategory; label: string }[] = [
  { id: 'faith', label: 'Faith & Christianity' },
  { id: 'bible', label: 'Bible Knowledge' },
  { id: 'culture', label: 'Culture & Society' },
  { id: 'general', label: 'General Knowledge' },
  { id: 'history', label: 'History & Personalities' },
  { id: 'technology', label: 'Technology & Innovation' },
  { id: 'relationships', label: 'Relationships & Everyday Life' },
  { id: 'critical-thinking', label: 'Critical Thinking' },
  { id: 'logic', label: 'Logic & Riddles' },
  { id: 'fun', label: 'Fun & Random' },
  { id: 'creative', label: 'Creative Challenges' },
];

export const GAME_FORMATS: readonly { id: GameFormat | 'all'; label: string }[] = [
  { id: 'all', label: 'All formats' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'guessing', label: 'Guessing' },
  { id: 'quick-thinking', label: 'Quick thinking' },
  { id: 'creative', label: 'Creative' },
  { id: 'discussion', label: 'Discussion' },
];

export const GAME_CATALOG: readonly GameDefinition[] = [
  {
    id: 'trivia-sprint',
    title: 'Trivia Sprint',
    description: 'A fast mixed-category quiz with timed questions, streaks and lifelines.',
    categories: ['general', 'culture', 'technology', 'history'],
    format: 'knowledge',
    difficulty: 'medium',
    duration: '3–5 min',
    emoji: '⚡',
    available: true,
  },
  {
    id: 'who-am-i',
    title: 'Who Am I?',
    description: 'Uncover a person or character from clues that get easier with each reveal.',
    categories: ['bible', 'history', 'culture', 'fun'],
    format: 'guessing',
    difficulty: 'medium',
    duration: '2–4 min',
    emoji: '🕵️',
    available: true,
  },
  {
    id: 'is-it-biblical',
    title: 'Is It Biblical?',
    description: 'Sort familiar claims into biblical, not biblical, or context matters.',
    categories: ['faith', 'bible', 'critical-thinking'],
    format: 'knowledge',
    difficulty: 'medium',
    duration: '3–5 min',
    emoji: '📖',
    available: true,
  },
  {
    id: 'bible-or-bluff',
    title: 'Bible or Bluff?',
    description: 'Make a quick call on whether a statement is supported by scripture.',
    categories: ['faith', 'bible'],
    format: 'quick-thinking',
    difficulty: 'easy',
    duration: '2–4 min',
    emoji: '🤔',
    available: true,
  },
  {
    id: 'bible-a-z',
    title: 'Bible A–Z Challenge',
    description: 'Race the clock to name biblical people, places and ideas by letter.',
    categories: ['faith', 'bible', 'fun'],
    format: 'quick-thinking',
    difficulty: 'hard',
    duration: '2–3 min',
    emoji: '🔤',
    available: true,
  },
  {
    id: 'no-yes-or-no',
    title: 'Don’t Say Yes or No',
    description: 'Think around the obvious answer in a rapid-fire verbal challenge.',
    categories: ['relationships', 'fun', 'critical-thinking'],
    format: 'quick-thinking',
    difficulty: 'medium',
    duration: '2–4 min',
    emoji: '🙊',
    available: true,
  },
  {
    id: 'explain-in-30',
    title: 'Explain It in 30 Seconds',
    description: 'Make a topic make sense before the countdown runs out.',
    categories: ['general', 'culture', 'technology', 'critical-thinking'],
    format: 'creative',
    difficulty: 'medium',
    duration: '30 sec per prompt',
    emoji: '🎙️',
    available: true,
  },
  {
    id: 'complete-scripture',
    title: 'Complete the Scripture',
    description: 'Recall the missing words and explore a verse in context.',
    categories: ['faith', 'bible'],
    format: 'knowledge',
    difficulty: 'medium',
    duration: '3–5 min',
    emoji: '📜',
    available: true,
  },
  {
    id: 'what-would-you-do',
    title: 'What Would You Do?',
    description: 'Consider a real-life scenario and compare different perspectives.',
    categories: ['relationships', 'culture', 'critical-thinking'],
    format: 'discussion',
    difficulty: 'medium',
    duration: '2–5 min',
    emoji: '💭',
    available: true,
  },
  {
    id: 'ten-second-debate',
    title: '10-Second Debate',
    description: 'Choose a side and make your case before the timer ends.',
    categories: ['culture', 'critical-thinking', 'fun'],
    format: 'discussion',
    difficulty: 'hard',
    duration: '10 sec per prompt',
    emoji: '🗣️',
    available: true,
  },
  {
    id: 'quick-fire',
    title: 'Quick Fire Questions',
    description: 'Answer fast-paced questions before the clock runs out.',
    categories: ['general', 'fun', 'logic'],
    format: 'quick-thinking',
    difficulty: 'easy',
    duration: '2–4 min',
    emoji: '⚡',
    available: true,
  },
  {
    id: 'would-you-rather',
    title: 'Would You Rather?',
    description: 'Pick between two fun, surprising choices and compare perspectives.',
    categories: ['fun', 'relationships', 'culture'],
    format: 'discussion',
    difficulty: 'easy',
    duration: '2–3 min',
    emoji: '🤔',
    available: true,
  },
  {
    id: 'complete-the-statement',
    title: 'Complete the Statement',
    description: 'Find the missing word and complete each familiar statement.',
    categories: ['general', 'culture', 'logic'],
    format: 'knowledge',
    difficulty: 'easy',
    duration: '2–4 min',
    emoji: '✍️',
    available: true,
  },
  {
    id: 'fact-or-fiction',
    title: 'Fact or Fiction',
    description: 'Separate surprising facts from believable fiction.',
    categories: ['general', 'critical-thinking', 'fun'],
    format: 'quick-thinking',
    difficulty: 'medium',
    duration: '2–4 min',
    emoji: '🕵️',
    available: true,
  },
  {
    id: 'hot-takes',
    title: 'Hot Takes',
    description: 'Choose a side on lively opinions—no answer is marked wrong.',
    categories: ['culture', 'relationships', 'critical-thinking'],
    format: 'discussion',
    difficulty: 'medium',
    duration: '2–4 min',
    emoji: '🔥',
    available: true,
  },
  {
    id: 'guess-the-word',
    title: 'Guess the Word',
    description: 'Use clues to solve a word before the countdown ends.',
    categories: ['logic', 'general', 'fun'],
    format: 'guessing',
    difficulty: 'medium',
    duration: '2–4 min',
    emoji: '💡',
    available: true,
  },
  {
    id: 'one-minute-challenge',
    title: 'One-Minute Challenge',
    description: 'Complete a creative mini-challenge in sixty seconds.',
    categories: ['fun', 'creative', 'relationships'],
    format: 'creative',
    difficulty: 'easy',
    duration: '1 min per prompt',
    emoji: '⏱️',
    available: true,
  },
];
