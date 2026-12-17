import type { MockSet } from './mock-practice';

type Exam = 'tmua' | 'esat';
type Item = {
  qid: string; paper: string; topic: string; difficulty: number;
  content_version?: number | string;
};
type Progress = Record<string, { submission_id?: string | null; status?: string | null }>;

export type PracticeSet<T> = MockSet<T> & {
  kind: 'starter' | 'mock' | 'page';
  key?: string;
  cursor?: number;
};

export function startSet<T extends Item>(
  exam: Exam, questions: T[], progress: Progress, module: string,
  attempted: (id: string) => boolean,
): PracticeSet<T> | undefined {
  const pool = questions.filter(q => exam === 'tmua' || q.paper === module);
  if (pool.length < 5) return;
  // Pick a mix of papers without preferring repeat questions to unseen ones.
  function priority(q: T, paper: string, level: number) {
    const rank = !attempted(q.qid) ? 0 : progress[q.qid]?.status === 'correct' ? 2 : 1;
    return 100 * rank + (exam === 'tmua' && q.paper !== paper ? 10 : 0)
      + Math.abs(q.difficulty - level);
  }
  const selected = [2, 2, 3, 3, 4].map((level, index) => {
    const paper = index % 2 ? 'Paper 2' : 'Paper 1';
    const best = pool.reduce((a, b) => priority(a, paper, level) <= priority(b, paper, level) ? a : b);
    return pool.splice(pool.indexOf(best), 1)[0];
  });
  return {
    kind: 'starter',
    label: exam === 'tmua' ? 'TMUA practice' : module.replace(/^ESAT\s+/, ''),
    questions: selected,
    previous: new Map(selected.map(q => [q.qid, progress[q.qid]?.submission_id])),
  };
}

export function pendingIndex<T extends Item>(set: PracticeSet<T>, progress: Progress, start = set.cursor ?? 0) {
  const n = set.questions.length;
  for (let i = 0; i < n; i++) {
    const j = (start + i) % n;
    const id = set.questions[j].qid;
    const submission = progress[id]?.submission_id;
    if (!submission || submission === set.previous.get(id)) return j;
  }
  return -1;
}

// Only catalogue references and the original submission markers. Actual answers
// and their sync/invalidations remain entirely within the existing progress client.
const storageKey = (exam: Exam, user: string, mock?: string) =>
  'ts:practice:v1:' + JSON.stringify([exam, user, mock || null]);

export function rememberSet<T extends Item>(exam: Exam, user: string, set: PracticeSet<T>) {
  if (!user) return;
  const data = JSON.stringify({
    kind: set.kind, label: set.label, key: set.key, cursor: set.cursor,
    items: set.questions.map(q => [q.qid, q.content_version, set.previous.get(q.qid)]),
  });
  try {
    localStorage.setItem(storageKey(exam, user), data);
    if (set.kind === 'mock' && set.key) localStorage.setItem(storageKey(exam, user, set.key), data);
  } catch { /* Continue in memory if storage is blocked. */ }
}

export function loadSet<T extends Item>(
  exam: Exam, user: string, questions: T[], mock?: string,
): PracticeSet<T> | undefined {
  if (!user) return;
  try {
    const raw = localStorage.getItem(storageKey(exam, user, mock));
    if (!raw) return;
    const { kind, label, items, key, cursor } = JSON.parse(raw);
    if (!['starter', 'mock', 'page'].includes(kind) || typeof label !== 'string'
      || !Array.isArray(items) || !items.length || items.length > 15
      || (kind !== 'page' && items.length !== 5)
      || (cursor != null && (!Number.isInteger(cursor) || cursor < 0 || cursor >= items.length))
      || (kind === 'mock' && typeof key !== 'string') || (mock && (key !== mock || kind !== 'mock'))) return;
    const lookup = new Map(questions.map(q => [q.qid, q]));
    const selected: T[] = [];
    const previous = new Map<string, string | null>();
    for (const [id, version, submission] of items) {
      const q = lookup.get(id);
      if (!q || (q.content_version ?? null) !== version || previous.has(id)
        || !(submission === null || typeof submission === 'string')) return;
      selected.push(q);
      previous.set(id, submission);
    }
    return { kind, label, key, cursor, questions: selected, previous };
  } catch { return; }
}

export function rememberModule(user: string, module: string) {
  if (user && module !== 'all') {
    try { localStorage.setItem('ts:esat-module:v1:' + user, module); } catch { /* Optional. */ }
  }
}
export function lastModule(user: string, questions: Item[]) {
  try {
    const value = localStorage.getItem('ts:esat-module:v1:' + user);
    if (user && value && questions.some(q => q.paper === value)) return value;
  } catch { /* Prompt for a module. */ }
}

// A refresh should preserve the completed set for review. A new post-mock
// request on the same topic should offer fresh questions after completion.
export function linkedSet<T extends Item>(exam: Exam, user: string, key: string, questions: T[],
  progress: Progress, fresh: MockSet<T>): PracticeSet<T> {
  const existing = loadSet(exam, user, questions, key);
  if (existing && (pendingIndex(existing, progress) !== -1 ||
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload')) {
    return existing;
  }
  return { ...fresh, kind: 'mock', key };
}

// A linked set survives refresh while it is open. Once the student leaves
// it, the old link must not override a newer set on the next page load.
export function clearPracticeLink(embedded: boolean) {
  if (embedded) return;
  const url = new URL(window.location.href);
  const keys = ['followup', 'nextMock', 'qid'];
  if (!keys.some(key => url.searchParams.has(key))) return;
  for (const key of keys) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', url);
}
