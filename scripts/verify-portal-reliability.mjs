import * as questionIdentities from "../lib/qb/question-identities.ts";
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Execute the real shared browser scripts, with authenticated account ownership,
// durable outboxes, storage events, quota failures and outage/reload scenarios.
await import('./verify-qb-durable-sync.mjs');
const plain = value => JSON.parse(JSON.stringify(value));
const rich = { answers: Object.fromEntries(Array.from({ length: 100 }, (_, i) => [String(i + 1), {
  selected: 'A', checked: true, isCorrect: true, flagged: i === 0,
  time_spent: 47, solution_html: 'x'.repeat(4096)
}])), filters: { topics: ['Algebra'] } };
const small = plain(rich);
for (const answer of Object.values(small.answers)) delete answer.solution_html;

// Execute real TS route handlers with a scoped Supabase double.
function moduleAt(file,imports={}) {
  const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const ctx=vm.createContext({exports:{},require:name=>{if(name==="@/lib/qb/question-identities")return questionIdentities;if(!(name in imports))throw Error(name);return imports[name];},
    console:{error(){}},process:{env:{}},Response,Request,URL,Date,JSON,AbortSignal,DOMException,fetch,setTimeout,clearTimeout});
  vm.runInContext(code,ctx);return ctx.exports;
}
const recoveryModule=moduleAt('lib/auth/service-recovery.ts');
const compactModule=moduleAt('lib/qb/compact-progress.ts');
assert.deepEqual(plain(compactModule.compactProgressState(rich)),plain(small));
let authError=null,accessError=null,allowed=true,rpcArgs;
let authUser={id:'isolated-user',email:'student@example.test'};
let userLookups=0,claimChecks=0;
const db={auth:{getUser:async()=>{userLookups++;return {data:{user:authUser},error:authError};},getClaims:async()=>{claimChecks++;return {data:authUser?{claims:{sub:authUser.id,email:authUser.email}}:null,error:authError};}},
  from:table=>{
    const q={select:()=>q,ilike:()=>q,eq:()=>q,or:()=>q,
      limit:()=>({retry:async enabled=>{assert.equal(enabled,false);return {data:allowed?[{approved:true}]:[],error:accessError};}}),
      maybeSingle:()=>({retry:async enabled=>{assert.equal(enabled,false);return {data:{data:{parsed:rich}},error:null};}})};return q;
  },rpc:async(name,args)=>{rpcArgs={name,args};return {data:'2026-09-20T17:00:00Z',error:null};}};
const api=moduleAt('app/api/qb/user-progress/route.ts',{
  '@/utils/supabase/server':{supabaseServer:async()=>db},
  '@/lib/qb/compact-progress':compactModule,'@/lib/auth/service-recovery':recoveryModule
});
const req=()=>new Request('https://portal.test/api/qb/user-progress?product=tmua-question-bank&format=compact-v2');
authError={name:'AuthRetryableFetchError'};assert.equal((await api.GET(req())).status,503);
authError=null;accessError={message:'Database timeout'};assert.equal((await api.GET(req())).status,503);
accessError=null;allowed=false;assert.equal((await api.GET(req())).status,403);
allowed=true;const read=await api.GET(req());assert.equal(read.status,200);
const data=await read.json();assert.equal(data.data.raw,undefined);assert.equal(data.data.parsed.answers['1'].solution_html,undefined);
const write=await api.POST(new Request('https://portal.test/api/qb/user-progress',{method:'POST',body:JSON.stringify({
  product:'tmua-question-bank',version:2,patch:{answers:{'8':{selected:'H',solution_html:'not stored'}}}
})}));
assert.equal(write.status,200);assert.equal(rpcArgs.name,'save_qb_app_state_v2');
assert.deepEqual(plain(rpcArgs.args.p_patch),{answers:{'8':{selected:'H'}}});

