export type BiblicalClassification = 'Biblical' | 'Not biblical' | 'Context matters';

export type BiblicalStatement = {
  id: string;
  statement: string;
  classification: BiblicalClassification;
  explanation: string;
  references: string[];
};

export const BIBLICAL_STATEMENTS: readonly BiblicalStatement[] = [
  {
    id: 'bethlehem',
    statement: 'Jesus was born in Bethlehem.',
    classification: 'Biblical',
    explanation: 'The Gospel accounts place Jesus’ birth in Bethlehem, in Judaea.',
    references: ['Matthew 2:1', 'Luke 2:4–7'],
  },
  {
    id: 'money-itself',
    statement: 'The Bible says that money itself is the root of all evil.',
    classification: 'Not biblical',
    explanation: 'The KJV wording in 1 Timothy 6:10 refers to “the love of money,” not money itself. The distinction matters.',
    references: ['1 Timothy 6:10'],
  },
  {
    id: 'good-samaritan',
    statement: 'Jesus told a parable commonly known as the Good Samaritan.',
    classification: 'Biblical',
    explanation: 'In response to a question about loving one’s neighbour, Jesus told a parable about a Samaritan who helped an injured traveller.',
    references: ['Luke 10:25–37'],
  },
  {
    id: 'moses-promised-land',
    statement: 'Moses crossed the Jordan River and entered the Promised Land.',
    classification: 'Not biblical',
    explanation: 'Moses was shown the land from Mount Nebo, but the account says he died before Israel crossed the Jordan.',
    references: ['Deuteronomy 34:1–5', 'Joshua 1:1–2'],
  },
  {
    id: 'noah-animals',
    statement: 'The account of Noah says exactly two of every kind of animal went on the ark.',
    classification: 'Context matters',
    explanation: 'Genesis 6 gives a two-of-every-kind instruction. Genesis 7 then distinguishes clean animals and birds, with additional animals specified. Read the passages together.',
    references: ['Genesis 6:19–20', 'Genesis 7:2–3'],
  },
  {
    id: 'david-goliath',
    statement: 'David defeated Goliath with a sling and a stone.',
    classification: 'Biblical',
    explanation: 'The narrative says David used a sling and a stone, and that Goliath fell after being struck.',
    references: ['1 Samuel 17:48–50'],
  },
  {
    id: 'special-days',
    statement: 'The New Testament gives every Christian the same rule about observing special days.',
    classification: 'Context matters',
    explanation: 'Passages such as Romans 14 and Colossians 2 address how believers regard days. Christians interpret how these passages apply in different ways, so avoid turning them into a blanket claim.',
    references: ['Romans 14:5–6', 'Colossians 2:16–17'],
  },
  {
    id: 'god-helps-themselves',
    statement: '“God helps those who help themselves” is a verse from the Bible.',
    classification: 'Not biblical',
    explanation: 'That wording is a popular proverb, not a quotation from a Bible verse.',
    references: [],
  },
];
