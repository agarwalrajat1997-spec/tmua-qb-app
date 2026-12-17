// Build separately addressable editions. Never overwrite an in-progress sitting.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import katex from 'katex';

const edition = 'october-2026-r2';
const folder = 'content/october-2026';
const read = path => readFileSync(path, 'utf8');
const changes = JSON.parse(read(folder + '/items.json'));
const index = new Map(changes.map(item => [item.module + '/' + item.n, item]));
const used = new Set();
const bySubject = new Map();
const host = 'https://apps.thrivingscholars.com';
const tmuaFolder = '/practice-tests/solutions/tmua-october-2026';
const esatFolder = '/esat-practice-tests/solutions/esat-october-2026';
const suffix = '-solutions.pdf';
assert.equal(index.size, 37);
assert.equal(changes.length, index.size);

function dataBlock(id) {
  return new RegExp('(<script [^>]*id="' + id + '"[^>]*>)([\\s\\S]*?)(</script>)');
}
function parse(page, id) {
  const found = page.match(dataBlock(id));
  assert.ok(found, 'Missing data ' + id);
  return JSON.parse(found[2]);
}
function embed(page, id, obj) {
  const json = JSON.stringify(obj).replaceAll('<', '\\u003c');
  return page.replace(dataBlock(id), (_, open, old, close) => open + json + close);
}
function replaceOnce(page, before, after) {
  assert.ok(page.includes(before), 'Expected template fragment ' + before);
  return page.replace(before, () => after);
}
const esc = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function inline(text) {
  const parts = text.split('$');
  assert.equal(parts.length % 2, 1, text);
  return parts.map((part, i) => {
    if (!(i % 2)) return esc(part).replaceAll('\n','<br>');
    // Native MathML keeps the same typography offline, without a remote script.
    const math = katex.renderToString(part, { output:'mathml', throwOnError:true, trust:false })
      .replace('<span class="katex">','').replace(/<\/span>$/,'')
      .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g,'');
    return '<span class="oct-math" data-tex="' + esc(part) + '">' + math + '</span>';
  }).join('');
}
const prose = text => text.split(/\n\n+/).map(p => '<p>' + inline(p) + '</p>').join('');
function table(rows) {
  if (!rows) return '';
  const row = (r, tag) => '<tr>' + r.map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>';
  return '<div class="oct-scroll"><table class="oct-table"><thead>' + row(rows[0], 'th') +
    '</thead><tbody>' + rows.slice(1).map(r => row(r, 'td')).join('') + '</tbody></table></div>';
}
function figure(item, original) {
  let svg;
  if (item.diagram) {
    assert.match(item.diagram, /^[a-zA-Z0-9]+\.svg$/);
    svg = read(folder + '/' + item.diagram);
  } else if (item.module === 'physics' && item.n === 21) {
    svg = original.questionHtml.match(/<svg[\s\S]*?<\/svg>/)[0];
  } else return '';
  assert.doesNotMatch(svg, /<script|on\w+\s*=|foreignObject|javascript:/i);
  const type = item.module === 'P1' ? ' oct-graphs' : '';
  return '<figure class="oct-figure' + type + '">' + svg + '</figure>';
}
function revise(subject, tmua) {
  const size = tmua ? 20 : 27;
  assert.equal(subject.questions.length, size);
  assert.equal(subject.durationSeconds, tmua ? 4500 : 2400);
  const keys = subject.questions.map(q => q.correctAnswer);
  subject.questions.forEach((q, i) => {
    const key = subject.id + '/' + (i + 1);
    const item = index.get(key);
    if (item) {
      used.add(key);
      assert.equal(item.answer, keys[i], 'Key drift at ' + key);
      assert.equal(new Set(item.options).size, 5);
      assert.ok(item.solution && item.tip && item.stem);
      const diagram = figure(item, q);
      const stem = prose(item.stem) + table(item.table) + diagram;
      const steps = prose(item.solution);
      const tip = '<strong>Strategy</strong> ' + inline(item.tip);
      q.topic = item.topic;
      q.options = item.options.map((s, n) => ({
        label: String.fromCharCode(65 + n), html: inline(s), ...(tmua ? {} : { text:s }),
      }));
      if (tmua) {
        Object.assign(q, { stemHtml:stem, solutionHtml:steps, tipHtml:tip, assets:[] });
      } else {
        const heading = '<div class="solution-header"><span class="solution-title">Worked solution</span><span class="correct-answer">Answer ' + item.answer + '</span></div>';
        Object.assign(q, {
          questionHtml:stem,
          questionText:[item.stem, ...(item.table || []).map(r => r.join(' | '))].join('\n'),
          correctAnswerText:q.options.find(o => o.label === item.answer).text,
          solutionHtml:heading + steps + '<p>' + tip + '</p>',
          solutionText:'Answer ' + item.answer + '\n' + item.solution + '\n' + item.tip,
          assets:{ embeddedImages:0, inlineDiagrams:diagram ? 1 : 0 },
          metadataStatus:'October mock revision',
        });
      }
    }
    assert.ok((q.stemHtml || q.questionHtml)?.trim() && q.solutionHtml?.trim(), key);
    assert.equal(q.options.filter(o => o.label === keys[i]).length, 1, key);
  });
  assert.deepEqual(subject.questions.map(q => q.correctAnswer), keys);
  // All six pathways must serve the same question set for each shared module.
  const body = JSON.stringify(subject.questions.map(q => [q.questionHtml || q.stemHtml, q.options, q.correctAnswer, q.solutionHtml]));
  if (bySubject.has(subject.id)) assert.equal(body === bySubject.get(subject.id), true, subject.id);
  else bySubject.set(subject.id, body);
}

