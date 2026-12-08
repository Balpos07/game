export type ScriptureCompletion = {
  id: string;
  reference: string;
  beginning: string;
  missing: string;
  options: [string, string, string, string];
  correctOption: number;
  completion: string;
  context: string;
};

export const SCRIPTURE_COMPLETIONS: readonly ScriptureCompletion[] = [
  {
    id: 'psalm-23-1',
    reference: 'Psalm 23:1',
    beginning: 'The LORD is my shepherd; I shall not ___:',
    missing: 'want',
    options: ['want', 'fear', 'faint', 'stumble'],
    correctOption: 0,
    completion: 'The LORD is my shepherd; I shall not want.',
    context: 'Psalm 23 is a song of trust that pictures God as a shepherd who cares for the speaker.',
  },
  {
    id: 'john-3-16',
    reference: 'John 3:16',
    beginning: 'For God so loved the world, that he gave his only begotten ___:',
    missing: 'Son',
    options: ['Son', 'light', 'word', 'name'],
    correctOption: 0,
    completion: 'For God so loved the world, that he gave his only begotten Son.',
    context: 'Jesus speaks with Nicodemus about new birth, belief, and God’s love for the world.',
  },
  {
    id: 'proverbs-3-5',
    reference: 'Proverbs 3:5',
    beginning: 'Trust in the LORD with all thine ___;',
    missing: 'heart',
    options: ['heart', 'strength', 'mind', 'understanding'],
    correctOption: 0,
    completion: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.',
    context: 'This proverb encourages trust in God rather than relying only on one’s own understanding.',
  },
  {
    id: 'isaiah-40-31',
    reference: 'Isaiah 40:31',
    beginning: 'But they that wait upon the LORD shall renew their ___;',
    missing: 'strength',
    options: ['strength', 'hope', 'youth', 'peace'],
    correctOption: 0,
    completion: 'But they that wait upon the LORD shall renew their strength.',
    context: 'Isaiah 40 offers comfort and speaks of God’s enduring strength.',
  },
  {
    id: 'matthew-5-9',
    reference: 'Matthew 5:9',
    beginning: 'Blessed are the ___:',
    missing: 'peacemakers',
    options: ['peacemakers', 'merciful', 'meek', 'pure in heart'],
    correctOption: 0,
    completion: 'Blessed are the peacemakers: for they shall be called the children of God.',
    context: 'This saying is part of the Beatitudes in Jesus’ Sermon on the Mount.',
  },
  {
    id: 'philippians-4-13',
    reference: 'Philippians 4:13',
    beginning: 'I can do all things through Christ which ___ me.',
    missing: 'strengtheneth',
    options: ['strengtheneth', 'guideth', 'comforteth', 'keepeth'],
    correctOption: 0,
    completion: 'I can do all things through Christ which strengtheneth me.',
    context: 'Paul writes about learning contentment in changing circumstances.',
  },
  {
    id: 'micah-6-8',
    reference: 'Micah 6:8',
    beginning: '…to do justly, and to love ___, and to walk humbly with thy God?',
    missing: 'mercy',
    options: ['mercy', 'wisdom', 'peace', 'truth'],
    correctOption: 0,
    completion: '…to do justly, and to love mercy, and to walk humbly with thy God?',
    context: 'Micah summarizes what the Lord requires in terms of justice, mercy, and humility.',
  },
  {
    id: 'romans-12-2',
    reference: 'Romans 12:2',
    beginning: '…be ye transformed by the renewing of your ___…',
    missing: 'mind',
    options: ['mind', 'spirit', 'heart', 'strength'],
    correctOption: 0,
    completion: '…be ye transformed by the renewing of your mind…',
    context: 'Paul urges the Roman believers toward transformed lives and discernment.',
  },
];
