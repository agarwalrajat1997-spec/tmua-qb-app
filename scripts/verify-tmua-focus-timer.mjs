import assert from 'node:assert/strict';
import { QuestionFocusTimer, focusedQuestion, formatQuestionTime, questionTimerKey, timerVisibilityKey } from '../lib/tmua-focus-timer.ts';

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

// Pausing saves milliseconds. A reloaded bank resumes the exact total without
// counting the closed-tab interval or losing the sub-second remainder.
const values = new Map();
let writes = 0;
const storage = {getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,value);writes++;}};
const key = questionTimerKey('student-a','q1','v1');
const persistent = new QuestionFocusTimer(key,storage);
persistent.focus(10);
persistent.pause(14635);
assert.equal(values.get(key),'10625');
const before = writes;
persistent.pause(15000);
assert.equal(writes,before,'Repeated paused updates do not write storage.');
const reloaded = new QuestionFocusTimer(key,storage);
assert.equal(reloaded.read(86400000).elapsedMs,10625);
assert.equal(reloaded.read(86400000).phase,'paused');
reloaded.focus(100);
assert.equal(reloaded.read(4099).elapsedMs,10625);
assert.equal(reloaded.read(5100).elapsedMs,11625);
reloaded.checkpoint(5100);
assert.equal(values.get(key),'11625');
assert.equal(reloaded.read(6100).elapsedMs,12625,'Checkpoint does not stop or double count the running clock.');
reloaded.pause(6100);
assert.equal(new QuestionFocusTimer(key,storage).read(0).elapsedMs,12625);
assert.equal(new QuestionFocusTimer(questionTimerKey('student-b','q1','v1'),storage).read(0).elapsedMs,0);
assert.equal(new QuestionFocusTimer(questionTimerKey('student-a','q2','v1'),storage).read(0).elapsedMs,0);
assert.equal(new QuestionFocusTimer(questionTimerKey('student-a','q1','v2'),storage).read(0).elapsedMs,0);
assert.notEqual(timerVisibilityKey('student-a'),timerVisibilityKey('student-b'));
reloaded.reset();
assert.equal(new QuestionFocusTimer(key,storage).read(0).elapsedMs,0,'Explicit retry resets the saved total.');
for(const invalid of ['NaN','Infinity','-1','1.5','bad',String(Number.MAX_SAFE_INTEGER+1)]){
  values.set(key,invalid);
  assert.equal(new QuestionFocusTimer(key,storage).read(0).elapsedMs,0);
}
const blocked = new QuestionFocusTimer(key,{getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}});
blocked.focus(0);blocked.pause(9000);
assert.equal(blocked.read(90000).elapsedMs,5000,'Blocked storage retains in-memory timing.');

const cards = [{top:-100,bottom:150}, {top:170,bottom:600}, {top:620,bottom:1200}];
assert.equal(focusedQuestion(cards, 140, 800), cards[1]);
assert.equal(focusedQuestion(cards, 700, 800), cards[2]);
assert.equal(focusedQuestion(cards, 1300, 1500), undefined);
assert.equal(focusedQuestion(cards, 800, 700), undefined);
assert.equal(focusedQuestion([], 0, 800), undefined);
const equal = [{top:0,bottom:300}, {top:300,bottom:600}];
assert.equal(focusedQuestion(equal, 0, 600, equal[1]), equal[1]);
assert.equal(focusedQuestion([{top:-800,bottom:1200}], 100, 800)?.bottom, 1200); // Tall question.
console.log('TMUA focus timer: dwell, saved pause/resume across reloads, periodic checkpoints, account/question/version isolation, blocked storage, retry reset, formatting and viewport selection passed.');
