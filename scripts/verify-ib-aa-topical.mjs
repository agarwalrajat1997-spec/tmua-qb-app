import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup as render} from "react-dom/server";
import katex from "katex";
import {ibHarness} from "./ib-component-harness.mjs";

const seed=ibHarness(),api=seed.load("lib/ib/content.ts");
const app=ibHarness({moduleMocks:{"@/lib/ib/content":api},user:{id:"audit",email:"audit@example.invalid"}});
const listing=app.load("app/ib/question-bank/[collection]/page.tsx").default;
const detail=app.load("app/ib/questions/[id]/page.tsx").default;
const solution=app.load("app/ib/mark-scheme/[id]/page.tsx").default;
const ids=new Set(),sources=new Set(),diagramSet=new Set(),titles=new Set();
const counts={sl:0,hl:0,paper1:0,paper2:0,marks:0,parts:0,figures:0,formulae:0};
const extract=html=>Array.from(html.matchAll(/<article\b[^>]*id="([^"]+)"/g),m=>m[1]);
const norm=q=>[q.stem,...q.parts.map(p=>p.prompt)].join(" ").normalize("NFKC").toLowerCase()
 .replace(/\d+(?:[.,]\d+)?/g,"#").replace(/[\s$]/g,"");
const templates=new Set();
for(const q of await api.getIbQuestions()){
 if(q.subject.startsWith("math-aa-")&&q.source.document!=="AA topical adaptation")templates.add(norm(q));
}
for(const c of seed.model.IB_COLLECTIONS.filter(c=>c.subject.startsWith("math-aa-"))){
 const sl=c.subject==="math-aa-sl", course=sl?"sl":"hl";
 const added=JSON.parse(readFileSync("content/ib/aa-topical/"+c.id+".json","utf8"));
 const active=await api.getIbQuestions(c.id,course);
 const visible=active.filter(q=>q.source.document==="AA topical adaptation");
 assert.deepEqual(Array.from(visible,q=>q.id),added.map(q=>q.id));
 assert(visible.some(q=>q.calculator)&&visible.some(q=>!q.calculator));
 for(const q of visible){
  const key=q.source.paper+"/"+q.source.page;
  assert(!ids.has(q.id)&&!sources.has(key)&&!titles.has(q.title),q.id);
  assert(!templates.has(norm(q)),q.id+" repeats a numeric template");
  ids.add(q.id);sources.add(key);titles.add(q.title);templates.add(norm(q));
  const [topic,code]=q.syllabusCode.split(".").map(Number);
  const shared=[0,9,11,8,12,11][topic];
  assert(q.subject===c.subject&&q.collectionId===c.id&&q.level===(sl?"sl":"ahl"));
  assert(sl?code>=1&&code<=shared:code>shared&&code<=[0,16,16,18,14,19][topic],q.id+" course boundary");
  assert(!["1.4","4.4","4.10"].includes(q.syllabusCode));
  assert.equal(q.calculator,q.source.paper===2);
  assert.equal(q.marks,q.markScheme.flatMap(g=>g.steps).length);
  const strings=[q.stem,...q.parts.map(p=>p.prompt),...q.markScheme.flatMap(g=>g.steps.map(s=>s.text))];
  for(const text of strings){
   const parts=text.split("$");
   assert(parts.length%2===1&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),q.id);
   for(let i=1;i<parts.length;i+=2){
    katex.renderToString(parts[i],{throwOnError:true,strict:false});
    counts.formulae++;
   }
  }
  for(const picture of [q.diagramSvg,q.markSchemeDiagramSvg].filter(Boolean)){
   assert(seed.model.safeDiagram(picture)&&!diagramSet.has(picture),q.id);
   diagramSet.add(picture);counts.figures++;
  }
  const prompt=seed.model.questionPrompt(q);
  for(const k of ["source","markScheme","verification","markSchemeDiagramSvg","answerSummary"])assert(!(k in prompt));
  const args={params:Promise.resolve({id:q.id}),searchParams:Promise.resolve({})};
  const html=render(await detail(args)),scheme=render(await solution(args));
  assert(html.includes("/ib/mark-scheme/"+q.id)&&!html.includes("PDF page")&&!html.includes("katex-error"),q.id);
  assert(scheme.includes("Paper "+q.source.paper+" collection, PDF page "+q.source.page+".")&&!scheme.includes("katex-error"),q.id);
  counts[course]++;counts["paper"+q.source.paper]++;counts.marks+=q.marks;counts.parts+=q.parts.length;
 }
 for(const calculator of ["","yes","no"]){
  const expected=visible.filter(q=>!calculator||q.calculator===(calculator==="yes"));
  const seen=[];
  for(let i=0;i<expected.length;i+=8){
   const params=Promise.resolve({collection:c.id});
   const searchParams=Promise.resolve({series:"topical",page:String(1+i/8),calculator});
   const html=render(await listing({params,searchParams}));
   assert(html.includes('name="series" value="topical"'));
   assert(html.includes("Paper 1 &amp; 2 adaptations"));
   seen.push(...extract(html));
  }
  assert.deepEqual(seen.sort(),Array.from(expected,q=>q.id).sort(),c.id+" "+calculator);
 }
}
assert.deepEqual([counts.sl,counts.hl,counts.paper1,counts.paper2],[93,76,85,84]);
for(const [subject,total] of Object.entries({"math-aa-hl":1167,"math-aa-sl":358,"math-ai-sl":273,"math-ai-hl":298})){
 assert.equal(api.getIbSummary()[subject].questions,total);
}
console.log("AA topical practice verified",counts);
