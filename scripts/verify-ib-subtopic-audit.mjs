import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {ibHarness} from './ib-component-harness.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const seed=ibHarness(),content=seed.load('lib/ib/content.ts');
const retired=new Set([...Object.keys(read('content/ib/chemistry-retired.json')),...read('content/ib/maths-duplicates.json').flatMap(g=>g.remove)]);
const raw=(await Promise.all(Object.values(seed.load('lib/ib/bank-loaders.ts').IB_BANK_LOADERS).map(load=>load()))).flatMap(m=>m.default).filter(q=>q.status==='published');
const questions=await content.getIbQuestions(),amendments=read('content/ib/subtopic-amendments.json');
const {applySyllabusAmendments}=seed.load('lib/ib/syllabus-amendments.ts');
const {ibTopicGroups,ibLegacyTopicGroups,questionInTopicGroup}=seed.load('lib/ib/topic-groups.ts');
const catalog=seed.load('lib/ib/catalog.ts');
// Taxonomy corrections must still apply to historical review links.
const archived=await Promise.all([...retired].map(id=>content.getIbQuestion(id)));
const published=[...questions,...archived];
const byId=new Map(published.map(q=>[q.id,q]));
for(const [id,a]of Object.entries(amendments)){
 const source=raw.find(q=>q.id===id),q=byId.get(id);assert(source&&q,id+' resolves in published content');
 assert.equal(source.subtopic,a.previousSubtopic,id+' original evidence');assert.equal(source.syllabusCode,a.previousSyllabusCode);
 assert(a.reason.length>20,id+' documented reason');
 assert.equal(q.subtopic,a.subtopic??source.subtopic);assert.equal(q.syllabusCode,a.syllabusCode??source.syllabusCode);
 assert.equal(q.level,a.level??source.level);
 for(const key of ['stem','parts','markScheme','id','collectionId','topicId','marks','difficulty','calculator','source'])assert.equal(JSON.stringify(q[key]),JSON.stringify(source[key]),id+' preserves '+key);
 assert.deepEqual(applySyllabusAmendments(q),q,'amendments are idempotent');
}
// Independently chosen content cases: topic placement must follow the mathematical task.
const expected={
 'ib-aa-na-708':'topic-fractions','ib-aa-na-719':'topic-fractions','ib-aa-na-711':'topic-counting',
 'ib-aa-fn-705':'topic-inverse','ib-aa-fn-708':'topic-features','ib-aa-fn-716':'topic-transforms',
 'ib-aa-gt-008':'topic-spatial','ib-aa-gt-022':'topic-vectors','ib-aa-gt-130':'topic-lines','ib-aa-gt-165':'topic-vectors','ib-aa-gt-705':'topic-planes',
 'ib-aa-sp-716':'topic-discrete','ib-aa-sp-144':'topic-probability','ib-aa-sp-712':'topic-binomial',
 'ib-aa-c1-702':'topic-rates','ib-aa-c1-703':'topic-optimization','ib-aa-c1-706':'topic-tangents',
 'ib-aasl-na-701':'topic-arithmetic','ib-aasl-na-702':'topic-geometric','ib-aasl-fn-735':'topic-inverse',
 'ib-aisl-ca-711':'topic-integration','ib-aisl-sp-702':'topic-sampling','ib-aisl-sp-718':'topic-t-tests',
 'ib-aisl-sp-712':'topic-binomial','ib-aisl-sp-714':'topic-normal',
 'ib-aihl-gt-701':'topic-transforms','ib-aihl-gt-707':'topic-vectors','ib-aihl-gt-713':'topic-trees',
 'ib-aihl-gt-715':'topic-salesperson','ib-aihl-fn-711':'topic-models','ib-aihl-fn-714':'topic-quadratic',
 'ib-aihl-fn-719':'topic-quadratic','ib-aihl-sp-705':'topic-sampling-distribution','ib-aihl-sp-706':'topic-intervals',
 'ib-aihl-sp-720':'topic-sampling-distribution','ib-aihl-ca-703':'topic-rates','ib-aihl-ca-719':'topic-second-order',
};
for(const [id,group]of Object.entries(expected)){
 const q=byId.get(id),c=seed.model.IB_COLLECTIONS.find(c=>c.id===q.collectionId);
 const matches=ibTopicGroups(c,published.filter(x=>x.collectionId===c.id)).filter(g=>questionInTopicGroup(q,g));
 assert.deepEqual(Array.from(matches,g=>g.id),[group],id+' primary topic');
}
// Every retired category still selects its pre-update questions, in either course.
let legacyChecks=0;
for(const c of seed.model.IB_COLLECTIONS)for(const course of ['sl','hl']){
 const available=questions.filter(q=>q.collectionId===c.id&&seed.model.questionAvailableForCourse(q,course));
 const originals=raw.filter(q=>!retired.has(q.id)&&q.collectionId===c.id&&seed.model.questionAvailableForCourse(applySyllabusAmendments(q),course));
 const current=ibTopicGroups(c,available,course);
 for(const g of ibLegacyTopicGroups(c.id,available,course)){
  assert(!current.some(x=>x.id===g.id),'legacy IDs cannot shadow current categories');
  const before=originals.filter(q=>g.subtopics.includes(q.subtopic)||g.syllabusCodes.includes(q.syllabusCode)).map(q=>q.id);
  const after=available.filter(q=>questionInTopicGroup(q,g)).map(q=>q.id);
  assert.deepEqual(Array.from(after),Array.from(before),c.id+' '+course+' '+g.id);assert.equal(g.count,before.length);legacyChecks++;
 }
 if(!c.subject.startsWith('math-')){
  const syllabus=catalog.ibSyllabusSubtopics(c.subject,c.topicId,course);
  for(const g of current){assert.equal(g.syllabusCodes.length,1,'one explicit syllabus subtopic per category');assert.equal(g.title,syllabus.find(s=>s.code===g.syllabusCodes[0]).title);}
 }
}
const h=ibHarness({questions}),bank=h.load('app/ib/question-bank/[collection]/page.tsx').default;
const page=(collection,query={})=>bank({params:Promise.resolve({collection}),searchParams:Promise.resolve(query)}).then(render);
const geometry=await page('geometry-trigonometry');
assert.equal((geometry.match(/name="category"/g)??[]).length,14,'geometry has coherent topics, without legacy aliases or generic syllabus statements in the default menu');
assert(!geometry.includes('Syllabus statement'));
assert.match(await page('number-algebra',{category:'topic-fractions',q:'ib-aa-na-708'}),/id="ib-aa-na-708"/);
assert.match(await page('number-algebra',{subtopic:'Binomial theorem and counting',q:'ib-aa-na-708'}),/id="ib-aa-na-708"/,'old raw-subtopic link remains usable');
assert.match(await page('geometry-trigonometry',{category:'scalar-products',q:'ib-aa-gt-022'}),/id="ib-aa-gt-022"/,'old category URL remains usable');
assert.match(await page('chemistry-reactivity-2',{category:'topic-r2-2'}),/How fast\?/);
const synthetic=[{subtopic:'Sequences and series',syllabusCode:'1.2'},{subtopic:'Sequences and series',syllabusCode:'new-code'},{subtopic:'Sequences and series'}];
const fallback=ibTopicGroups(seed.model.IB_COLLECTIONS.find(c=>c.id==='aa-sl-number-algebra'),synthetic);
for(const q of synthetic)assert.equal(fallback.filter(g=>questionInTopicGroup(q,g)).length,1,'future partially mapped labels remain discoverable without overlap');
console.log(JSON.stringify({publishedQuestions:questions.length,mathsQuestions:questions.filter(q=>q.subject.startsWith('math-')).length,metadataCorrections:Object.keys(amendments).length,semanticCases:Object.keys(expected).length,legacyCategoryChecks:legacyChecks,status:'passed'}));
