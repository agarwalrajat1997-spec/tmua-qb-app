import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ESAT_MODULES, filterESATQuestions, topicKey, compareTopics, normalizeESATDetail, questionMedia, importedPageAssets } from '../lib/esat-bank.ts';
import { mergeProgressSources, loadProgress, saveQuestionProgress, flushPendingProgress, AccountChangedError } from '../lib/esat-bank-progress.ts';

const q1 = {qid:'ESAT-M1-A',id:'uuid-a',paper:ESAT_MODULES[0],topic:'1_Algebra',subtopic:'Functions',difficulty:3,display_order:101};
const q2 = {...q1,qid:'ESAT-M2-A',id:'uuid-b',paper:ESAT_MODULES[1],difficulty:1,display_order:990};
const q3 = {...q1,qid:'ESAT-M1-B',id:'uuid-c',difficulty:1,display_order:102};
const questions=[q1,q2,q3];
const base={module:'all',topic:'all',subtopic:'all',difficulty:'all',status:'all',search:''};
assert.notEqual(topicKey(q1),topicKey(q2),'same topic name must not mix modules');
assert.deepEqual(filterESATQuestions(questions,{}, {...base,topic:topicKey(q1)}).map(q=>q.qid),[q3.qid,q1.qid]);
assert.deepEqual(filterESATQuestions(questions,{}, {...base,module:ESAT_MODULES[1]}).map(q=>q.qid),[q2.qid]);
assert.deepEqual(filterESATQuestions(questions,{[q1.qid]:{status:'wrong',selected_answer:'A'},[q3.qid]:{flagged:true}}, {...base,status:'review'}).map(q=>q.qid),[q1.qid]);
assert.deepEqual(filterESATQuestions(questions,{[q3.qid]:{flagged:true}}, {...base,status:'saved'}).map(q=>q.qid),[q3.qid]);
assert.equal(filterESATQuestions(questions,{}, {...base,search:'  ESAT-M2-A  '}).length,1);
assert.deepEqual(['P7. Radioactivity','P2. Magnetism','P1. Electricity'].sort(compareTopics),['P1. Electricity','P2. Magnetism','P7. Radioactivity']);
const detail={...q1,prompt_html:'<p>Question</p><img src="https://example.com/a.png">',options:[{label:'A',html:'<p>1</p>'}],answer:' a ',solution_html:'<p>Explanation</p>',nice_tip_html:'',page_assets:['https://example.com/a.png','https://example.com/b.png','https://example.com/b.png','javascript:alert(1)']};
assert.equal(normalizeESATDetail(detail,q1).answer,'A');
const image = '<p><img src="/diagram.png" alt="Rising line"></p>';
const optionHtml = ['.' + image, '()' + image, 'Gradient = 0.5' + image, '(x)' + image, '<p>0.5</p>'];
const imageDetail = {...detail, options:optionHtml.map((html,i) => ({label:String.fromCharCode(65+i),html}))};
assert.deepEqual(normalizeESATDetail(imageDetail,q1).options.map(o => o.html),
  [image, image, 'Gradient = 0.5' + image, '(x)' + image, '<p>0.5</p>']);
assert.throws(()=>normalizeESATDetail({...detail,qid:q2.qid},q1),/does not match/);
assert.deepEqual(questionMedia(detail),[{url:'https://example.com/b.png',label:'Question diagram'}]);
assert.deepEqual(questionMedia({...detail,page_assets:['/esat-question-bank/physics/images/diagram.png','//untrusted.example/image.png']}),[{url:'/esat-question-bank/physics/images/diagram.png',label:'Question diagram'}]);
// Imported pages may contain both the question figures and the worked answer.
const assets = [{url:'/diagram.png'}, '/reference.png'];
const fromSolution = {original_question_text:'Find the distance.', original_solution_text:'\\begin{tikzpicture}'};
assert.deepEqual(importedPageAssets(assets, image, fromSolution), ['/reference.png']);
assert.deepEqual(importedPageAssets(assets, image, {...fromSolution,original_question_text:'\\includegraphics{net}'}), assets);
assert.deepEqual(importedPageAssets(assets, image), assets, 'Without provenance a shared figure may be essential.');
assert.deepEqual(questionMedia({...imageDetail,page_assets:assets}), [{url:'/reference.png',label:'Question diagram'}],
  'Never duplicate an option graph above the choices.');

const merged=mergeProgressSources(questions,{[q1.qid]:{status:'wrong',selected_answer:'B',flagged:false,updated_at:'2026-11-30T13:00:00Z'}},{parsed:{answers:{[q1.qid]:{selected:'A',checked:true,isCorrect:true,flagged:true,updated_at:'2026-11-29T13:00:00Z'},'1':{selected:'E',checked:true,isCorrect:true},'102':{selected:'E'}}}});
assert.equal(merged[q1.qid].selected_answer,'B');
assert.equal(merged[q1.qid].flagged,false);
assert.equal(merged[q3.qid],undefined,'numeric positions must not become canonical identities');
assert.equal(mergeProgressSources(questions,{'uuid-b':{status:'correct',selected_answer:'A'}},null)[q2.qid].status,'correct');

