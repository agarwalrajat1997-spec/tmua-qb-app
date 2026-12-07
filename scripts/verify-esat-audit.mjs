import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { currentAttempt, mergeProgressSources } from '../lib/esat-bank-progress.ts';

const root = process.cwd();
const manifest = JSON.parse(readFileSync('supabase/data-fixes/20261207_esat_audit.json', 'utf8'));
assert.equal(manifest.patches.length,91);
const followup = JSON.parse(readFileSync('supabase/data-fixes/20261207_esat_blank_option.json', 'utf8'));
manifest.patches.push(...followup.patches);
assert.equal(manifest.patches.length,92);
assert.equal(Object.keys(manifest.aliases).length,6);
const cutoff = '2026-12-07T12:00:00Z';
const question = { qid:'canonical',id:'id',aliases:['duplicate'],attempts_invalid_before:cutoff,paper:'ESAT Mathematics 1',topic:'Algebra',subtopic:'',difficulty:1,display_order:1 };
const stale = { selected_answer:'B',status:'wrong',flagged:true,time_spent:42,answer_submitted_at:'2026-12-01T12:00:00Z' };
const cleared = currentAttempt(question, stale);
assert.equal(cleared.selected_answer,null); assert.equal(cleared.flagged,true); assert.equal(cleared.time_spent,42);
assert.equal(mergeProgressSources([question],{duplicate:stale},null).canonical.selected_answer,null);
const fresh={...stale,answer_submitted_at:'2026-12-07T12:01:00Z'};
assert.equal(currentAttempt(question,fresh),fresh);
const newHint={status:'seen',assisted:true,updated_at:'2026-12-07T12:01:00Z'};
assert.equal(currentAttempt(question,newHint),newHint);
assert.equal(mergeProgressSources([{...question,attempts_invalid_before:null}],{duplicate:stale},null).canonical.selected_answer,'B');

const snippets=[];
for (const patch of manifest.patches) {
  const changes=patch.changes;
  for(const field of ['prompt_html','solution_html','nice_tip_html']) if(changes[field]) snippets.push({qid:patch.qid,field,html:changes[field]});
  for(const option of changes.options||[]) snippets.push({qid:patch.qid,field:`option ${option.label}`,html:option.html});
  if(changes.options) assert.equal(new Set(changes.options.map(o=>o.html.replace(/\s/g,''))).size,changes.options.length,patch.qid);
}
const assetNames=readdirSync('public/esat-question-bank/diagrams').filter(p=>p.endsWith('.svg'));
assert.equal(assetNames.length,18);
for(const {qid,field,html} of snippets) {
  assert(!/<svg\b|transform\s*:/i.test(html),`${qid} ${field}: unsupported inline rendering`);
  const outside=html.replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$/g,'');
  assert(!/\\[a-zA-Z]+/.test(outside),`${qid} ${field}: raw TeX`);
  for(const match of html.matchAll(/src="(\/esat-question-bank\/diagrams\/[^"<>]+)"/g)) assert(existsSync(path.join(root,'public',match[1])));
}

