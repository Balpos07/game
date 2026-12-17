export type CommunityGameMode =
  | 'quick-fire'
  | 'would-you-rather'
  | 'complete-the-statement'
  | 'fact-or-fiction'
  | 'hot-takes'
  | 'guess-the-word'
  | 'one-minute-challenge';

export type CommunityPrompt = {
  id: string;
  category: string;
  prompt: string;
  options?: [string, string, string, string];
  correctOptionIndex?: number;
  isFact?: boolean;
  acceptedAnswers?: string[];
  choices?: [string, string];
};

export type CommunityGameConfig = {
  title: string;
  subtitle: string;
  category: string;
  duration: number | null;
  interaction: 'choice' | 'binary' | 'word' | 'choice-of-two' | 'opinion' | 'text';
  completionLabel: string;
};

export const COMMUNITY_GAME_CONFIG: Record<CommunityGameMode, CommunityGameConfig> = {
  'quick-fire': {
    title: 'Quick Fire Questions',
    subtitle: 'Answer fast and build a streak before the timer expires.',
    category: 'general',
    duration: 12,
    interaction: 'choice',
    completionLabel: 'correct answers',
  },
  'would-you-rather': {
    title: 'Would You Rather?',
    subtitle: 'Choose the option you would genuinely prefer—there is no wrong answer.',
    category: 'fun',
    duration: null,
    interaction: 'choice-of-two',
    completionLabel: 'choices made',
  },
  'complete-the-statement': {
    title: 'Complete the Statement',
    subtitle: 'Choose the word or phrase that makes the statement complete.',
    category: 'general',
    duration: 18,
    interaction: 'choice',
    completionLabel: 'correct statements',
  },
  'fact-or-fiction': {
    title: 'Fact or Fiction',
    subtitle: 'Decide whether each surprising statement is true or made up.',
    category: 'critical-thinking',
    duration: 12,
    interaction: 'binary',
    completionLabel: 'correct calls',
  },
  'hot-takes': {
    title: 'Hot Takes',
    subtitle: 'Choose a side, then see how your view compares with the next prompt.',
    category: 'discussion',
    duration: 20,
    interaction: 'opinion',
    completionLabel: 'takes shared',
  },
  'guess-the-word': {
    title: 'Guess the Word',
    subtitle: 'Read the clues and type the word you think they describe.',
    category: 'logic',
    duration: 30,
    interaction: 'word',
    completionLabel: 'words guessed',
  },
  'one-minute-challenge': {
    title: 'One-Minute Challenge',
    subtitle: 'Think quickly and complete each creative prompt within one minute.',
    category: 'creative',
    duration: 60,
    interaction: 'text',
    completionLabel: 'challenges completed',
  },
};