// The real access proxy never calls a database outage "pending approval".
const replies={
  next:()=>({kind:'next',cookies:{set(){},getAll:()=>[]}}),
  redirect:url=>({kind:'redirect',url,headers:new Headers(),cookies:{set(){},getAll:()=>[]}}),
  rewrite:(url,options)=>({kind:'rewrite',url,...options,cookies:{set(){},getAll:()=>[]}})
};
let needsIntroduction = false;
const proxy=moduleAt('proxy.ts',{
  '@/lib/portal-tour-entry':moduleAt('lib/portal-tour-entry.ts'),
  '@/lib/server/portal-tour':{tourStatus:async()=>({completed:!needsIntroduction,required:needsIntroduction})},
  '@supabase/ssr':{createServerClient:()=>db},
  'next/server':{NextResponse:replies},'@/lib/auth/service-recovery':recoveryModule});
const proxyRequest=path=>{
  const url=new URL(path,'https://portal.test');url.clone=()=>new URL(url);
  return {nextUrl:url,cookies:{getAll:()=>[],set(){}}};
};
authError={name:'AuthRetryableFetchError'};
let routed=await proxy.proxy(proxyRequest('/tmua-question-bank/index.html'));
assert.equal(routed.status,503);assert.equal(routed.url.pathname,'/service-unavailable');
assert.equal(routed.url.searchParams.get('next'),'/tmua-question-bank/index.html');
authError=null;accessError={message:'timeout'};
assert.equal((await proxy.proxy(proxyRequest('/esat-question-bank/index.html'))).status,503);
accessError=null;allowed=false;
assert.equal((await proxy.proxy(proxyRequest('/esat-question-bank/index.html'))).url.pathname,'/pending');
allowed=true;
assert.equal((await proxy.proxy(proxyRequest('/esat-question-bank/index.html'))).kind,'next');
assert.equal((await proxy.proxy(proxyRequest('/practice-tests/solutions/test.pdf'))).kind,'next');

needsIntroduction=true;
for (const [path,landing] of [
  ['/tmua-question-bank?qid=75','/dashboard'],
  ['/practice-tests/tests/tmua-january-2027/index.html?edition=prior','/dashboard'],
  ['/esat-question-bank/index_diff45_only.html','/esat'],
  ['/esat-practice-tests/tests/esat-january-2027-engineering/reviewed.html','/esat'],
]) {
  const redirect = await proxy.proxy(proxyRequest(path));
  assert.equal(redirect.url.pathname,landing);
  assert.equal(redirect.url.searchParams.get('afterTour'),path);
  if(landing==='/dashboard') assert.equal(redirect.url.searchParams.get('view'),'tmua');
  assert.equal(redirect.headers.get('Cache-Control'),'private, no-store');
}
assert.equal((await proxy.proxy(proxyRequest('/practice-tests/solutions/test.pdf'))).kind,'next');
assert.equal((await proxy.proxy(proxyRequest('/esat-practice-tests/tests/mock/plot.svg'))).kind,'next');
needsIntroduction=false;

// IB uses the existing verified session, never an unrelated programme purchase.
allowed=false;
const lookupsBeforeIb=userLookups;
assert.equal((await proxy.proxy(proxyRequest('/ib?subject=physics-hl&view=mocks'))).kind,'next');
authUser=null;
routed=await proxy.proxy(proxyRequest('/ib?subject=physics-hl&view=mocks'));
assert.equal(routed.url.pathname,'/ib-login');
assert.equal(routed.url.searchParams.get('next'),'/ib?subject=physics-hl&view=mocks');
assert.equal((await proxy.proxy(proxyRequest('/ib/private-question'))).url.pathname,'/ib-login');
authError={name:'AuthRetryableFetchError'};
assert.equal((await proxy.proxy(proxyRequest('/ib'))).status,503);
assert.equal(userLookups,lookupsBeforeIb,'IB proxy avoids duplicate remote user lookup');
assert.equal(claimChecks,4,'IB proxy verifies signed claims on each request');
assert.ok(proxy.config.matcher.includes('/ib/:path*'));
assert.ok(!proxy.config.matcher.includes('/ib-login/:path*'));
console.log('PASS: Compact deltas preserve answers/flags/timers; slow reads and offline reloads preserve new work; sync is serialized, deduplicated and backed off; transient access errors are 503, genuine denials remain 403.');
