import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {ibHarness} from './ib-component-harness.mjs';

const h=ibHarness(), c=h.load('lib/ib/content.ts');
const app=ibHarness({moduleMocks:{'@/lib/ib/content':c},user:{id:'qa',email:'qa@example.invalid'}});
const list=app.load('app/ib/question-bank/[collection]/page.tsx').default;
const item=app.load('app/ib/questions/[id]/page.tsx').default;
const solution=app.load('app/ib/mark-scheme/[id]/page.tsx').default;
const args=(id,course)=>({params:Promise.resolve({id}),searchParams:Promise.resolve({course})});
const ids=new Set(),norm=new Map(),codes=new Set(),sources=new Set();
let extra=0,sl=0,mc=0,fig=0,sol=0,total=0,marks=0,adapted=0;
const doc="Adapted biology practice (2025 syllabus)";
for(const col of h.model.IB_COLLECTIONS.filter(k=>k.subject==='biology')){
 const rows=JSON.parse(readFileSync('content/ib/biology-topical/'+col.id+'.json','utf8'));
 const all=await c.getIbQuestions(col.id,'hl');
 total+=all.length;
 for(const q of all){
  const prompt=[q.stem,...q.parts.map(p=>p.prompt),...(q.options??[]).map(o=>o.text).sort()].join(' ').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  assert.ok(!ids.has(q.id));ids.add(q.id);
  // Existing profile questions can share an instruction but use different evidence.
  const previous=norm.get(prompt);
  if(previous)assert.ok(!rows.some(x=>x.id===q.id||x.id===previous.id) && previous.diagramSvg && q.diagramSvg && previous.diagramSvg!==q.diagramSvg,previous.id+' '+q.id);
  norm.set(prompt,q);
 }
 for(const row of rows){
  const q=await c.getIbQuestion(row.id,'hl');assert.ok(q);assert.equal(q.collectionId,col.id);
  extra++;marks+=q.marks;codes.add(q.syllabusCode);
  if(q.source.document===doc){adapted++;sources.add(q.source.paper);assert.ok(q.source.paper&&q.source.page>1)}
  assert.equal(!!(await c.getIbQuestion(q.id,'sl')),q.level==='sl');
  assert.equal(q.marks,q.markScheme.flatMap(g=>g.steps).length,q.id);
  if(q.options){
   mc++;assert.equal(new Set(q.options.map(o=>o.text)).size,4);
   assert.ok(q.markScheme[0].steps[0].text.startsWith('Option '+q.correctOption+'. '));
  }else for(const p of q.parts)assert.equal(p.marks,q.markScheme.find(g=>g.part===p.label).steps.length);
  if(q.diagramSvg)fig++;if(q.markSchemeDiagramSvg)sol++;
  const prompt=h.model.questionPrompt(q);
  for(const k of ['correctOption','verification','source','markScheme','answerSummary','markSchemeDiagramSvg'])assert.ok(!(k in prompt),q.id+' '+k);
  const html=render(await item(args(q.id,'hl'))),answer=render(await solution(args(q.id,'hl')));
  assert.ok(html.includes('/ib/mark-scheme/'+q.id));assert.ok(!html.includes('Topical Past Papers, PDF page'));
  assert.ok(!html.includes('katex-error')&&!answer.includes('katex-error'));
  if(q.source.document===doc)assert.ok(answer.includes('Topical Past Papers, PDF page '+q.source.page),q.id);
  if(q.level==='sl'){sl++;assert.ok(render(await item(args(q.id,'sl'))).includes('Question '+q.number))}
  else for (const route of [item,solution])await assert.rejects(()=>route(args(q.id,'sl')),/NOT_FOUND/);
 }
 for(const course of ['sl','hl']){
  const expected=rows.filter(q=>q.source.document===doc&&(course==='hl'||q.level==='sl'));
  const found=[];
  for(let i=0;i<expected.length;i+=8){
   const html=render(await list({params:Promise.resolve({collection:col.id}),searchParams:Promise.resolve({course,series:'topical',page:String(1+i/8)})}));
   assert.ok(html.includes('name="series" value="topical"'));
   found.push(...Array.from(html.matchAll(/<article\b[^>]*id="([^"]+)"/g),m=>m[1]));
  }
  assert.deepEqual(found,expected.map(q=>q.id));
 }
}
assert.deepEqual([total,extra,sl,adapted,mc,fig,sol,marks,codes.size,sources.size],[1180,340,195,323,220,59,25,981,40,4]);
console.log({total,extra,sl,adapted,mc,fig,sol,marks,topics:codes.size,collections:sources.size});
