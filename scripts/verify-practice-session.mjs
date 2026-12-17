// Run with node --experimental-strip-types scripts/verify-practice-session.mjs
import assert from 'node:assert/strict';
import { answersChecked, mockSet } from '../lib/mock-practice.ts';
import { clearPracticeLink, lastModule, loadSet, pendingIndex, rememberModule, rememberSet, startSet } from '../lib/practice-session.ts';

// A deliberate exit must clear only the bank launch fields. Leaving a set
// inside a dashboard should never rewrite that dashboard's navigation.
for (const query of ['followup=topic1&nextMock=2', 'followup=physics', 'qid=esat-17']) {
  const location = new URL('https://example.test/bank?src=one&' + query + '&src=two#review');
  const state = { section: 'bank' };
  let writes = 0;
  globalThis.window = { location, history: { state, replaceState(next, _, url) {
    assert.equal(next, state);
    writes++;
    location.href = url.href;
  } } };
  clearPracticeLink(true);
  assert.equal(writes, 0);
  clearPracticeLink(false);
  assert.equal(location.href, 'https://example.test/bank?src=one&src=two#review');
  clearPracticeLink(false);
  assert.equal(writes, 1);
}
delete globalThis.window;

const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  setItem: (key, value) => storage.set(key, value),
  getItem: key => storage.get(key) ?? null,
} });
const questions = Array.from({ length: 60 }, (_, n) => ({
  paper: n % 2 ? 'Paper 2' : 'Paper 1',
  qid: 'q-' + n, difficulty: 1 + Math.floor(n / 2) % 5,
  topic: '1_Algebra', content_version: 'v1',
}));
const modules = questions.map(q => ({ ...q, paper: q.paper === 'Paper 1' ? 'ESAT Physics' : 'ESAT Biology', content_version: 1 }));

for (const exam of ['tmua', 'esat']) {
  const pool = exam === 'tmua' ? questions : modules;
  const user = 'student-' + exam;
  const progress = {};
  const attempted = id => !!progress[id]?.submission_id;
  const set = startSet(exam, pool, progress, 'ESAT Physics', attempted);
  assert.equal(set.questions.length, 5);
  assert.equal(new Set(set.questions.map(q => q.qid)).size, 5);
  if (exam === 'tmua') assert.equal(new Set(set.questions.map(q => q.paper)).size, 2);
  else assert.ok(set.questions.every(q => q.paper === 'ESAT Physics'));
  rememberSet(exam, user, set);
  assert.equal(loadSet(exam, 'other', pool), undefined);
  assert.equal(loadSet(exam === 'tmua' ? 'esat' : 'tmua', user, pool), undefined);
  for (const [i, q] of set.questions.entries()) {
    assert.equal(pendingIndex(set, progress), i);
    progress[q.qid] = { submission_id: 'attempt-' + i, status: i ? 'correct' : 'wrong' };
    const resumed = loadSet(exam, user, [...pool].reverse());
    assert.deepEqual(resumed.questions, set.questions);
    assert.equal(answersChecked(resumed, progress), i + 1);
  }
  assert.equal(pendingIndex(set, progress), -1);
  assert.ok(startSet(exam, pool, progress, 'ESAT Physics', attempted).questions.every(q => !attempted(q.qid)));
  assert.equal(loadSet(exam, user, pool.filter(q => q !== set.questions[0])), undefined);
  assert.equal(loadSet(exam, user, pool.map(q => ({ ...q, content_version: 2 }))), undefined);

  const key = exam === 'tmua' ? 'topic1' : 'physics';
  const mock = { ...mockSet(exam, key, pool, progress, attempted), kind: 'mock', key };
  rememberSet(exam, user, mock);
  progress[mock.questions[1].qid] = { submission_id: 'new', status: 'correct' };
  const page = { kind: 'page', questions: pool.slice(0, 15), label: 'Topic',
    previous: new Map(pool.map(q => [q.qid, progress[q.qid]?.submission_id])) };
  rememberSet(exam, user, page);
  assert.equal(answersChecked(loadSet(exam, user, pool), progress), 0);
  const restored = loadSet(exam, user, pool, key);
  assert.deepEqual(restored.questions, mock.questions);
  assert.equal(answersChecked(restored, progress), 1);
  assert.equal(pendingIndex(restored, progress, 1), 2);
  assert.equal(startSet(exam, pool.slice(0, 4), progress, 'ESAT Physics', attempted), undefined);
}
rememberModule('me', 'ESAT Biology');
assert.equal(lastModule('me', modules), 'ESAT Biology');
assert.equal(lastModule('other', modules), undefined);
assert.equal(lastModule('me', questions), undefined);
for (const key of storage.keys()) storage.set(key, 'not valid JSON');
assert.equal(loadSet('tmua', 'student-tmua', questions), undefined);
Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('blocked'); } });
assert.equal(loadSet('tmua', 'me', questions), undefined);
assert.doesNotThrow(() => rememberSet('tmua', 'me', startSet('tmua', questions, {}, '', () => false)));
assert.doesNotThrow(() => rememberModule('me', 'ESAT Physics'));
console.log('Verified five-question sets, paper balance, ESAT module selection, account isolation, in-order resume, catalogue pages, clean link exits, refresh after a mock, changed content, and blocked storage.');
