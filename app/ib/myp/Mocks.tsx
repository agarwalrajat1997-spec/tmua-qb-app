"use client";

import { useEffect, useRef, useState } from "react";
import { courses, criteriaFor, type Course } from "@/lib/myp/catalog";
import { listPapers, openPaper, submitPaper, scorePaper } from "./papers";
import { allocations, type Offer, type Sitting, type Scheme } from "./paper";
import { Content, Stimulus } from "./Practice";
import Workspace,{hasWork} from "./Workspace";
import Lab from "./Lab";
import s from "./mocks.module.css";
import {paperResult} from "./plan";

type Props={practise?:(c:string)=>void;course:Course;exam:Sitting|null;launch:(q:Sitting|null)=>void};
const sum=(v:number[])=>v.reduce((a,b)=>a+b,0);
const top=()=>window.scrollTo(0,0);
const fault="Couldn’t connect. Check your access and connection, then try again.";
const label=(id:Course)=>courses.find(c=>c.id===id)?.name;

export default function Mocks({course,exam,launch,practise}:Props) {
  const [offers,setOffers]=useState<Offer[]|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [retry,refresh]=useState(0);
  useEffect(()=>{
    if(exam)return;
    let active=true;
    setError("");
    listPapers(course).then(r=>{
      if(active){setOffers(r);if(!r)setError(fault);}
    }).catch(()=>{if(active)setError(fault);});
    return ()=>{active=false;};
  },[course,exam,retry]);
  if (exam)return <Desk key={exam.session.id} paper={exam} exit={()=>{launch(null);top();}}/>;
  const maths=course==="MS"||course==="ME";
  const plan=maths?[["Knowledge and techniques","A + C",33],["Real-life applications","D + C",33],["Investigating patterns","B + C",34]]:
    [["Knowing and understanding","A",25],["Investigation skills","B + C",50],["Science in context","D",25]];
  async function start(id:string,review?:string){
    if(busy)return;
    setError("");setBusy(true);
    try {
      const p=await openPaper(id,review);
      if(!p)throw Error();
      launch(p);top();
    }catch{setBusy(false);setError(fault);}
  }
  const scores=(offers||[]).map(paperResult).filter(r=>r!==null);
  const criteria=criteriaFor(course);
  const phases:Record<string,string>={"02":"Fairness and development","03":"Orientation in space and time","04":"Personal and cultural expression","05":"Globalization and sustainability"};
  return <section className={s.box}>
    {!offers && !error && <p role="status">Checking available papers…</p>}
    {offers?.length===0 && <p>No papers are available in this subject yet.</p>}
    {!!offers?.length&&<>
     <div className={s.eyebrow}>Year 5 · Independent timed practice</div>
     <h2>{offers.length} {offers.length===1?"paper":"papers"} available</h2>
     <p>Each Thriving Scholars paper has three tasks. You can earn up to 25 marks for each criterion.</p>
        {plan.map(([name,cr,n],i)=><div className={s.row} key={name}><b>{i+1}</b><span>{name}</span><span>{cr}</span><strong>{n} marks</strong></div>)}
        <p>Keep a calculator, ruler and paper nearby. Working tools include a graph, histogram, table, sketch pad and statistics. Show your method and use the sources in the paper.</p>
        <p>The clock keeps running if you leave. Return to this tab to resume. Written answers stay in this tab until it closes. The mark scheme opens on submission. A retake repeats the same questions. You award marks for each part.</p>
     {scores.length>0&&<div className={s.report}>
      <h2>Your latest self-scores</h2>
      <p>One result per paper whose latest sitting is marked. Each criterion is out of 25.</p>
      {scores.map(r=><div key={r.id} className={s.scheme}>
        <div className={s.band}><b>{r.title}</b><strong>{r.total} / 100</strong></div>
        <div className={s.band}>{Object.entries(r.by).map(([id,v])=><b key={id}>{id} · {v}</b>)}</div>
      </div>)}
      {practise&&<><p>Choose a criterion to practise in the question bank.</p>
        <div className={s.flex}>{Object.entries(criteria).map(([id,n])=><button className={s.line} key={id} onClick={()=>practise(id)}>{id} · {n}</button>)}</div></>}
     </div>}
    </>}
    {offers?.map(p=>{
      const context=phases[p.id.split("-")[3]];
      const done=p.latest?.submitted_at;
      return <article key={p.id} style={{borderTop:"1px solid var(--line)",paddingTop:22,marginTop:24}}>
        <div className={s.eyebrow}>MYP 5 · {label(course)} · {p.latest?"Previously opened":"New to this account"}</div>
        <h2>{p.title}</h2>
        <p><b>{p.minutes} minutes · 100 marks</b>{context&&" · "+context}</p>
        {p.latest && <p><strong>{done?(p.latest.scores?"Last self-score · "+sum(Object.values(p.latest.scores))+" / 100":"Submitted · marking pending"):"In progress · "+new Date(p.latest.started_at).toLocaleString()}</strong></p>}
        <div className={s.flex}>
          {done&&p.latest&&<button className={s.solid} disabled={busy} onClick={()=>start(p.id,p.latest!.id)}>Review last sitting</button>}
          <button className={done?s.line:s.solid} disabled={busy} onClick={()=>start(p.id)}>{done?"Retake this paper":p.latest?"Resume paper":"Start timed paper"}</button>
        </div>
      </article>;
    })}
    {error && <p role="alert">{error} <button className={s.line} disabled={busy} onClick={()=>refresh(x=>x+1)}>Retry</button></p>}
  </section>;
}

