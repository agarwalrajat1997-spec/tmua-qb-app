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
const ids=new Set(),diagramSet=new Set(),titles=new Set();
const counts={sl:0,hl:0,short:0,extended:0,marks:0,parts:0,figures:0,formulae:0};
const extract=html=>Array.from(html.matchAll(/<article\b[^>]*id="([^"]+)"/g),m=>m[1]);
const norm=q=>[q.stem,...q.parts.map(p=>p.prompt)].join(" ").normalize("NFKC").toLowerCase()
 .replace(/\d+(?:[.,]\d+)?/g,"#").replace(/[\s$]/g,"");
const templates=new Set();
for(const q of await api.getIbQuestions()){
 if(q.subject.startsWith("math-ai-")&&q.source.document!=="AI applied practice")templates.add(norm(q));
}
for(const c of seed.model.IB_COLLECTIONS.filter(c=>c.subject.startsWith("math-ai-"))){
 const sl=c.subject==="math-ai-sl", course=sl?"sl":"hl";
 const added=JSON.parse(readFileSync("content/ib/ai-practice/"+c.id+".json","utf8"));
 const active=await api.getIbQuestions(c.id,course);
 const visible=active.filter(q=>q.source.document==="AI applied practice");
 assert.deepEqual(Array.from(visible,q=>q.id),added.map(q=>q.id));
 assert.equal(visible.length,{"number-algebra":14,"functions":14,"geometry-trigonometry":16,"statistics-probability":20,calculus:16}[c.topicId],c.id);
 for(const style of ["short-response","extended-response"])assert(visible.some(q=>q.examStyle===style),c.id);
 for(const q of visible){
  assert(!ids.has(q.id)&&!titles.has(q.title),q.id);
  assert(!templates.has(norm(q)),q.id+" repeats a numeric template");
  ids.add(q.id);titles.add(q.title);templates.add(norm(q));
  const [topic,code]=q.syllabusCode.split(".").map(Number);
  const shared=[0,8,6,6,11,8][topic];
  assert(q.subject===c.subject&&q.collectionId===c.id&&q.level===(sl?"sl":"ahl"));
  assert(sl?code>=1&&code<=shared:code>shared&&code<=[0,15,10,16,19,18][topic],q.id+" course boundary");
  assert(!["1.12","1.13","4.17","5.8"].includes(q.syllabusCode));
  assert.equal(q.calculator,true);
  assert.equal(q.source.question,q.number);
  assert.equal(q.parts.length,q.markScheme.length);
  for(const [i,p] of q.parts.entries()){
   assert.equal(p.label,q.markScheme[i].part,q.id);
   assert.equal(p.marks,q.markScheme[i].steps.length,q.id);
   for(const step of q.markScheme[i].steps)assert(/^[MAR]1$/.test(step.code),q.id);
  }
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
  assert(scheme.includes("AI "+course.toUpperCase()+" practice · "+q.syllabusCode)&&!scheme.includes("katex-error"),q.id);
  counts[course]++;counts[q.examStyle==="short-response"?"short":"extended"]++;counts.marks+=q.marks;counts.parts+=q.parts.length;
 }
 for(const filter of [{},{style:"short-response"},{style:"extended-response"},{syllabus:visible[0].syllabusCode}]){
  const expected=visible.filter(q=>(!filter.style||q.examStyle===filter.style)&&(!filter.syllabus||q.syllabusCode===filter.syllabus));
  const seen=[];
  for(let i=0;i<expected.length;i+=8){
   const params=Promise.resolve({collection:c.id});
   const searchParams=Promise.resolve({series:"applied",page:String(1+i/8),...filter});
   const html=render(await listing({params,searchParams}));
   assert(html.includes('name="series" value="applied"'));
   assert(html.includes("Applied practice · "+visible.length));
   assert(!html.includes("katex-error")&&!html.includes("No calculator"));
   assert(html.includes("/ib/question-bank/ai-"+course+"-functions?series=applied"));
   seen.push(...extract(html));
  }
  assert.deepEqual(seen.sort(),Array.from(expected,q=>q.id).sort(),c.id+" "+JSON.stringify(filter));
 }
}
assert.deepEqual([counts.sl,counts.hl],[80,80]);
for(const [subject,total] of Object.entries({"math-ai-sl":273,"math-ai-hl":298})){
 assert.equal(api.getIbSummary()[subject].questions,total);
}
console.log("AI applied practice verified",counts);
