export type BibleBluffPrompt = {
  id: string;
  statement: string;
  isBiblical: boolean;
  explanation: string;
  references: string[];
};

export const BIBLE_BLUFF_PROMPTS: readonly BibleBluffPrompt[] = [
  {
    id: 'light-of-world',
    statement: 'Jesus said, “I am the light of the world.”',
    isBiblical: true,
    explanation: 'This is recorded as a saying of Jesus in John’s Gospel.',
    references: ['John 8:12'],
  },
  {
    id: 'jerusalem-birth',
    statement: 'Jesus was born in Jerusalem.',
    isBiblical: false,
    explanation: 'The Gospel accounts place Jesus’ birth in Bethlehem, not Jerusalem.',
    references: ['Matthew 2:1', 'Luke 2:4–7'],
  },
  {
    id: 'jonah-prayed',
    statement: 'Jonah prayed to God from inside the great fish.',
    isBiblical: true,
    explanation: 'The book of Jonah records his prayer from inside the fish.',
    references: ['Jonah 1:17', 'Jonah 2:1'],
  },
  {
    id: 'psalms-new-testament',
    statement: 'The Book of Psalms is in the New Testament.',
    isBiblical: false,
    explanation: 'Psalms is part of the Old Testament.',
    references: ['Luke 20:42', 'Acts 1:20'],
  },
  {
    id: 'solomon-temple',
    statement: 'Solomon built the temple in Jerusalem.',
    isBiblical: true,
    explanation: 'The account of the temple’s construction is given during Solomon’s reign.',
    references: ['1 Kings 6:1', '1 Kings 6:14'],
  },
  {
    id: 'five-loaves',
    statement: 'Jesus fed five thousand men with five loaves and two fishes.',
    isBiblical: true,
    explanation: 'The Gospel accounts describe the feeding of the five thousand with five loaves and two fishes.',
    references: ['Matthew 14:17–21', 'John 6:9–13'],
  },
  {
    id: 'paul-twelve',
    statement: 'Paul was one of the original twelve apostles chosen by Jesus.',
    isBiblical: false,
    explanation: 'The Gospels name the twelve disciples before Paul’s later conversion and calling as an apostle.',
    references: ['Luke 6:13–16', 'Acts 9:1–6'],
  },
  {
    id: 'david-first-king',
    statement: 'David was Israel’s first king.',
    isBiblical: false,
    explanation: 'Saul was made king before David.',
    references: ['1 Samuel 10:1', '2 Samuel 5:3'],
  },
];