const clock=(sec:number)=>[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(v=>String(v).padStart(2,"0")).join(":");
type Draft=Record<string,string>;
function recover(k:string):Draft{
  try {return JSON.parse(sessionStorage.getItem(k)||"{}")??{};}catch{return {};}
}

function Desk({paper:p,exit}:{paper:Sitting;exit:()=>void}) {
  const storeKey="ts-myp:"+p.session.id;
  const [draft,setDraft]=useState<Draft>(()=>recover(storeKey));
  const [volatile,setVolatile]=useState(false);
  const [pos,setPos]=useState(0);
  const [deadline]=useState(()=>Date.now()+p.remaining);
  const [seconds,setSeconds]=useState(Math.ceil(p.remaining/1000));
  const [key,setKey]=useState<Scheme|null>(null);
  const [marks,setMarks]=useState<Record<string,number>>(()=>p.session.scores??Object.fromEntries(
    Object.entries(recover(storeKey+":marks")).map(([k,v])=>[k,Number(v)])));
  useEffect(()=>{try{sessionStorage.setItem(storeKey+":marks",JSON.stringify(marks));}catch{setVolatile(true);}},[marks,storeKey]);
  const [saved,setSaved]=useState(!!p.session.scores);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const sending=useRef(false);
  const criteria=criteriaFor(p.course);
  const pages=p.body.flatMap((task,i)=>task.groups.map(g=>({...g,task:task.name,n:i+1})));
  const parts=pages.flatMap(g=>g.parts);
  const rows=allocations(p.body);
  const isDone=(id:string)=>!!(draft[id]?.trim()||hasWork(draft[id+"-plot"]||""));
  const answered=parts.filter(q=>isDone(q.id)).length;
  const complete=rows.every(r=>Object.hasOwn(marks,r.key));
  const locked=!!key||!seconds||busy;
  const g=pages[pos];
  const modelFor=(page:typeof g)=>page.parts.some(part=>part.id==="4b")&&p.id.endsWith("-01-V3")&&["PHY","CHE","BIO","INT"].includes(p.course)?p.course:"";
  const labModel=modelFor(g);
  const labKey="lab-"+g.parts[0].id;
  const flagKey="flag-"+g.parts[0].id;
  const flagged=pages.filter(page=>draft["flag-"+page.parts[0].id]);
  const submitted=!!p.session.submitted_at;
  function change(id:string,v:string){
    if(locked||Date.now()>=deadline)return;
    const next={...draft,[id]:v};
    setDraft(next);
    try{sessionStorage.setItem(storeKey,JSON.stringify(next));}catch{setVolatile(true);}
  }
  function move(i:number){setPos(i);setConfirm(false);top();}
  async function finish(){
    if(sending.current || key)return;
    sending.current=true;setBusy(true);setError("");
    try{
      const r=await submitPaper(p.id,p.session.id);
      if(!r)throw Error();
      setKey(r);move(0);
    }catch{setError(fault);}
    finally{sending.current=false;setBusy(false);}
  }
  const submitRef=useRef(finish);
  useEffect(()=>{submitRef.current=finish;});
  useEffect(()=>{
    if(key)return;
    const tick=()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      setSeconds(left);
      if(!left){clearInterval(handle);void submitRef.current();}
    };
    const handle=setInterval(tick,500);
    tick();return ()=>clearInterval(handle);
  },[deadline,key]);
  async function save(){
    if(!complete||busy||saved)return;
    setBusy(true);setError("");
    try{
      if(!await scorePaper(p.id,p.session.id,marks))throw Error();
      setSaved(true);top();
    }catch{setError(fault);}
    finally{setBusy(false);}
  }
  const total=sum(Object.values(marks));
  return <section className={s.desk}>
    <div className={s.timer}>
      <button disabled={busy} className={s.line} onClick={exit}>{key?"Back to mocks":"Exit · clock runs"}</button>
      <strong>{key?"Review · "+Object.keys(marks).length+" / "+rows.length+" marked":answered+" / "+parts.length+" answered"}</strong>
      {key ? <b>{complete?total+" / 100":"Self-marking"}</b>:<b className={seconds<=300?s.low:""} role="timer">{clock(seconds)}</b>}
    </div>
    <div className={s.eyebrow}>{p.title.startsWith(label(p.course)+" · ")?p.title:label(p.course)+" · "+p.title}</div>
    {key && <div className={s.report}>
      <h2>{complete?(saved?"Self-score saved":"Ready to save")+" · "+total+" / 100":"Mark your work"}</h2>
      <p>Accept equivalent methods and defensible alternatives. Credit valid follow-through after an earlier slip. Count each point once. These are practice marks, without a grade conversion.</p>
      {submitted&&!Object.keys(draft).length&&<p>Written answers were kept only in the original tab. Use your paper working for review.</p>}
      {Object.entries(criteria).map(([c,name])=>{
        const a=rows.filter(r=>r.criterion===c);
        return <div className={s.band} key={c}><span>{c} · {name}</span><strong>{a.every(r=>Object.hasOwn(marks,r.key))?sum(a.map(r=>marks[r.key]))+" / 25":"Pending"}</strong></div>;
      })}
      {complete&&!saved && <button className={s.solid} disabled={busy} onClick={save}>Save self-score</button>}
    </div>}
    {volatile && <p role="alert">Browser storage is unavailable. Keep this page open and back up your answers on paper.</p>}
    {error && <p role="alert">{error} {!key&&<button className={s.line} onClick={finish}>Retry submission</button>}</p>}
    {!key&&!seconds&&<p role="status">Time is up. Responses are locked.</p>}
    <nav aria-label="Question groups" className={s.nav}>
      {pages.map((page,i)=>{
        const ready=page.parts.every(q=>key?Object.keys(q.marks).every(c=>Object.hasOwn(marks,q.id+c)):isDone(q.id));
        return <button key={i} title={page.name} aria-label={page.name+(ready?" complete":"")+(draft["flag-"+page.parts[0].id]?" flagged":"")} aria-current={i===pos?"step":undefined} onClick={()=>move(i)}>{i+1}{draft["flag-"+page.parts[0].id]?" ⚑":""}{ready?" ✓":""}</button>;
      })}
    </nav>
    <div className={s.box} key={pos}>
      <div className={s.eyebrow}>Task {g.n} · {g.task}</div>
      <h2>{pos+1}. {g.name}</h2>
      {!locked&&<div className={s.flex}><button className={s.line} aria-pressed={!!draft[flagKey]} onClick={()=>change(flagKey,draft[flagKey]?"":"1")}>{draft[flagKey]?"⚑ Flagged · remove":"Flag for review"}</button>
       {flagged.length>0&&<button className={s.line} onClick={()=>{const order=pages.map((_,i)=>(pos+1+i)%pages.length);move(order.find(k=>!!draft["flag-"+pages[k].parts[0].id])??pos)}}>Next flagged · {flagged.length}</button>}</div>}
      {pos>0&&<details className={s.report}>
        <summary style={{cursor:"pointer",fontWeight:650}}>Earlier sources, readings and your work</summary>
        {pages.slice(0,pos).map((page,i)=>{
          const record=draft["lab-"+page.parts[0].id];
          return <details key={i} style={{marginTop:14}}>
            <summary style={{cursor:"pointer"}}>{i+1}. {page.name}</summary>
            <Stimulus text={page.source} interactive={!!(page.cards||modelFor(page))}/>
            {record&&<Lab model={modelFor(page)} cards={page.cards} value={record} edit={()=>{}} locked/>}
            {page.parts.filter(q=>isDone(q.id)).map(q=><div className={s.part} key={q.id}>
              <b>{q.id}</b>
              <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{draft[q.id]}</p>
              {hasWork(draft[q.id+"-plot"]||"")&&<Workspace value={draft[q.id+"-plot"]} edit={()=>{}} locked hint={q.ask}/>}
            </div>)}
          </details>
        })}
      </details>}
      <Stimulus text={g.source} interactive={!!(g.cards||labModel)}/>
      {(g.cards||labModel)&&<Lab model={labModel} cards={g.cards} value={draft[labKey]||""} edit={v=>change(labKey,v)} locked={locked}/>} 
      {g.parts.map(q=><article key={q.id} className={s.part}>
        <div className={s.band}><b>{q.id}</b><strong>{sum(Object.values(q.marks))} marks</strong></div>
        <Content text={q.ask}/>
        <Workspace value={draft[q.id+"-plot"]||""} edit={v=>change(q.id+"-plot",v)} locked={locked} hint={q.ask+(q.graph?" plot":"")}/>
        <textarea aria-label={"Response "+q.id} rows={sum(Object.values(q.marks))>=6?6:3} maxLength={6000} placeholder="Answer and working" readOnly={locked} value={draft[q.id]??""} onChange={e=>change(q.id,e.target.value)}/>
        {key&&Object.entries(q.marks).map(([c,m])=>{
          const code=q.id+c;
          return <div className={s.scheme} key={code}>
            <div className={s.band}><b>Criterion {c} · {m} marks</b>
              <select aria-label={"Mark "+q.id+" "+c} disabled={busy||saved} value={marks[code]??""}
                onChange={e=>{const next={...marks};if(e.target.value==="")delete next[code];else next[code]=Number(e.target.value);setMarks(next);}}>
                <option value="">Award marks</option>{Array.from({length:m+1},(_,v)=><option key={v} value={v}>{v} / {m}</option>)}
              </select>
            </div>
            <Content text={key[q.id][c]}/>
          </div>;
        })}
      </article>)}
      <div className={s.flex}>
        {pos>0&&<button className={s.line} onClick={()=>move(pos-1)}>Previous</button>}
        {pos<pages.length-1&&<button className={s.solid} onClick={()=>move(pos+1)}>Next group →</button>}
        {key && pos===pages.length-1 && !complete && <button className={s.solid} onClick={()=>move(pages.findIndex(x=>x.parts.some(q=>Object.keys(q.marks).some(c=>!Object.hasOwn(marks,q.id+c)))))}>Next unmarked group</button>}
        {key&&complete&&!saved&&<button disabled={busy} className={s.solid} onClick={save}>Save self-score</button>}
        {key&&saved&&<button className={s.line} onClick={exit}>Back to mocks</button>}
        {!key&&!confirm&&<button disabled={locked} className={s.line} onClick={()=>setConfirm(true)}>Submit paper</button>}
      </div>
      {confirm&&!key&&<aside className={s.report}>
        <p><b>{parts.length-answered} unanswered · {flagged.length} flagged groups.</b> Submission locks all responses and opens the mark scheme.</p>
        <div className={s.flex}><button disabled={busy} className={s.line} onClick={()=>setConfirm(false)}>Keep working</button>
        <button disabled={busy} className={s.solid} onClick={finish}>Confirm submission</button></div>
      </aside>}
      {error&&<p role="alert">{error}</p>}
    </div>
  </section>;
}