export const COMMUNITY_GAME_PROMPTS: Record<CommunityGameMode, readonly CommunityPrompt[]> = {
  'quick-fire': [
    { id: 'quick-nigeria-capital', category: 'Geography', prompt: 'What is the capital of Nigeria?', options: ['Lagos', 'Abuja', 'Kano', 'Ibadan'], correctOptionIndex: 1 },
    { id: 'quick-seven-days', category: 'Everyday knowledge', prompt: 'How many days are in one week?', options: ['5', '6', '7', '8'], correctOptionIndex: 2 },
    { id: 'quick-water', category: 'Science', prompt: 'Which chemical formula represents water?', options: ['CO₂', 'H₂O', 'O₂', 'NaCl'], correctOptionIndex: 1 },
    { id: 'quick-rainbow', category: 'Nature', prompt: 'How many colours are traditionally named in a rainbow?', options: ['5', '6', '7', '8'], correctOptionIndex: 2 },
    { id: 'quick-planet', category: 'Space', prompt: 'Which planet is known as the Red Planet?', options: ['Venus', 'Jupiter', 'Mars', 'Mercury'], correctOptionIndex: 2 },
  ],
  'would-you-rather': [
    { id: 'rather-travel', category: 'Adventure', prompt: 'Would you rather explore a new city or relax at a quiet beach?', choices: ['Explore a new city', 'Relax at a quiet beach'] },
    { id: 'rather-time', category: 'Everyday life', prompt: 'Would you rather have an extra hour every morning or every evening?', choices: ['An extra hour in the morning', 'An extra hour in the evening'] },
    { id: 'rather-skill', category: 'Fun', prompt: 'Would you rather instantly learn a new language or a musical instrument?', choices: ['Learn a language', 'Learn an instrument'] },
    { id: 'rather-food', category: 'Lifestyle', prompt: 'Would you rather cook a brilliant meal or discover a brilliant restaurant?', choices: ['Cook a brilliant meal', 'Discover a great restaurant'] },
  ],
  'complete-the-statement': [
    { id: 'complete-practice', category: 'Everyday wisdom', prompt: 'Practice makes ___.', options: ['perfect', 'speed', 'noise', 'friends'], correctOptionIndex: 0 },
    { id: 'complete-teamwork', category: 'Work & study', prompt: 'Teamwork makes the dream ___.', options: ['work', 'shine', 'grow', 'wait'], correctOptionIndex: 0 },
    { id: 'complete-listen', category: 'Relationships', prompt: 'Think before you ___.', options: ['speak', 'sleep', 'travel', 'laugh'], correctOptionIndex: 0 },
    { id: 'complete-kindness', category: 'Character', prompt: 'A little kindness goes a long ___.', options: ['way', 'time', 'road', 'story'], correctOptionIndex: 0 },
    { id: 'complete-learn', category: 'Learning', prompt: 'Every mistake is a chance to ___.', options: ['learn', 'hide', 'quit', 'worry'], correctOptionIndex: 0 },
  ],
  'fact-or-fiction': [
    { id: 'fact-octopus', category: 'Nature', prompt: 'An octopus has three hearts.', isFact: true },
    { id: 'fact-lightning', category: 'Science', prompt: 'Lightning never strikes the same place twice.', isFact: false },
    { id: 'fact-banana', category: 'Nature', prompt: 'Bananas are botanically classified as berries.', isFact: true },
    { id: 'fact-goldfish', category: 'Animals', prompt: 'Goldfish only remember things for three seconds.', isFact: false },
    { id: 'fact-honey', category: 'Food', prompt: 'Honey can stay edible for an extremely long time when stored properly.', isFact: true },
  ],
  'hot-takes': [
    { id: 'take-remote', category: 'Work & life', prompt: 'Remote work is better for most people than office work.' },
    { id: 'take-phone', category: 'Technology', prompt: 'Phones should be kept away during meals with friends.' },
    { id: 'take-school', category: 'Learning', prompt: 'Schools should start later in the morning.' },
    { id: 'take-books', category: 'Culture', prompt: 'A book is usually better than its screen adaptation.' },
    { id: 'take-failure', category: 'Personal growth', prompt: 'Failure teaches more than success.' },
  ],
  'guess-the-word': [
    { id: 'word-keyboard', category: 'Technology', prompt: 'I have keys but no locks. I have a space but no room. You can enter, but you cannot go outside. What am I?', acceptedAnswers: ['keyboard', 'a keyboard'] },
    { id: 'word-shadow', category: 'Riddles', prompt: 'I follow you everywhere, but disappear in the dark. What am I?', acceptedAnswers: ['shadow', 'a shadow'] },
    { id: 'word-map', category: 'Geography', prompt: 'I show places and roads, but I never travel. What am I?', acceptedAnswers: ['map', 'a map'] },
    { id: 'word-clock', category: 'Everyday objects', prompt: 'I have hands but cannot clap. What am I?', acceptedAnswers: ['clock', 'a clock', 'watch', 'a watch'] },
    { id: 'word-echo', category: 'Riddles', prompt: 'I repeat what you say but have no mouth. What am I?', acceptedAnswers: ['echo', 'an echo'] },
  ],
  'one-minute-challenge': [
    { id: 'minute-gratitude', category: 'Reflection', prompt: 'Name five things that made your week a little better.' },
    { id: 'minute-story', category: 'Creativity', prompt: 'Write a tiny story using the words “rain”, “bus”, and “surprise”.' },
    { id: 'minute-kindness', category: 'Community', prompt: 'List three small acts of kindness that cost nothing.' },
    { id: 'minute-goal', category: 'Personal growth', prompt: 'Describe one goal you can move forward today and the first step you will take.' },
  ],
};

export function isCommunityGameMode(value: string | undefined): value is CommunityGameMode {
  return Boolean(value && Object.prototype.hasOwnProperty.call(COMMUNITY_GAME_CONFIG, value));
}

export function chooseCommunityPrompts(mode: CommunityGameMode, itemIds?: string[], count = 3): CommunityPrompt[] {
  const source = COMMUNITY_GAME_PROMPTS[mode];
  if (itemIds?.length) {
    const byId = new Map(source.map(item => [item.id, item]));
    return itemIds.map(id => byId.get(id)).filter((item): item is CommunityPrompt => Boolean(item)).slice(0, count);
  }
  const shuffled = [...source];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
