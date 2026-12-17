"use client";
import { useState, useEffect } from "react";
import MathContent from "./MathContent";
import styles from "./ChemistryPractice.module.css";

type LogItem = {first:boolean, latest:boolean, tries:number, missed:boolean, code:string, course:string, time:number, advised?:boolean};
type Log = Record<string,LogItem>;
type Base = {account:string,course:string};
type Row = {id:string,code:string,marks:number,mc:boolean,sl:boolean};
function read(account:string):Log{
  try { const value = JSON.parse(localStorage.getItem("ib-chem:v1:"+account)||"{}");
    return value && typeof value==="object" ? value : {};
  }catch{return {}}
}
function write(account:string,id:string,value:LogItem){
  try {localStorage.setItem("ib-chem:v1:"+account,JSON.stringify({...read(account),[id]:value}));
    window.dispatchEvent(new Event("chemistry-change"));return true;
  }catch{return false}
}
function useBook(account:string){
  const [book,set]=useState<Log>({});
  useEffect(()=>{
    function sync(){set(read(account))}
    sync(); window.addEventListener("chemistry-change",sync);window.addEventListener("storage",sync);
    return ()=>{window.removeEventListener("chemistry-change",sync);window.removeEventListener("storage",sync)}
  },[account]);
  return book;
}
export function ChemistryTools({hasMatches,account,course,rows,practice,back,seed}:{hasMatches:boolean,rows:Row[],practice:string,back:string,seed:string}&Base){
  const book=useBook(account);
  const [remaining,setRemaining]=useState<number|null>(null);
  const [minutes,setMinutes]=useState(15);
  const [saved,setSaved]=useState(true);
  const [paper,setPaper]=useState<Record<string,string>>({});
  const [done,setDone]=useState(false);
  const key="ib-chem:timer:"+account+":"+seed+":"+course+":"+rows.map(r=>r.id).join(".");
  const parts=seed.split("-");
  const seconds=Number(parts[1])*60;
  useEffect(()=>{
    if(!seed)return;
    let end=Date.now()+seconds*1000;
    try{
      const prev=sessionStorage.getItem(key);
      if(prev){const state=JSON.parse(prev);end=state.end;setDone(!!state.done);setPaper(state.paper||{})}
      else sessionStorage.setItem(key,JSON.stringify({end}));
    }catch{setSaved(false)}
    function tick(){setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000)))}
    tick(); const timer=setInterval(tick,1000);return ()=>clearInterval(timer)
  },[key,seconds,seed]);
  const timed=!!seed, review=done||remaining===0;
  const mistakes=Object.entries(book).filter(([id,x])=>x.missed && /^ib-chem-[sr][1-3]-\d{3}$/.test(id) && (course==="hl"||x.course==="sl"));
  const attempts=Object.values(book).filter(x=>x.tries>0&&(course==="hl"||x.course==="sl"));
  const correct=attempts.filter(x=>x.first).length;
  const scores=rows.reduce((sum,r)=>sum+Number(paper[r.id]||0),0);
  const total=rows.reduce((sum,r)=>sum+r.marks,0);
  const complete=rows.filter(r=>paper[r.id]!==undefined && paper[r.id]!=="").length;
  function save(next:Record<string,string>,finished:boolean){
    try{const state=JSON.parse(sessionStorage.getItem(key)||"{}");sessionStorage.setItem(key,JSON.stringify({...state,paper:next,done:finished}))}catch{setSaved(false)}
  }
  function start(){
    const url=new URL(practice,window.location.href);url.searchParams.set("test",Date.now()+"-"+minutes);window.location.assign(url.toString())
  }
  return <section className={styles.tools} aria-label="Chemistry practice">
    {timed?<><div className={styles.row}><strong>{review?"Mark your work":"Timed practice"}</strong>
      <b role="timer">{review?(done?"Finished":"Time up"):remaining===null?"Starting…":Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")}</b>
      <span>{rows.length} questions · {total} marks</span>
      {!review&&<button onClick={()=>{setDone(true);save(paper,true)}}>Finish and review</button>}
      <a href={back}>Return to bank</a></div>
      {review?<><p>Open the mark schemes below. Record the marks you earned for each question. Partial scores enter your mistake notebook.</p>
      <div className={styles.row}>{rows.map(r=><label key={r.id}>Q{Number(r.id.slice(-3))} <select aria-label={"Marks for "+r.id} value={paper[r.id]??""} onChange={e=>{
        const v=e.target.value,next={...paper,[r.id]:v};setPaper(next);save(next,true);
        if(v!==""){const old=read(account)[r.id],ok=Number(v)===r.marks;
          if(!write(account,r.id,{first:old?.tries?old.first:ok,latest:ok,tries:old?.tries||1,missed:!ok,course:r.sl?"sl":"hl",code:r.code,time:Date.now()}))setSaved(false)}
      }}><option value="">—</option>{Array.from({length:r.marks+1},(_,i)=><option value={i} key={i}>{i}</option>)}</select> / {r.marks}</label>)}<strong>{scores}/{total} · {complete}/{rows.length} marked</strong></div></>:<p>Work on paper. Hints and schemes unlock when you finish or time runs out. Use the same tab to resume.</p>}
      {!saved&&<p role="alert">Storage is unavailable. Keep this tab open and save your marks separately.</p>}
      {!review&&<style>{'[data-chem-timed] {display:none!important}'}</style>}
    </>:<>
    <div className={styles.row}><strong>Topic test</strong>
      <div role="group" className={styles.row} aria-label="Duration in minutes">{[10,15,25,40,60].map(n=><button type="button" key={n} aria-pressed={minutes===n} onClick={()=>setMinutes(n)}>{n} min</button>)}</div>
      <button disabled={!hasMatches} onClick={start}>Start timed set</button>
      <span>{attempts.length?correct+" / "+attempts.length+" full marks on first attempt":"Use filters to choose your topics"}</span>
    </div>
    <details><summary>Mistake notebook · {mistakes.length}</summary>
    <p>Saved for your account in this browser. First attempts include self-marked work. A correct retry clears an item from review.</p>
    <div className={styles.row}>{mistakes.map(([id,x])=><a key={id} href={"/ib/questions/"+id+"?course="+course}>{x.code} · Q{Number(id.slice(-3))}</a>)}
    {!mistakes.length&&<span>No questions awaiting review.</span>}</div>
    </details></>}
  </section>
}
type Result={correct:boolean,answer:string,why:string};
export function ChemistryAction({id,code,mc,account,course,sl}:{id:string,code:string,mc:boolean,sl:boolean}&Base){
  const book=useBook(account), last=book[id];
  const [choice,choose]=useState("");
  const [result,setResult]=useState<Result|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [hints,setHints]=useState<string[]>([]);
  const [report,setReport]=useState("");
  const [reportOpen,toggle]=useState(false);
  
  const topic=Object.values(book).filter(x=>x.code===code&&x.tries>0&&(course==="hl"||x.course==="sl"));
  const fraction=topic.filter(x=>x.first).length/topic.length;
  function log(ok:boolean,manual=false){
    const old=read(account)[id];
    if(!write(account,id,{first:old?.tries?old.first:ok,latest:ok,tries:(old?.tries||0)+(manual?0:1),missed:!ok,course:sl?"sl":"hl",code,time:Date.now(),advised:!!hints.length}))setError("Browser storage is unavailable. Your progress could not be saved.");
  }
  async function request(hint:boolean){
    setBusy(true);setError("");
    try{
      const res=await fetch("/ib/chemistry-check",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,course,...(hint?{hint:hints.length+1}:{choice})}),cache:"no-store"});
      if(!res.ok||res.redirected)throw new Error();
      const data=await res.json();
      if(hint)setHints(h=>[...h,data.hint]);else {setResult(data);log(data.correct)}
    }catch{setError("Unable to load feedback. Check your connection or sign in again.")}finally{setBusy(false)}
  }
  return <div className={styles.action}>
    {mc&&<><div role="group" aria-label={"Answer for "+id} className={styles.row}>{["A","B","C","D"].map(letter=><button key={letter} disabled={busy||!!result} aria-pressed={choice===letter} onClick={()=>{choose(letter)}}>{letter}</button>)}</div>
    {!result?<button className={styles.submit} disabled={!choice||busy} onClick={()=>request(false)}>Check answer</button>:<div className={styles.feedback} role="status"><strong>{result.correct?"Correct":"Review your choice"} · {result.answer}</strong><MathContent>{result.why}</MathContent><button onClick={()=>{setResult(null);choose("");setHints([])}}>Try again</button></div>}</>}
    {!result&&<>{hints.map((h,i)=><p key={i}><strong>Hint {i+1}</strong> {h}</p>)}{hints.length<2&&<button disabled={busy} onClick={()=>request(true)}>{hints.length?"Next hint":"Get a hint"}</button>}</>}
    <button onClick={()=>log(!!last?.missed,true)}>{last?.missed?"Remove from notebook":"Save for review"}</button>
    {topic.length>=4&&<small>{code} · {Math.round(fraction*100)}% first-time success. {fraction>=.8?"Try Grade 7.":fraction<.5?"Revisit the fundamentals.":"Try a mixed set."}</small>}
    <button onClick={()=>toggle(!reportOpen)} aria-expanded={reportOpen}>Report issue</button>
    {reportOpen&&<><label>Describe the issue<textarea maxLength={500} value={report} onChange={e=>setReport(e.target.value)} /></label>
    <a href={"https://wa.me/447459070019?text="+encodeURIComponent("IB Chemistry "+id+" ("+course.toUpperCase()+")\n"+report)} target="_blank" rel="noopener noreferrer">Review report in WhatsApp ↗</a></>}
    {error&&<p role="alert">{error}</p>}
  </div>
}