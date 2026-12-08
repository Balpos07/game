export type TextChallengePrompt = {
  id: string;
  prompt: string;
  category: string;
};

export type PerspectivePrompt = {
  id: string;
  scenario: string;
  category: string;
  perspectives: [string, string, string];
};

export type DebatePrompt = {
  id: string;
  statement: string;
  category: string;
};

export const NO_YES_NO_PROMPTS: readonly TextChallengePrompt[] = [
  { id: 'weekend', prompt: 'Would you enjoy an unexpected free day this week?', category: 'Everyday life' },
  { id: 'adventure', prompt: 'Would you try a new food if a friend recommended it?', category: 'Fun' },
  { id: 'morning', prompt: 'Are you usually the first person ready in a group?', category: 'Everyday life' },
  { id: 'travel', prompt: 'Could you pack for a trip in ten minutes?', category: 'Fun' },
  { id: 'music', prompt: 'Do you listen to music while doing chores?', category: 'Lifestyle' },
  { id: 'teamwork', prompt: 'Would you volunteer to lead a group project?', category: 'Work & study' },
];

export const EXPLAIN_TOPICS: readonly TextChallengePrompt[] = [
  { id: 'forgiveness', prompt: 'Explain forgiveness to someone who has never heard the word.', category: 'Faith & life' },
  { id: 'meaningful-talk', prompt: 'What makes a conversation feel meaningful?', category: 'Relationships' },
  { id: 'hospitality', prompt: 'Explain what hospitality means without using the word “welcome.”', category: 'Culture' },
  { id: 'algorithm', prompt: 'Explain an algorithm using an everyday example.', category: 'Technology' },
  { id: 'wisdom', prompt: 'How is wisdom different from simply knowing many facts?', category: 'Critical thinking' },
  { id: 'community', prompt: 'Describe one small thing that helps a community trust each other.', category: 'Society' },
];

export const WHAT_WOULD_YOU_DO_PROMPTS: readonly PerspectivePrompt[] = [
  {
    id: 'credit',
    scenario: 'A teammate presents an idea you contributed to, but forgets to mention your part. What would you do?',
    category: 'Work & study',
    perspectives: [
      'Speak with the teammate privately and explain how it affected you.',
      'Clarify your contribution calmly in the next team discussion.',
      'Ask a trusted manager or mentor for advice before deciding.',
    ],
  },
  {
    id: 'misunderstanding',
    scenario: 'A close friend sends a message that sounds hurtful, but you are not sure what they meant. How might you respond?',
    category: 'Relationships',
    perspectives: [
      'Ask them what they meant before assuming the worst.',
      'Tell them how the message landed and invite a conversation.',
      'Take some time to settle your feelings before replying.',
    ],
  },
  {
    id: 'tradition',
    scenario: 'At a gathering, someone makes a joke about a tradition that matters to another person. What could you do?',
    category: 'Culture & society',
    perspectives: [
      'Gently explain why the tradition matters to people in the room.',
      'Check in privately with the person who may have been hurt.',
      'Invite the group to talk about the joke and its impact together.',
    ],
  },
  {
    id: 'help',
    scenario: 'You notice a neighbour struggling with several heavy bags while you are already running late. What might you do?',
    category: 'Everyday life',
    perspectives: [
      'Offer a brief hand and explain that you have limited time.',
      'Ask if they would like help finding someone who is available.',
      'Check whether there is a safe way to assist without missing your commitment.',
    ],
  },
  {
    id: 'different-view',
    scenario: 'A group conversation turns tense because people disagree about a belief. How could you help?',
    category: 'Faith & perspective',
    perspectives: [
      'Ask each person to explain what shaped their view.',
      'Suggest pausing and returning to the topic when everyone feels calmer.',
      'Look for a shared value without pretending the disagreement disappeared.',
    ],
  },
];

export const DEBATE_PROMPTS: readonly DebatePrompt[] = [
  { id: 'social-media', statement: 'Social media does more good than harm.', category: 'Technology & society' },
  { id: 'four-day-week', statement: 'A four-day work week should become the norm.', category: 'Work & life' },
  { id: 'learning', statement: 'People learn more from failure than from success.', category: 'Personal growth' },
  { id: 'books', statement: 'Books are a better way to learn than short videos.', category: 'Culture & learning' },
  { id: 'community', statement: 'Strong communities matter more than individual success.', category: 'Society' },
  { id: 'technology', statement: 'Technology usually saves more time than it costs.', category: 'Technology' },
];
