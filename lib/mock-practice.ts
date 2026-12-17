type Item = { paper: string; topic: string; difficulty: number; qid: string };
type Progress = { submission_id?: string | null; status?: string | null };

export type MockSet<T> = {
  label: string;
  questions: T[];
  previous: Map<string, string | null | undefined>;
};

// No marks, answers or student identifiers are passed between the two tabs.
export function mockSet<T extends Item>(
  exam: 'tmua' | 'esat', key: string | null, catalogue: T[],
  progress: Record<string, Progress>, attempted: (id: string) => boolean,
): MockSet<T> | undefined {
  if (!key) return;
  const paper = /^paper([12])$/.exec(key);
  const topic = /^topic([1-9]|10|11)$/.exec(key);
  const moduleName = new Map([
    ['maths1', 'Mathematics 1'], ['maths2', 'Mathematics 2'],
    ['physics', 'Physics'], ['biology', 'Biology'], ['chemistry', 'Chemistry'],
  ]).get(key);

  const candidates = catalogue.filter(q => exam === 'esat'
    ? !!moduleName && q.paper === 'ESAT ' + moduleName
    : paper ? q.paper === 'Paper ' + paper[1]
      : topic && q.topic.match(/^\s*(\d+)[_ .:-]/)?.[1] === topic[1]);
  if (candidates.length < 5) return;

  // Prefer fresh questions, then ones that still need review. Freeze this selection
  // for the session so saving an answer never removes or reorders a card.
  function rank(q: T) {
    if (!attempted(q.qid)) return 0;
    return progress[q.qid]?.status === 'correct' ? 2 : 1;
  }
  const questions = [2, 2, 3, 3, 4].map(level => {
    const [chosen] = candidates.sort((a, b) => rank(a) - rank(b)
      || Math.abs(a.difficulty - level) - Math.abs(b.difficulty - level));
    candidates.shift();
    return chosen;
  }).sort((a, b) => a.difficulty - b.difficulty);
  const label = moduleName || (paper ? questions[0].paper :
    questions[0].topic.replace(/^\s*\d+[_ .:-]+/, '').replaceAll('_', ' ').replaceAll('&amp;', '&'));
  return { label, questions, previous: new Map(questions.map(q => [q.qid, progress[q.qid]?.submission_id])) };
}

export function answersChecked<T extends Item>(set: MockSet<T>, progress: Record<string, Progress>) {
  return set.questions.filter(q => {
    const id = progress[q.qid]?.submission_id;
    return !!id && id !== set.previous.get(q.qid);
  }).length;
}