const style = `<style>
.oct-math{display:inline-block;vertical-align:middle;max-width:100%;overflow-x:auto;overflow-y:hidden;padding:0.14em 0.04em;line-height:1.25}
.oct-math math{font-size:1.09em;color:inherit}
.oct-scroll,.oct-figure{display:block;max-width:100%;margin:1em auto;overflow:auto}
.oct-figure svg{display:block;background:white;margin:0 auto;max-width:670px;width:100%;height:auto;max-height:none}
.oct-figure.oct-graphs svg{width:100%;min-width:590px;max-width:1000px}
.oct-table{border-collapse:collapse;margin:0 auto;font-size:0.95em;text-align:center}
.oct-table td,.oct-table th{padding:0.38em 0.7em;border:1px solid #8e9da7;text-align:center}
.oct-table th{font-size:0.93em}
.oct-intro{font-size:1rem;line-height:1.5;max-width:68ch;margin:0.75em auto}
</style>`;
function output(path, page) {
  mkdirSync(dirname(path), {recursive:true});
  writeFileSync(path, replaceOnce(page, '</head>', style + '</head>'));
}

function tmua() {
  const old = '/practice-tests/tests/tmua-2026-predictive-paper/index.html';
  let page = read('public' + old);
  const pack = parse(page, 'tmua-data');
  assert.equal(pack.papers.length, 2);
  for (const paper of pack.papers) revise(paper, true);
  pack.edition = edition;
  pack.title = 'TMUA October Mock Test';
  pack.settings.solutionBookUrl = host + tmuaFolder + suffix;
  pack.sourceBook = 'tmua-october-2026-solutions.pdf';
  const welcome = '<p class="oct-intro">Inspired by recollections shared by students who sat the October 2026 TMUA. These original questions are designed to closely reflect the reasoning, pace and difficulty of the exam.</p>';
  const older = '<p class="small-note"><a href="' + old + '?edition=original">Resume or review the earlier version</a></p>';
  page = embed(page, 'tmua-previous-config', { configs:[] });
  page = page.replace(/<!-- TS TMUA DELIVERY PATCH[\s\S]*?-->/, '');
  page = replaceOnce(page, 'TMUA 2026 Predictive Practice Test |', pack.title + ' |');
  page = replaceOnce(page, '<h1>${esc(pack.title)}</h1>', '<h1>${esc(pack.title)}</h1>' + welcome + older);
  page = replaceOnce(page, '<h1>TMUA instructions</h1>', '<h1>TMUA October Mock Test</h1>' + welcome);
  page = replaceOnce(page, 'test_id:pack.id,test_title:pack.title', 'test_id:pack.id,test_title:pack.title,mock_edition:pack.edition');
  page = replaceOnce(page, '2026-11-r1/predictive-paper-questions.pdf', 'tmua-october-2026-questions.pdf');
  page = replaceOnce(page, 'mstyle semantics annotation', 'mstyle mspace mpadded semantics annotation');
  page = replaceOnce(page, 'display mathvariant xmlns', 'display mathvariant xmlns stretchy accent fence scriptlevel displaystyle mathsize font-weight');
  page = embed(page, 'tmua-data', pack);
  assert.doesNotMatch(page, /predictive-paper-(questions|worked)\.pdf/);
  output('public/practice-tests/tests/tmua-october-2026/index.html', page);
}

function esat(pathway) {
  const path = 'public/esat-practice-tests/tests/esat-october-2026-' + pathway;
  let page = read(path + '/index.html');
  const pack = parse(page, 'test-data');
  assert.equal(pack.id, 'esat-october-2026-' + pathway);
  assert.equal(pack.modules.length, 3);
  for (const module of pack.modules) revise(module, false);
  pack.edition = edition;
  pack.title = 'ESAT October Mock Test';
  pack.config = { ...pack.config, ...parse(page, 'owner-settings'), solutionPdfUrl:host + esatFolder + suffix, solutionPdfUrls:{} };
  page = page.replaceAll('ESAT Practice Test 2026', pack.title)
    .replace(/(esat-october-2026-(?:runtime|portal)\.js)\?v=[^"]+/g,'$1?v=20261217-r2b');
  page = embed(page, 'owner-settings', pack.config);
  page = embed(page, 'test-data', pack);
  assert.equal(parse(page, 'owner-settings').solutionPdfUrl, pack.config.solutionPdfUrl);
  assert.equal((page.match(/\?v=20261217-r2b/g) || []).length,2);
  output(path + '/october-mock.html', page);
}

for (const file of [tmuaFolder + suffix, tmuaFolder + '-questions.pdf', esatFolder + suffix, '/esat-practice-tests/papers/esat-october-2026-questions.pdf']) {
  const pdf = readFileSync('public' + file);
  assert.ok(pdf.length > 10000 && pdf.subarray(0,5).toString() === '%PDF-', file);
}
tmua();
for (const pathway of ['engineering','physics-chemistry','physics-biology','maths-2-chemistry','maths-2-biology','chemistry-biology']) esat(pathway);
assert.equal(used.size, index.size);
assert.equal(bySubject.size, 7);
console.log('October Mock Tests built. 37 revisions, 175 unique slots, seven timed sittings and unchanged marking keys.');
