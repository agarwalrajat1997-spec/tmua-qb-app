import {ibHarness} from './ib-component-harness.mjs';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
const h=ibHarness();
const content=h.load('lib/ib/content.ts');
const {gradeSeven,timedSelection}=h.load('lib/ib/chemistry-practice.ts');
const modules={'@/lib/ib/content':content};
const app=ibHarness({moduleMocks:modules,user:{id:'qa',email:'qa@example.invalid'}});
const all=[],sl=[];
for(const topic of ['structure','reactivity']) for(const n of [1,2,3]){
 const id='chemistry-'+topic+'-'+n;
 const bank=await content.getIbQuestions(id);
 const core=await content.getIbQuestions(id,'sl');
 all.push(...bank);sl.push(...core);
 assert.equal(bank.filter(gradeSeven).length,25);
 const seed='1797500012345-25';
 const selected=timedSelection(core,seed);
 assert.deepEqual(selected,timedSelection(core,seed));
 assert.ok(selected.length&&selected.every(q=>core.includes(q)));
 assert.equal(selected.length,new Set(selected).size);
}
assert.equal(new Set(all.map(q=>q.id)).size,all.length);
assert.ok(all.length>=1218&&sl.length>=709);
const additions=all.filter(q=>q.number>=501&&q.number<=562);
const mc=additions.filter(q=>q.questionType==='multiple-choice');
assert.equal(mc.length,120);
for(const key of 'ABCD')assert.equal(mc.filter(q=>q.correctOption===key).length,30);
const post=app.load('app/ib/chemistry-check/route.ts').POST;
const req=(q,data,course='hl')=>new Request('https://qa.invalid/ib/chemistry-check',{method:'POST',body:JSON.stringify({id:q.id,course,...data})});
for(const q of mc){
 const r=await post(req(q,{choice:q.correctOption}));
 assert.equal(r.status,200);
 assert.ok((await r.json()).correct);
 assert.match(r.headers.get('cache-control'),/no-store/);
 const wrong=await post(req(q,{choice:q.correctOption==='A'?'B':'A'}));
 const feedback=await wrong.json();
 assert.ok(!feedback.correct&&feedback.why&&feedback.answer===q.correctOption);
 for(const hint of [1,2]){
   const response=await (await post(req(q,{hint}))).json();
   assert.deepEqual(Object.keys(response),['hint']);
   assert.ok(response.hint.length>10);
 }
}
assert.equal((await post(req(mc.find(q=>!sl.includes(q)),{choice:'A'},'sl'))).status,404);
assert.equal((await post(req(mc[0],{choice:'E'}))).status,400);
const anon=ibHarness({moduleMocks:modules,user:null}).load('app/ib/chemistry-check/route.ts').POST;
await assert.rejects(()=>anon(req(mc[0],{choice:'A'})),/AUTH_REQUIRED/);
const page=app.load('app/ib/question-bank/[collection]/page.tsx').default;
for(const test of ['','1797500012345-25']){
 const html=renderToStaticMarkup(await page({params:Promise.resolve({collection:'chemistry-structure-1'}),searchParams:Promise.resolve({course:'sl',difficulty:'challenge',type:'multiple-choice',test})}));
 assert.ok(html.includes(test?'Finish and review':'Start timed set'));
 assert.doesNotMatch(html,/correctOption|markScheme/);
}
console.log('Chemistry practice passed',all.length,sl.length,all.filter(gradeSeven).length,mc.length);
