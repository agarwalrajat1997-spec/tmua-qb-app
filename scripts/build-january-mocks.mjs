// Build the January sitting from seven independent question sets. The older
// documents supply only the well-tested player, settings and reporting UI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { parse, embed, replaceOnce, esc, inline, prose, table, output } from './mock-markup.mjs';

const source = 'content/january-2027';
const host = 'https://apps.thrivingscholars.com';
const edition = 'january-2027';
const read = path => readFileSync(path, 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex');
const labels = { maths1:'Mathematics 1', maths2:'Mathematics 2', physics:'Physics', chemistry:'Chemistry', biology:'Biology' };
const streams = {
  engineering: ['Engineering','maths2','physics'],
  'physics-chemistry': ['Physics + Chemistry','physics','chemistry'],
  'physics-biology': ['Physics + Biology','physics','biology'],
  'maths-2-chemistry': ['Mathematics 2 + Chemistry','maths2','chemistry'],
  'maths-2-biology': ['Mathematics 2 + Biology','maths2','biology'],
  'chemistry-biology': ['Biology + Chemistry','biology','chemistry'],
};
const seen = new Set();
const bank = {};
for (const section of ['P1','P2',...Object.keys(labels)]) {
  const items = JSON.parse(read(`${source}/${section}.json`));
  assert.equal(items.length, labels[section] ? 27 : 20);
  items.forEach((q, i) => {
    assert.equal(q.n,i+1);
    assert.equal(q.module,section);
    assert.match(q.answer,/^[A-E]$/);
    assert.equal(q.options.length,5);
    assert.equal(new Set(q.options.map(o=>o.trim())).size,5);
    assert.ok(q.stem && q.solution && q.tip && q.topic);
    const fingerprint = q.stem.replace(/\s+/g,' ').toLowerCase().trim();
    assert.ok(!seen.has(fingerprint),'Repeated question ' + section + q.n);
    seen.add(fingerprint);
    if(q.table) assert.ok(q.table.length > 1 && q.table.every(r => r.length === q.table[0].length));
  });
  bank[section]=items;
}

function picture(q, dir) {
  if (!q.diagram) return '';
  assert.match(q.diagram,/^[a-zA-Z0-9_-]+\.svg$/);
  const svg = read(source + '/' + q.diagram);
  assert.match(svg,/<svg\b/);
  assert.doesNotMatch(svg,/<script|<foreignObject|[\s]on\w+\s*=|javascript:|href=["'](?:https?:|\/\/)/i);
  const alt = q.alt || svg.match(/aria-label="([^"]+)"/)?.[1] || svg.match(/<title>([^<]+)<\/title>/)?.[1] || 'Diagram for question ' + q.n;
  // External same-origin vectors allow clip paths and markers without granting
  // arbitrary SVG attributes to the TMUA editor or colliding IDs across items.
  mkdirSync(dir,{recursive:true});
  writeFileSync(dir + '/' + q.diagram, svg);
  const viewWidth = Number(svg.match(/viewBox=["'][\d.-]+\s+[\d.-]+\s+([\d.]+)/)?.[1]);
  return `<figure class="oct-figure${viewWidth>=930?' jan-wide':''}"><img src="./${q.diagram}" alt="${esc(alt)}"></figure>`;
}
function questions(section,dir) {
  const tmua = !labels[section];
  return bank[section].map(q => {
    const stem = prose(q.stem) + table(q.table) + picture(q,dir);
    const options = q.options.map((s,i)=>({label:'ABCDE'[i], html:inline(s), ...(tmua?{}:{text:s.replaceAll('$','')})}));
    const hint = '<strong>Exam tip</strong> ' + inline(q.tip);
    const base = { options, correctAnswer:q.answer, topic:q.topic, tags:[], subtopic:'', difficulty:null };
    if (tmua) return {
      ...base, id:section+'-'+String(q.n).padStart(2,'0'), placeholder:false, assets:[],
      stemHtml:stem, solutionHtml:prose(q.solution), tipHtml:hint,
    };
    return {
      ...base,id:section+'-q'+q.n, number:q.n, questionHtml:stem,
      questionText:[q.stem,...(q.table||[]).map(r=>r.join(' | '))].join('\n').replaceAll('$',''),
      correctAnswerText:options.find(o=>o.label===q.answer).text,
      solutionHtml:`<div class="solution-header"><span class="solution-title">Worked solution</span><span class="correct-answer">Answer ${q.answer}</span></div>${prose(q.solution)}<p>${hint}</p>`,
      solutionText:('Answer '+q.answer+'\n'+q.solution+'\n'+q.tip).replaceAll('$',''),
      assets:{embeddedImages:q.diagram?1:0, inlineDiagrams:0},
    };
  });
}
const diagramStyle = `<style>
figure.oct-figure img{display:block;width:100%;height:auto;max-height:none;max-width:660px;margin:0 auto;background:white}
figure.oct-figure.jan-wide img{max-width:980px;min-width:575px}
.oct-figure.jan-wide{overflow-x:auto}
.oct-table td,.oct-table th{border-color:currentColor}
</style>`;
function finish(dir,page) {
  output(dir + '/index.html',replaceOnce(page,'</head>',diagramStyle+'</head>'));
}
function urls(id) {
  const base = id.startsWith('tmua') ? '/practice-tests':'/esat-practice-tests';
  const solutions = base + '/solutions/' + id + '-solutions.pdf';
  const paper = base + '/papers/' + id + '-questions.pdf';
  for (const file of [solutions,paper]) {
    const pdf = readFileSync('public'+file);
    assert.ok(pdf.length > 10000 && pdf.subarray(0,5).toString()==='%PDF-',file);
  }
  return {dir:'public'+base+'/tests/'+id,solutions:host+solutions,paper};
}
const esatKeys = {};
const packKey = modules => {
  const answers=modules.flatMap(m=>m.questions.map(q=>q.correctAnswer));
  return { answerKey:answers.join(''),canonicalSha256:hash(JSON.stringify(answers)) };
};

function tmua() {
  const id='tmua-january-2027';
  const {dir,solutions,paper}=urls(id);
  let page=read('public/practice-tests/tests/tmua-2026-predictive-paper/index.html');
  const pack=parse(page,'tmua-data');
  pack.id=id;
  pack.edition=edition;
  pack.title='TMUA January 2027 Predictive Mock Test';
  pack.sourceBook=id+'-solutions.pdf';
  pack.formatVerified='17 December 2026';
  pack.settings.solutionBookUrl=solutions;
  pack.papers.forEach(p=>{ p.questions=questions(p.id,dir); });
  const welcome='<p class="oct-intro">Original questions informed by recent student feedback and the TMUA specification. This independent mock models the reasoning and pace of the January sitting. The exact questions and score boundaries are unknown.</p>';
  page=embed(page,'tmua-previous-config',{configs:[]});
  page=page.replace(/<!-- TS TMUA DELIVERY PATCH[\s\S]*?-->/,'');
  page=replaceOnce(page,'TMUA 2026 Predictive Practice Test |',pack.title+' |');
  page=replaceOnce(page,'<h1>${esc(pack.title)}</h1>', '<h1>${esc(pack.title)}</h1>'+welcome);
  page=replaceOnce(page,'<h1>TMUA instructions</h1>','<h1>'+pack.title+'</h1>'+welcome);
  page=replaceOnce(page,'<option>Practice sitting</option><option>October 2026</option><option>January 2027</option>','<option>January 2027</option><option>Practice sitting</option>');
  page=replaceOnce(page,'test_id:pack.id,test_title:pack.title','test_id:pack.id,test_title:pack.title,mock_edition:pack.edition');
  page=replaceOnce(page,host+'/practice-tests/solutions/2026-11-r1/predictive-paper-questions.pdf',host+paper);
  page=replaceOnce(page,'mstyle semantics annotation','mstyle mspace mpadded menclose semantics annotation');
  page=replaceOnce(page,'display mathvariant xmlns','display mathvariant xmlns stretchy accent fence scriptlevel displaystyle mathsize font-weight linethickness');
  page=page.replaceAll('TMUA 2026 worked solutions PDF','TMUA January 2027 worked solutions PDF')
    .replaceAll('Format checked 19 September 2026','Format checked 17 December 2026');
  page=embed(page,'tmua-data',pack);
  assert.doesNotMatch(page,/tmua-2026-predictive-paper|predictive-paper-(questions|worked)\.pdf/);
  finish(dir,page);
  return { testId:id, sourceFile:dir+'/index.html',sourceCommit:'content-sha256:'+hash(JSON.stringify([bank.P1,bank.P2])),
    keyVersion:'tmua-january-2027-v1',...packKey(pack.papers) };
}
function esat(slug,[pathway,a,b]) {
  const id='esat-january-2027-'+slug;
  const {dir,solutions}=urls(id);
  let page=read('public/esat-practice-tests/tests/esat-october-2026-engineering/index.html');
  const config={...parse(page,'owner-settings'),solutionPdfUrl:solutions,solutionPdfUrls:{}};
  const modules=['maths1',a,b].map(section=>({
    id:section,name:labels[section],durationSeconds:2400,sourceFile:section+'.json',
    sourceSha256:hash(JSON.stringify(bank[section])), questions:questions(section,dir),
  }));
  const pack={id,edition,pathway,title:'ESAT January 2027 Predictive Mock Test',modules,config};
  page=page.replaceAll('ESAT Practice Test 2026',pack.title).replaceAll('Engineering',esc(pathway))
    .replace(/(esat-october-2026-(?:runtime|portal)\.js)\?v=[^"]+/g,'$1?v=jan2027-1');
  page=embed(page,'owner-settings',config);
  page=embed(page,'test-data',pack);
  assert.equal((page.match(/\?v=jan2027-1/g)||[]).length,2);
  finish(dir,page);
  esatKeys[id]={sourceDirectory:id, modules:modules.map(m=>m.name),keyVersion:'esat-january-2027-v1',...packKey(modules)};
}

const tmuaKey=tmua();
for (const [slug,stream] of Object.entries(streams)) esat(slug,stream);
const registry = '// Generated with node scripts/build-january-mocks.mjs --write-keys. Server use only.\n' +
  'export const JANUARY_TMUA = ' + JSON.stringify(tmuaKey,null,2) + ' as const;\n' +
  'export const JANUARY_ESAT = ' + JSON.stringify(esatKeys,null,2) + ' as const;\n';
const target='lib/server/january-2027-keys.ts';
if(process.argv.includes('--write-keys')) writeFileSync(target,registry);
else assert.equal(read(target).replace(/\r\n/g,'\n')===registry,true,'January registry differs from reviewed question content. Review and regenerate explicitly.');
console.log('January 2027 • 175 original questions • 7 timed forms • 14 paired books');
