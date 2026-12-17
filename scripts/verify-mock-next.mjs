// Run with node scripts/verify-mock-next.mjs. No live accounts, network or submissions.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(path, imports = {}) {
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  });
  assert.equal(compiled.diagnostics.length, 0, path);
  const context = { exports: {}, URL, Response, require(id) { assert.ok(id in imports, id); return imports[id]; } };
  vm.runInNewContext(compiled.outputText, context);
  return context.exports;
}

const { mockSet, answersChecked } = load('lib/mock-practice.ts');
const bank = Array.from({ length: 10 }, (_, i) => ({
  qid: 'q' + i, topic: '7_Calculus', paper: 'Paper 1', difficulty: 1 + (i % 5),
}));
bank.push({ qid: 'other', topic: '3_Geometry', paper: 'Paper 2', difficulty: 2 });
const progress = { q1: { submission_id: 'old', status: 'wrong' } };
const picked = mockSet('tmua', 'topic7', bank, progress, id => !!progress[id]);
assert.equal(picked.label, 'Calculus');
assert.equal(picked.questions.length, 5);
assert.equal(new Set(picked.questions.map(q => q.qid)).size, 5);
assert.ok(picked.questions.every(q => q.qid !== 'other' && q.qid !== 'q1'));
assert.equal(answersChecked(picked, progress), 0);
for (const q of picked.questions) progress[q.qid] = { submission_id: 'new-' + q.qid };
assert.equal(answersChecked(picked, progress), 5);
assert.equal(answersChecked(mockSet('tmua', 'paper1', bank, progress, () => true), progress), 0);
assert.equal(mockSet('tmua', 'paper2', bank, progress, () => false), undefined);
assert.equal(mockSet('esat', 'topic7', bank, progress, () => false), undefined);
assert.equal(mockSet('esat', 'physics', bank.map(q => ({...q, paper: 'ESAT Physics'})), {}, () => false).label, 'Physics');

let rows = [];
const user = { email: 'pupil@example.test' };
const query = {
  select() { return this; }, ilike() { return this; }, in() { return this; }, eq() { return this; },
  retry() { return { data: rows }; },
};
const { GET } = load('app/api/student/mock-next/route.ts', {
  '@/lib/supabase/server': { createSupabaseServerClient() {
    return { auth: { getUser: () => ({ data: { user } }) }, from: () => query };
  } },
});
async function access(exam = 'tmua') {
  const res = await GET(new Request('https://example.test/api/student/mock-next?exam=' + exam));
  assert.match(res.headers.get('Cache-Control'), /no-store/);
  return res.json();
}
const base = { ...user, access_source: 'tmua_free_trial', expires_at: null };
rows = [{ ...base, product: 'practice-tests' }, { ...base, product: 'tmua-question-bank' }];
const trial = await access();
assert.deepEqual(trial, { bank: true, practice: true, trial: true });
rows.push({ ...base, product: 'practice-tests', access_source: 'stripe' });
const paid = await access();
assert.equal(paid.trial, false);
rows[2].access_source = null;
assert.equal((await access()).trial, false);
rows = [{ ...base, product: 'tmua-question-bank', expires_at: '2001-01-01' }];
assert.equal((await access()).bank, false);
rows = [{ ...base, product: 'esat-question-bank', access_source: 'esat_free_trial' }];
assert.deepEqual(await access('esat'), { bank: true, practice: false, trial: true });

const offer = load('lib/january-offer.ts');
function render(value, exam = 'tmua') {
  const Complete = load('app/components/MockSetComplete.tsx', {
    '@/lib/january-offer': offer, './MockSetComplete.module.css': { default: {} },
    react: { useState: () => [value], useEffect() {} }, 'react/jsx-runtime': jsx,
  }).default;
  return renderToStaticMarkup(React.createElement(Complete, { exam, correct: 3 }));
}
for (const value of [paid, undefined, { bank: false }]) assert.doesNotMatch(render(value), /stripe|119|share=parent/);
const html = render(trial);
assert.equal(html.match(/buy\.stripe\.com/g)?.length, 1);
assert.match(html, /HOLIDAY119/);
assert.match(html, /share=parent/);
assert.match(html, /3 of 5 correct/);
assert.match(html, /dashboard[?]view=tmua&amp;section=practice/);
assert.match(render(paid, 'esat'), /esat[?]section=practice/);
assert.doesNotMatch(render({ bank: true, practice: false, trial: true }, 'esat'), /Browse practice tests/);
assert.doesNotMatch(render({ bank: false, practice: true }), /Browse practice tests/);
assert.doesNotMatch(html, /recommended test/i);
assert.match(html, /Browse practice tests/);
assert.ok(html.indexOf('Browse practice tests') < html.indexOf('buy.stripe.com'));

