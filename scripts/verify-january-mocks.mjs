// Compile first with build-january-mocks.mjs. No accounts or network required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parse } from './mock-markup.mjs';
import { getCanonicalTmuaTest } from '../lib/server/tmua-canonical-tests.ts';
import { TMUA_PREDICTIVE_2026_ID, buildTmuaPredictive2026Evaluations } from '../lib/server/tmua-predictive-2026.ts';
import { getCanonicalEsatTest } from '../lib/server/esat-canonical-tests.ts';
import { estimateProvisionalEsatScores, getEsatPredictorFamilyId } from '../lib/server/esat-october-2026-tests.ts';
import { buildEsatModuleTestEvidence } from '../lib/server/esat-module-predictor.ts';
import { practiceSpec } from '../lib/server/practice-standard-time.ts';

const read = p => readFileSync(p, 'utf8');
const tmua = 'tmua-january-2027';
const pathways = {
  'engineering':['maths2','physics'],
  'physics-chemistry':['physics','chemistry'],
  'physics-biology':['physics','biology'],
  'maths-2-chemistry':['maths2','chemistry'],
  'maths-2-biology':['maths2','biology'],
  'chemistry-biology':['biology','chemistry'],
};
const allFigures = new Set();
const allBooks = new Set();
const shared = new Map();
const rows = [];
const submitted_at = '2027-01-03T12:00:00Z';
function check(id, subjects) {
  const isT = id === tmua;
  const root = isT ? '/practice-tests' : '/esat-practice-tests';
  const dashboard = read(isT ? 'app/dashboard/DashboardClient.tsx' : 'app/esat/ESATDashboardClient.tsx');
  const link = 'https://apps.thrivingscholars.com' + root + '/solutions/' + id + '-solutions.pdf';
  const tile = dashboard.split('test_id: "' + id + '"')[1]?.split('}')[0] || '';
  assert.ok(tile.includes(id + '/reviewed.html') && tile.includes(link) && tile.includes(link.replace('/solutions/','/solutions/v20261217/')),id + ' dashboard links');
  const spec = practiceSpec(id);
  const key = isT ? getCanonicalTmuaTest(id) : getCanonicalEsatTest(id);
  assert.equal(key.sourceFile,'public'+root+'/tests/'+id+'/index.html');
  const page = read(key.sourceFile);
  const data = parse(page,isT?'tmua-data':'test-data');
  assert.equal(data.id,id);
  assert.equal(data.edition,'january-2027');
  assert.match(data.title,/January 2027 Predictive Mock Test/);
  assert.equal(isT ? data.settings.solutionBookUrl : data.config.solutionPdfUrl,link);
  if (!isT) assert.equal(parse(page,'owner-settings').solutionPdfUrl,link);
  allBooks.add(link);
  const units = isT ? data.papers : data.modules;
  assert.deepEqual(units.map(u=>u.id),subjects);
  assert.deepEqual(units.map(u=>u.questions.length),spec.sections);
  assert.ok(units.every(u=>u.durationSeconds===spec.seconds));
  const flat = units.flatMap(u=>u.questions);
  const marks = flat.map(q=>q.correctAnswer);
  assert.deepEqual(marks,key.answers);
  assert.equal(key.canonicalSha256,createHash('sha256').update(JSON.stringify(marks)).digest('hex'));
  for(const unit of units) {
    if(shared.has(unit.id)) assert.deepEqual(unit.questions,shared.get(unit.id));
    else shared.set(unit.id,unit.questions);
    const src = JSON.parse(read('content/january-2027/'+unit.id+'.json'));
    unit.questions.forEach((q,i)=>{
      const stem=q.stemHtml??q.questionHtml;
      assert.equal(q.correctAnswer,src[i].answer);
      assert.equal(q.options.filter(o=>o.label===q.correctAnswer).length,1);
      assert.ok(stem.length>10 && q.solutionHtml.length>50);
      if(src[i].diagram) {
        const file=src[i].diagram;
        allFigures.add(file);
        assert.ok(stem.includes('src="./'+file+'"'));
        assert.equal(read(key.sourceFile.replace('index.html',file)),read('content/january-2027/'+file));
      }
    });
  }
  if(!isT) {
    assert.deepEqual(units.map(u=>u.name),key.modules);
    const scores=estimateProvisionalEsatScores(id,[27,15,0]);
    assert.equal(scores.status,'provisional_uncalibrated');
    assert.deepEqual(scores.modules.map(m=>m.module),key.modules);
    assert.deepEqual(scores.modules.map(m=>m.raw),[27,15,0]);
    assert.equal(scores.modules[0].estimatedScore,9);
    assert.equal(scores.modules[2].estimatedScore,1);
    rows.push({id, test_id:id, answers:marks, submitted_at});
  }
}
check(tmua,['P1','P2']);
for(const [slug,subjects] of Object.entries(pathways)) check('esat-january-2027-'+slug,['maths1',...subjects]);
assert.equal(allBooks.size,7);
assert.equal(allFigures.size,31);
assert.equal([...shared.values()].flat().length,175);
assert.equal(new Set(rows.map(r=>getEsatPredictorFamilyId(r.id))).size,1);
const old='esat-october-2026-engineering';
assert.notEqual(getEsatPredictorFamilyId(rows[0].id),getEsatPredictorFamilyId(old));
const evidence = buildEsatModuleTestEvidence(rows,Date.parse(submitted_at));
assert.equal(evidence['Mathematics 1'].length,6);
for(const series of Object.values(evidence)){
  assert.ok(series.length>=3 && series.every(e=>e.predictedCombinedPracticeScore===9));
  assert.equal(new Set(series.map(e=>e.testId)).size,1);
}
const both = buildEsatModuleTestEvidence([...rows,{id:old,test_id:old,answers:getCanonicalEsatTest(old).answers,submitted_at}],Infinity);
assert.equal(new Set(both.Physics.map(e=>e.testId)).size,2);
const attempts = [TMUA_PREDICTIVE_2026_ID,tmua,tmua].map((test_id,i)=>({
  id:String(i), test_id, user_id:'fixture', time_spent:Array(40).fill(200),
  answers:[...getCanonicalTmuaTest(test_id).answers], submitted_at,
}));
attempts[2].answers[20]=null;
const tmuaScores = buildTmuaPredictive2026Evaluations(attempts);
assert.deepEqual(tmuaScores.map(x=>x.attempt_number),[1,1,2]);
assert.deepEqual(tmuaScores.map(x=>x.paper_2_raw_score),[20,20,19]);
assert.equal(tmuaScores[1].authoritative_tmua_score9,9);
console.log('January 2027 verified • 175 items, 31 figures, seven unique book links, timed sections, server keys, shared modules and independent retakes.');
