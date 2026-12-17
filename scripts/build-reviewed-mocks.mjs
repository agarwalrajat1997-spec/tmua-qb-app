// The original and first revision remain independently markable and resumable.
// Build this edition from their complete HTML, with one shared patch per module.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse, embed, esc, inline, prose, table, replaceOnce } from './mock-markup.mjs';

const root = 'content/reviewed-mocks';
const read = path => readFileSync(path,'utf8');
const hash = obj => createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const keys = {};
const slugs = ['engineering','maths-2-chemistry','maths-2-biology','physics-chemistry','physics-biology','chemistry-biology'];
const version = 'v20261217';
const labels = 'ABCDEFGH';
const host = 'https://apps.thrivingscholars.com';
const css = `<style>
.oct-figure img{display:block;width:100%;height:auto;max-height:none;max-width:660px;margin:0 auto;background:white}
.oct-table td,.oct-table th{border-color:currentColor}
.oct-figure img,.oct-figure svg{object-fit:contain}
.oct-scroll{padding-bottom:.25em}
</style>`;
function picture(item,dir,original) {
  if (!item.diagram) return '';
  if (item.diagram === 'ORIGINAL') {
    const fig = original.match(/<figure\b[\s\S]*?<\/figure>/)?.[0];
    assert.ok(fig,'Missing retained figure');
    return fig.replace(/<figcaption>[\s\S]*?<\/figcaption>/,'');
  }
  assert.match(item.diagram,/^[a-zA-Z0-9_-]+\.svg$/);
  const svg=read((item.diagram.startsWith('rev') ? root : 'content/january-2027')+'/'+item.diagram);
  assert.match(svg,/<svg\b/);
  assert.doesNotMatch(svg,/<script|<foreignObject|[\s]on\w+\s*=|javascript:|href=["'](?:https?:|\/\/)/i);
  writeFileSync(dir+'/'+item.diagram,svg);
  const alt=item.alt||svg.match(/aria-label="([^"]+)"/)?.[1]||svg.match(/<title>([^<]+)<\/title>/)?.[1]||item.topic;
  return `<figure class="oct-figure"><img src="./${item.diagram}" alt="${esc(alt)}"></figure>`;
}

function patchQuestion(q,item,dir,tmua) {
  assert(item.stem && item.solution && item.tip && item.topic);
  assert(item.options.length>=5 && item.options.length<=8);
  assert.equal(new Set(item.options.map(o=>o.trim())).size,item.options.length);
  const answer=item.answer, text=s=>s.replaceAll('$','');
  const options=item.options.map((value,i)=>({label:labels[i],html:inline(value),...(tmua?{}:{text:text(value)})}));
  const correct=options.find(o=>o.label===answer);
  assert.ok(correct);
  if(item.table) assert(item.table.every(row=>row.length===item.table[0].length));
  const image=picture(item,dir,q.stemHtml||q.questionHtml);
  const stem=prose(item.stem)+table(item.table)+image;
  const solution=prose(item.solution), tip='<strong>Exam tip</strong> '+inline(item.tip);
  const base={...q, topic:item.topic, subtopic:'', tags:[], difficulty:null,options,correctAnswer:answer};
  if(tmua) return {...base,assets:[],stemHtml:stem,solutionHtml:solution,tipHtml:tip};
  return {...base,questionHtml:stem,questionText:text([item.stem,...(item.table||[]).map(r=>r.join(' | '))].join('\n')),
    correctAnswerText:correct.text,
    solutionHtml:`<div class="solution-header"><span class="solution-title">Worked solution</span><span class="correct-answer">Answer ${answer}</span></div>${solution}<p>${tip}</p>`,
    solutionText:text('Answer '+answer+'\n'+item.solution+'\n'+item.tip),
    metadataStatus:'Reviewed',assets:{embeddedImages:image.includes('<img')?1:0,inlineDiagrams:image.includes('<svg')?1:0}};
}

for(const [sitting,edition] of [['october-2026','october-2026-r3'],['january-2027','january-2027-r2']]) {
  const jan=sitting==='january-2027';
  const {changes,order}=JSON.parse(read(root+'/'+sitting+'.json'));
  const byId=new Map(changes.map(q=>[q.module+':'+q.n,q]));
  assert.equal(byId.size,changes.length);
  const used=new Set(), signatures=new Map();
  for(const slug of [null,...slugs]) {
    const tmua=slug===null;
    const base=tmua?'/practice-tests':'/esat-practice-tests';
    const book=tmua?'tmua-'+sitting:'esat-'+sitting+(jan?'-'+slug:'');
    const folder=tmua?book:'esat-'+sitting+'-'+slug;
    const dir='public'+base+'/tests/'+folder;
    const previous=tmua||jan?'index.html':'october-mock.html';
    const tag=tmua?'tmua-data':'test-data';
    let page=read(dir+'/'+previous);
    const data=parse(page,tag);
    assert.equal(data.edition,jan?'january-2027':'october-2026-r2');
    data.edition=edition;
    const units=tmua?data.papers:data.modules;
    for(const unit of units) {
      const original=unit.questions;
      const sequence=order[unit.id]||original.map((_,i)=>i+1);
      assert.deepEqual(sequence.toSorted((a,b)=>a-b),original.map((_,i)=>i+1));
      unit.questions=sequence.map((n,i)=>{
        const k=unit.id+':'+n;
        const item=byId.get(k);
        if(item)used.add(k);
        const q=item ? patchQuestion(original[n-1],item,dir,tmua) : original[n-1];
        if(tmua) return {...q,id:unit.id+'-'+String(i+1).padStart(2,'0')};
        return {...q,id:unit.id+'-q'+(i+1),number:i+1};
      });
      const signature=hash(unit.questions.map(q=>[q.stemHtml||q.questionHtml,q.options,q.correctAnswer,q.solutionHtml]));
      if(signatures.has(unit.id))assert.equal(signature,signatures.get(unit.id),unit.id);
      signatures.set(unit.id,signature);
      if(!tmua)unit.sourceSha256=signature;
    }
    const questions=units.flatMap(m=>m.questions), answers=questions.map(q=>q.correctAnswer);
    const paths=['solutions','papers'].map((kind,i)=>base+'/'+kind+'/'+version+'/'+book+(i?'-questions':'-solutions')+'.pdf');
    const [solutions,paper]=paths;
    // The explicit proofing run emits inputs for the print compositor. Normal
    // builds require all matching, signed-off books and the reviewed registry.
    if(!process.argv.includes('--proof')) for(const path of paths) {
      const pdf=readFileSync('public'+path);
      assert(pdf.length>10000 && pdf.subarray(0,5).toString()==='%PDF-',path);
    }
    if(tmua) {
      const priorPdf=jan?base+'/papers/'+book+'-questions.pdf':base+'/solutions/'+book+'-questions.pdf';
      page=replaceOnce(page,host+priorPdf,host+paper);
      data.settings.solutionBookUrl=host+solutions;
      data.sourceBook=book+'-solutions.pdf';
      const resume=`<p class="small-note"><a href="index.html?edition=prior">Resume or review the previous edition</a></p>`;
      if(jan) page=replaceOnce(page,'<h1>${esc(pack.title)}</h1>', '<h1>${esc(pack.title)}</h1>'+resume);
      else page=replaceOnce(page,'Resume or review the earlier version</a></p>','Resume the original edition</a> · <a href="index.html?edition=prior">Resume the previous edition</a></p>');
    } else {
      data.config.solutionPdfUrl=host+solutions;
      data.config.questionPdfPath=paper;
      data.config.solutionPdfUrls={};
      page=embed(page,'owner-settings',data.config);
      page=page.replace(/(esat-october-2026-(?:runtime|portal)\.js)\?v=[^"]+/g,'$1?v='+version);
      assert.equal(page.split('?v='+version).length,3);
    }
    page=embed(page,tag,data);
    writeFileSync(dir+'/reviewed.html',replaceOnce(page,'</head>',css+'</head>'));
    keys[data.id]={edition,answerKey:answers.join(''),canonicalSha256:hash(answers),
      keyVersion:(tmua?'tmua-':'esat-')+edition,optionCounts:questions.map(q=>q.options.length)};
  }
  assert.equal(used.size,changes.length);
  assert.equal(signatures.size,7);
  console.log(edition,used.size,'edited questions across seven shared units');
}
assert.equal(Object.keys(keys).length,14);
const file='lib/server/reviewed-mock-keys.ts';
const registry='// Generated by scripts/build-reviewed-mocks.mjs --write-keys. Server only.\nexport const REVIEWED_MOCK_KEYS = {\n'+Object.entries(keys).map(([key,value])=>'  '+JSON.stringify(key)+': '+JSON.stringify(value)+',').join('\n')+'\n} as const;\n';
if(process.argv.includes('--write-keys'))writeFileSync(file,registry);
else assert.equal(read(file).replace(/\r\n/g,'\n'),registry,'Reviewed keys changed. Verify the source before regenerating.');

