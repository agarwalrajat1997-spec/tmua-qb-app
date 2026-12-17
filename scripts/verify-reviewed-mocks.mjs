// Verify the signed-off paper, book and dashboard as a set before shipping.
// After manually proofing a new PDF export, refresh hashes with --record-proof.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from './mock-markup.mjs';

const read = path => readFileSync(path,'utf8');
const sha = data => createHash('sha256').update(data).digest('hex');
const proofFile = 'content/reviewed-mocks/print-checksums.json';
const proof = {};
const books = new Set();
const paths = ['engineering','physics-chemistry','physics-biology','maths-2-chemistry','maths-2-biology','chemistry-biology'];
for(const month of ['october-2026','january-2027']) {
  const january = month === 'january-2027';
  const edition = january ? 'january-2027-r2' : 'october-2026-r3';
  const ids = new Set();
  for(const path of [null,...paths]){
    const tmua = !path;
    const base = tmua ? '/practice-tests' : '/esat-practice-tests';
    const folder = tmua ? 'tmua-'+month : 'esat-'+month+'-'+path;
    const dir = 'public'+base+'/tests/'+folder+'/';
    const html = read(dir+'reviewed.html');
    const data = parse(html,tmua?'tmua-data':'test-data');
    const dash = read(tmua ? 'app/dashboard/DashboardClient.tsx' : 'app/esat/ESATDashboardClient.tsx');
    const tile = dash.split('test_id: "'+data.id+'"')[1]?.split('}')[0];
    assert.equal(edition,data.edition);
    assert.ok(tile?.includes(folder+'/reviewed.html') && tile.includes(edition),folder);
    const book = tmua||january ? folder : 'esat-october-2026';
    const questionPath = base+'/papers/v20261217/'+book+'-questions.pdf';
    const solutionPath = base+'/solutions/v20261217/'+book+'-solutions.pdf';
    const full = 'https://apps.thrivingscholars.com'+solutionPath;
    assert.equal(tmua ? data.settings.solutionBookUrl : data.config.solutionPdfUrl,full);
    assert.ok(tile.includes(full),folder);
    assert.ok(html.includes(questionPath));
    if(tmua) assert.ok(html.includes('index.html?edition=prior'));
    else assert.deepEqual(parse(html,'owner-settings'),data.config);
    for(const pdf of [questionPath,solutionPath]){
      proof[pdf] = sha(readFileSync('public'+pdf));
      books.add(pdf);
    }
    const units = data.papers||data.modules;
    assert.equal(units.length,tmua?2:3);
    const expected = tmua ? ['P1','P2'] : ['maths1',...(path==='engineering'?['maths2','physics']:path.replace('maths-2','maths2').split('-'))];
    if(january && path==='chemistry-biology') expected.splice(1,2,'biology','chemistry');
    assert.deepEqual(units.map(unit=>unit.id),expected);
    for(const unit of units){
      const name = month+'/'+unit.id;
      assert.equal(unit.durationSeconds,tmua?4500:2400);
      const qs = unit.questions;
      assert.equal(qs.length,tmua?20:27);
      assert.equal(new Set(qs.map(q=>q.id)).size,qs.length);
      assert.ok(qs.filter(q=>q.options.length>5).length>=(tmua?10:2),name);
      const letters = qs.map(q=>q.correctAnswer).join('');
      assert.doesNotMatch(letters,/(.)\1\1\1/);
      assert.ok(![0,5,10,15].every(start=>new Set(letters.slice(start,start+5)).size===5),name);
      const content = qs.map(q=>{
        const stem = q.stemHtml||q.questionHtml;
        assert.ok(stem?.length && q.solutionHtml?.length && !q.placeholder,name);
        assert.ok(q.options.length>=5 && q.options.length<=8,q.id);
        assert.equal(q.options.map(o=>o.label).join(''),'ABCDEFGH'.slice(0,q.options.length));
        assert.ok(q.options.some(o=>o.label===q.correctAnswer),q.id);
        const figures = [...stem.matchAll(/<img\b[^>]*src="\.\/([^"]+\.svg)"/g)].map(([,svg])=>sha(read(dir+svg).replace(/\r\n/g,'\n')));
        return [stem,q.options.map(o=>o.html),q.correctAnswer,q.solutionHtml,q.tipHtml,figures];
      });
      const checksum = sha(JSON.stringify(content));
      if(ids.has(unit.id)) assert.equal(checksum,proof[name],name);
      proof[name]=checksum;
      ids.add(unit.id);
    }
  }
  assert.equal(ids.size,7);
}
assert.equal(books.size,18);
if(process.argv.includes('--record-proof')) writeFileSync(proofFile,JSON.stringify(proof,null,2)+'\n');
else assert.deepEqual(proof,JSON.parse(read(proofFile)),'Mock content or PDFs changed. Recheck the printed edition before publication.');
console.log('Verified 14 paper/module sets, 18 printed books and 14 dashboard entries.');
