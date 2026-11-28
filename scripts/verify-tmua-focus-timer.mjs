import assert from 'node:assert/strict';
import { QuestionFocusTimer, focusedQuestion, formatQuestionTime } from '../lib/tmua-focus-timer.ts';

const first = new QuestionFocusTimer();
first.focus(0);
assert.equal(first.read(3999).elapsedMs, 0);
assert.equal(first.read(3999).phase, 'waiting');
assert.equal(first.read(4000).phase, 'running');
assert.equal(first.read(4000).elapsedMs, 0);
assert.equal(first.read(7500).elapsedMs, 3500);
first.focus(8000); // Repeated scroll events must not restart the dwell.
assert.equal(first.read(8000).elapsedMs, 4000);
first.pause(8500);
assert.equal(first.read(100000).elapsedMs, 4500);
assert.equal(first.read(100000).phase, 'paused');

// Returning, switching tabs, closing a modal and remounting all require a fresh dwell.
first.focus(100000);
assert.equal(first.read(103999).elapsedMs, 4500);
first.pause(103999);
first.focus(200000);
assert.equal(first.read(205500).elapsedMs, 6000);
first.pause(205500);
const retained = new Map([['question-v1', first]]);
assert.equal(retained.get('question-v1').read(300000).elapsedMs, 6000);
first.reset();
assert.equal(first.read(300000).elapsedMs, 0);
assert.equal(first.read(300000).phase, 'paused');

const second = new QuestionFocusTimer();
second.focus(0);
second.pause(3000); // Skimming never adds time.
second.focus(6000);
second.pause(9000);
assert.equal(second.read(9000).elapsedMs, 0);
assert.equal(first.read(9000).elapsedMs, 0);
assert.equal(formatQuestionTime(0), '00:00');
assert.equal(formatQuestionTime(999), '00:00');
assert.equal(formatQuestionTime(61000), '01:01');
assert.equal(formatQuestionTime(3600000), '60:00');

const cards = [{top:-100,bottom:150}, {top:170,bottom:600}, {top:620,bottom:1200}];
assert.equal(focusedQuestion(cards, 140, 800), cards[1]);
assert.equal(focusedQuestion(cards, 700, 800), cards[2]);
assert.equal(focusedQuestion(cards, 1300, 1500), undefined);
assert.equal(focusedQuestion(cards, 800, 700), undefined);
assert.equal(focusedQuestion([], 0, 800), undefined);
const equal = [{top:0,bottom:300}, {top:300,bottom:600}];
assert.equal(focusedQuestion(equal, 0, 600, equal[1]), equal[1]);
assert.equal(focusedQuestion([{top:-800,bottom:1200}], 100, 800)?.bottom, 1200); // Tall question.
console.log('TMUA focus timer: dwell, pause/resume, independent clocks, reset, formatting and viewport selection passed.');
