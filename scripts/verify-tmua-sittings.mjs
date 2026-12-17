import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
const root = new URL('../public/practice-tests/tests/',import.meta.url)
const listing = readdirSync(root,{recursive:true}).filter(s=>s.endsWith('.html'))
const seen = new Set()
let cases = 0
for (const file of listing) {
  const src = readFileSync(new URL(file,root),'utf8')
  const selects = [...src.matchAll(/<select\b[^>]*\bid="(test-session|test-date|candidateSession)"[^>]*>([\s\S]*?)<\/select>/gi)]
  if (!selects.length) continue
  assert.equal(selects.length,1,file)
  const [,id,markup] = selects[0]
  const opts = [...markup.matchAll(/<option\b([^>]*)>([^<]+)<\/option>/gi)].map(([,attrs,text])=>({text,value:attrs.match(/value="([^"]+)"/)?.[1]??text,selected:/\bselected\b/.test(attrs)}))
  assert(opts.some(o=>o.text==='January 2027'),file)
  assert.equal(new Set(opts.map(o=>o.text)).size,opts.length,file)
  if (file.startsWith('full-')) assert.deepEqual(opts.filter(o=>o.selected).map(o=>o.text),['January 2027'],file)
  // Compile just the actual session assignment and report-property expressions, with a fake select. Never trigger network, timer, or account calls.
  const expr = re => { const match = re.exec(src); assert(match, file+' '+re);return match[0] }
  const body = id==='test-date'
    ? 'let '+expr(/testSession\s*=\s*document\.getElementById\(["']test-date["']\)\.value;/)+'({'+expr(/session:\s*testSession\b/)+'})'
    : id==='test-session'
      ? 'let state={};let '+expr(/sessionInput\s*=\s*document\.getElementById\(["']test-session["']\)/)+';'+expr(/state\.session\s*=\s*sessionInput\.value;/)+'({'+expr(/session:\s*state\.session\b/)+'})'
      : 'let report={candidate:{'+expr(/session:\s*\$\(\x27candidateSession\x27\)\.value/)+'}};({'+expr(/session:\s*report\.candidate\.session\b/)+'})'
  for (const opt of opts) {
    const getElementById = key => {assert.equal(key,id,file);return {value:opt.value}}
    const report = runInNewContext(body,{document:{getElementById},$:getElementById},{timeout:250})
    assert.equal(report.session,opt.text,file)
    cases++
  }
  seen.add(file)
  console.log('PASS',file,opts.map(o=>o.text).join(' / '))
}
// The two archived templates remain available. Include the generated
// October and January players when checking a built checkout as well.
const october=['index','reviewed'].filter(page=>listing.includes('tmua-october-2026/'+page+'.html')).length
const january=['index','reviewed'].filter(page=>listing.includes('tmua-january-2027/'+page+'.html')).length
assert.equal(seen.size,19+october+january)
assert.equal(cases,57+3*october+2*january)
console.log('Verified',seen.size,'TMUA tests and',cases,'sitting label → report pairs')