// Exercise each standalone results layout with the same score and row structure
// as the HTML templates. Capture every request and never allow a real network call.
const source = readFileSync('public/shared/mock-next.js', 'utf8');
function element(textContent = '') {
  return {
    isConnected: true, children: [], textContent,
    appendChild(node) { this.children.push(node); },
    after(node) { this.card = node; }, setAttribute() {},
    querySelector() {}, querySelectorAll() { return []; },
  };
}
async function run(path, selectors, anchor, expected, bankAccess = true) {
  const requests = [];
  const document = {
    head: element(), createElement: () => element(),
    querySelector: key => selectors[key], querySelectorAll: key => selectors[key] || [],
  };
  vm.runInNewContext(source, {
    location: { pathname: path }, document, MutationObserver: class { observe() {} },
    async fetch(url) { requests.push(url); return { ok: true, json: () => ({ bank: bankAccess }) }; },
  });
  await new Promise(resolve => setImmediate(resolve));
  if (!expected) { assert.equal(requests.length, 0); return; }
  assert.deepEqual(requests, ['/api/student/mock-next?exam=' + (path.startsWith('/esat') ? 'esat' : 'tmua')]);
  const links = anchor.card.children.filter(n => n.href && n.href !== '#solution-frame');
  const review = anchor.card.children.find(n => n.href === '#solution-frame');
  if (selectors['iframe#solution-frame[src]']) {
    assert.equal(review.textContent, 'See worked solutions');
    assert.equal(review.className, bankAccess ? 'ts-mock-review' : undefined);
  } else assert.equal(review, undefined);
  if (!bankAccess) { assert.equal(links.length, 0); return; }
  assert.equal(links.length, 1);
  assert.ok(links[0].href.endsWith('followup=' + expected), links[0].href);
  assert.equal(links[0].target, '_blank');
  assert.equal(links[0].rel, 'noopener noreferrer');
}
const section = element();
const topic = {
  'iframe#solution-frame[src]': element(),
  '.result-card .result-meta': section, '.result-card .result-score': element('17 / 20'),
  '.result-card .analysis-table tbody tr': Array.from({ length: 20 }).map((_, i) => ({ lastElementChild: element(i >= 6 && i <= 8 ? '✗' : '✓') })),
};
await run('/practice-tests/tests/p1-mock-01-algebra-sequences-functions-geometry.html', topic, section, 'topic3');
assert.equal(section.card.children.find(n => n.target).textContent, 'Practise your weakest topic');
await run('/practice-tests/tests/p1-mock-01-algebra-sequences-functions-geometry.html', topic, section, 'topic3', false);
// Two missed geometry questions and one of the two sequences questions.
// Sequences has lower accuracy despite fewer misses.
topic['.result-card .analysis-table tbody tr'] = Array.from({ length: 20 }, (_, i) => (
  { lastElementChild: element([5, 6, 13].includes(i) ? '✗' : '✓') }
));
await run('/practice-tests/tests/p1-mock-01-algebra-sequences-functions-geometry.html', topic, section, 'topic2');
topic['.result-card .analysis-table tbody tr'] = [];
await run('/practice-tests/tests/p1-mock-01-algebra-sequences-functions-geometry.html', topic, section, 'paper1');
assert.equal(section.card.children.find(n => n.target).textContent, 'Practise Paper 1');
const summary = element();
const headings = [18, 10].map((score, index) => ({
  textContent: 'Paper ' + (index + 1) + ' Analysis',
  nextElementSibling: { querySelector: () => element(score + ' / 20') },
  parentElement: { previousElementSibling: summary, querySelectorAll: () => [] },
}));
await run('/practice-tests/tests/full-specimen.html', { h2: headings }, summary, 'paper2');
assert.equal(summary.card.children.find(n => n.target).textContent, 'Practise your weakest paper');
const grid = element();
grid.querySelectorAll = () => ['Mathematics 1', 'Physics', 'Chemistry'].map((name, i) => ({
  querySelector: key => element(key === 'h3' ? name : (i === 1 ? 5 : 12) + ' / 27'),
}));
await run('/esat-practice-tests/tests/esat-mock-01/index.html', { '.result-grid': grid }, grid, 'physics');
assert.equal(grid.card.children.find(n => n.target).textContent, 'Practise your weakest module');
grid.parentElement = { querySelector: () => element('Test complete') };
grid.querySelectorAll = () => [{ firstChild: element('Mathematics 2'), querySelector: () => element('27 / 27') }];
await run('/esat-practice-tests/tests/oct/index.html', { '.finish-card .score-grid': grid }, grid, 'maths2');
assert.equal(grid.card.children[0].textContent, 'Full marks');
assert.equal(grid.card.children.find(n => n.target).textContent, 'Try 5 more questions');
grid.parentElement.querySelector = () => element('Attempt ended early');
await run('/esat-practice-tests/tests/oct/index.html', { '.finish-card .score-grid': grid }, grid);
console.log('PASS mock results, topic and module practice, entitlement checks, trial checkout and parent link');
