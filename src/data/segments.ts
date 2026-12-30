/**
 * The Our Father split into its natural lines. Every language is aligned to
 * these ids, so the plain-English meaning of a line is the same everywhere.
 */
export type SegmentId =
  | 'address'
  | 'name'
  | 'kingdom'
  | 'will'
  | 'bread'
  | 'forgive'
  | 'temptation'
  | 'deliver'
  | 'doxology'
  | 'amen';

export interface Segment {
  id: SegmentId;
  /** Lines every text must have. The doxology is said in many churches, not all. */
  required: boolean;
  /** Short, beginner-friendly explanation in everyday English. */
  meaning: string;
}

export const SEGMENTS: readonly Segment[] = [
  {
    id: 'address',
    required: true,
    meaning:
      'We speak to God the way a child speaks to a loving parent — close to us, and greater than everything.',
  },
  {
    id: 'name',
    required: true,
    meaning: '“Hallowed” means treated as holy. We ask that God’s name be honoured, never used carelessly.',
  },
  {
    id: 'kingdom',
    required: true,
    meaning: 'We ask for God’s goodness, fairness and peace to grow in the world — starting with us.',
  },
  {
    id: 'will',
    required: true,
    meaning: 'We ask that what God wants — love and goodness — happens here on earth, as it already does in heaven.',
  },
  {
    id: 'bread',
    required: true,
    meaning: 'We ask for what we need today: food, and everything that keeps us going. Enough for today.',
  },
  {
    id: 'forgive',
    required: true,
    meaning:
      '“Trespasses” are the wrongs we do. We ask to be forgiven, and we promise to forgive the people who hurt us.',
  },
  {
    id: 'temptation',
    required: true,
    meaning: 'We ask for help when we feel pulled towards doing wrong, and to be spared tests that are too hard for us.',
  },
  {
    id: 'deliver',
    required: true,
    meaning: 'We ask to be kept safe from harm and from everything that is bad.',
  },
  {
    id: 'doxology',
    required: false,
    meaning: 'A closing line of praise: everything good belongs to God, always. Many churches add it; others leave it out.',
  },
  {
    id: 'amen',
    required: true,
    meaning: '“Amen” means “so be it” — a way of saying: yes, I mean this.',
  },
];

export const SEGMENT_IDS: readonly SegmentId[] = SEGMENTS.map((s) => s.id);