const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k),key:i=>[...storage.keys()][i],get length(){return storage.size;}};
let owner='student-a',failCanonical=false,failCompact=false;
let requests=[];const rows={},compact={};
globalThis.fetch=async(url,init={})=>{
  const body=init.body?JSON.parse(init.body):null;
  requests.push({url,body});
  if(body&&body.expected_user_id!==owner)return Response.json({error:'ACCOUNT_CHANGED',code:'ACCOUNT_CHANGED'},{status:409});
  if(url.includes('/progress/load'))return Response.json({ok:true,user_id:owner,progress:rows[owner]||{}});
  if(!body)return Response.json({ok:true,user_id:owner,data:{parsed:{answers:compact[owner]||{}}}});
  if(url.endsWith('/save')){
    if(failCanonical)return Response.json({error:'offline'},{status:503});
    assert.equal(body.product,'esat-question-bank');assert.equal(body.identity_version,'esat-qid-v1');
    for(const row of body.updates){assert(questions.some(q=>q.qid===row.question_id));(rows[owner]??={})[row.question_id]=row;}
  }else {if(failCompact)return Response.json({error:'offline'},{status:503});Object.assign(compact[owner]??={},body.patch.answers);}
  return Response.json({ok:true,user_id:owner});
};
await loadProgress(owner,questions);
failCompact=true;
let result=await saveQuestionProgress(owner,q1,{status:'correct',selected_answer:'A',flagged:true,submission_id:`esat-qid-v1|${q1.qid}|test-one`,answer_elapsed_seconds:31,answer_submitted_at:'2026-11-30T15:00:00Z'});
assert.equal(result.syncState,'offline');
assert.equal(rows[owner][q1.qid].flagged,true);
const canonicalCalls=requests.filter(r=>r.url.endsWith('/save')).length;
failCompact=false;await flushPendingProgress(owner);
assert.equal(requests.filter(r=>r.url.endsWith('/save')).length,canonicalCalls,'retry only the unacknowledged compact mirror');
assert.equal(compact[owner][q1.qid].selected,'A');
const savedId=rows[owner][q1.qid].submission_id;
await saveQuestionProgress(owner,q1,{flagged:false});
assert.equal(rows[owner][q1.qid].submission_id,savedId,'bookmark edits must not manufacture attempts');
assert.equal(compact[owner][q1.qid].flagged,false);
assert.equal(compact[owner][q1.qid].checked,true);
failCanonical=true;
result=await saveQuestionProgress(owner,q3,{status:'wrong',selected_answer:'B',flagged:true});
assert.equal(result.syncState,'offline');
result=await loadProgress(owner,questions);
assert.equal(result.progress[q3.qid].selected_answer,'B','pending local work survives an older cloud response');
owner='student-b';await loadProgress(owner,questions);
assert.equal(compact[owner]?.[q3.qid],undefined,'pending work cannot cross accounts');
await assert.rejects(()=>flushPendingProgress('student-a'),AccountChangedError);
assert([...storage.keys()].some(k=>k.startsWith('ts-esat-bank-v1:student-a:pending:')),'account conflict retains original journal');

owner='student-c';failCanonical=false;
const oldKey=`ts_qb_submission_outbox_v3:${owner}:retained`;
storage.set(oldKey,JSON.stringify({created:Date.now(),body:JSON.stringify({expected_user_id:owner,product:'esat-question-bank',identity_version:'esat-qid-v1',updates:[{question_id:q2.qid,status:'wrong',selected_answer:'C',flagged:true,submission_id:'historical-event',answer_elapsed_seconds:22}]})}));
result=await loadProgress(owner,questions);
assert.equal(result.progress[q2.qid].selected_answer,'C');
assert.equal(rows[owner][q2.qid].submission_id,'historical-event','replay preserves idempotency of old timed attempts');
assert.equal(compact[owner][q2.qid].flagged,true);
const replayCount=requests.filter(r=>r.body?.updates?.[0]?.submission_id==='historical-event').length;
await loadProgress(owner,questions);
assert.equal(requests.filter(r=>r.body?.updates?.[0]?.submission_id==='historical-event').length,replayCount,'legacy transport is imported once');
assert(storage.has(oldKey),'legacy data remains recoverable');

owner='student-d';
storage.set(`ts_esat_supabase_exact_ui_v1__account_v3:${owner}:pending:old`,JSON.stringify({at:Date.now(),patch:{answers:{[q1.qid]:{selected:'D',checked:true,isCorrect:false,flagged:true}}}}));
result=await loadProgress(owner,questions);
assert.equal(result.progress[q1.qid].selected_answer,'D');assert.equal(rows[owner][q1.qid].submission_id,null,'historical compact imports do not invent attempts');
assert.equal(compact[owner][q1.qid].flagged,true);
const config=readFileSync(new URL('../next.config.ts',import.meta.url),'utf8');
owner='student-e';
await loadProgress(owner,questions);
await saveQuestionProgress(owner,q1,{assisted:true,solutionViewed:true});
result=await loadProgress(owner,questions);
assert.equal(result.progress[q1.qid].assisted,true,'solution assistance survives reload');
assert.equal(result.progress[q1.qid].solutionViewed,true);
assert.equal(rows[owner][q1.qid].submission_id,null,'opening a solution does not create a checked attempt');
assert(config.includes('source: "/esat-question-bank/index.html", destination: "/esat-question-bank"'));
console.log('PASS: ESAT module/topic isolation, difficulty/search/status filters, stable identities, diagrams, two-store save/retry, offline reload, account isolation, legacy outbox recovery, and bookmark/attempt integrity.');