if(process.argv.includes('--browser')) {
  const bundle=await build({stdin:{contents:`import React from 'react'; import {createRoot} from 'react-dom/client'; import {MathHtml} from './src/tmua-studio/components/MathHtml';
    window.completed=0; const done=()=>window.completed++; window.render=(items)=>createRoot(document.getElementById('root')).render(React.createElement(React.Fragment,null,...items.map((item,i)=>React.createElement('section',{key:i,'data-qid':item.qid},React.createElement('h3',null,item.qid+' '+item.field),React.createElement(MathHtml,{html:item.html,onTypeset:done})))));`,resolveDir:root,loader:'tsx'},bundle:true,write:false,format:'iife',platform:'browser'});
  const server=http.createServer((req,res)=>{
    if(req.url==='/fixture.js'){res.setHeader('content-type','text/javascript');res.end(bundle.outputFiles[0].text);return;}
    if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><html><head><style>body{font:16px Arial;background:#f4f6fa;color:#182b45;margin:24px}section{background:white;border:1px solid #ccd4dd;margin:16px;padding:18px}img{max-width:100%;height:auto}.gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}.gallery img{width:100%;max-height:240px}</style></head><body><button id="retry" onclick="window.dispatchEvent(new Event(\'ts-retry-math\'))">Retry maths</button><div id="root"></div><script src="/fixture.js"></script></body></html>');return;}
    const file=path.resolve(root,'public','.'+decodeURIComponent(req.url.split('?')[0]));
    if(!file.startsWith(path.resolve(root,'public')+path.sep)||!existsSync(file)){res.writeHead(404).end();return;}
    res.setHeader('content-type',file.endsWith('.svg')?'image/svg+xml':'text/javascript');res.end(readFileSync(file));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${server.address().port}`;
  const candidates=[chromium.executablePath(),'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'];
  const executablePath=candidates.find(existsSync);
  assert(executablePath,'A Chromium browser is required for the rendering test');
  const browser=await chromium.launch({headless:true,executablePath});
  try {
    const page=await browser.newPage({viewport:{width:1300,height:900}});
    await page.goto(url); await page.evaluate(items=>window.render(items),snippets);
    await page.waitForFunction(n=>window.completed===n,snippets.length,{timeout:120000});
    const errors=await page.locator('mjx-merror, [data-mjx-error], .math-format-error').allTextContents();
    assert.deepEqual(errors,[],'Every changed expression must typeset without errors');
    const bad=await page.locator('img').evaluateAll(images=>images.filter(img=>!img.complete||!img.naturalWidth).map(img=>img.src));
    assert.deepEqual(bad,[],'Every diagram must load');
    await page.evaluate(items=>{document.getElementById('root').innerHTML='<div class="gallery">'+items.map(name=>'<section><h3>'+name+'</h3><img src="/esat-question-bank/diagrams/'+name+'"></section>').join('')+'</div>';},assetNames);
    await page.waitForFunction(()=>[...document.images].every(img=>img.complete&&img.naturalWidth));
    await page.screenshot({path:path.resolve(root,'../esat-diagrams-verified.png'),fullPage:true});
    await page.close();
    for(const mode of ['missing-startup','rejected-startup','network']) {
      const recovery=await browser.newPage(); let first=true;
      await recovery.route('**/tex-svg.js',async route=>{
        if(!first)return route.continue(); first=false;
        if(mode==='network')return route.abort();
        return route.fulfill({contentType:'text/javascript',body:mode==='missing-startup'?'window.MathJax={};':`window.MathJax={startup:{promise:new Promise((resolve,reject)=>setTimeout(()=>reject(Error('test startup failure')),10))}};`});
      });
      await recovery.goto(url); await recovery.evaluate(()=>window.render([{qid:'recovery',field:'math',html:'<p>\\(\\frac{1}{2}\\)</p><img src="x" onerror="window.__unsafe=true"><svg onload="window.__unsafe=true"></svg>'}]));
      await recovery.locator('.math-format-error').waitFor();
      await recovery.locator('#retry').click();
      await recovery.waitForFunction(()=>window.completed===1,{},{timeout:60000});
      assert.equal(await recovery.locator('.math-format-error').count(),0);
      assert.equal(await recovery.evaluate(()=>!!window.__unsafe),false,'The strict HTML sanitizer must remain effective');
      assert.equal(await recovery.locator('mjx-container').count(),1);
      await recovery.close();
    }
  } finally {await browser.close();server.close();}
  console.log(`PASS: ${snippets.length} corrected HTML fragments typeset, 18 diagrams load, XSS removed, and network/missing/rejected startup failures recover.`);
}
console.log('PASS: patch invariants, unique options, delimiters, duplicate aliases, old-attempt invalidation and bookmark retention.');
