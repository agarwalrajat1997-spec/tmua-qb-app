"use client";
import {useState} from "react";
import {ArrowRight,Shuffle} from "lucide-react";
import type {Summary} from "./model";
import {studySets} from "./plan";
import {skills,tags} from "./skills";
import s from "./study.module.css";

type Props={items:Summary[];scores:Record<string,number>;year:4|5;saved:Set<string>;
 criteria:Record<string,string>;start:(batch:Summary[])=>void;filter:(criterion:string)=>void;mocks:()=>void};
const sum=(nums:number[])=>nums.reduce((x,y)=>x+y,0);
export default function Study({items,scores,year,saved,criteria,start,filter,mocks}:Props){
 const [rotate,turn]=useState(0);
 const {mixed,follow,focus,unmarked,losses}=studySets(items,scores,year,saved,rotate);
 const known=(q:Summary)=>Object.hasOwn(scores,q.id);
 const seen=new Set(items.filter(known).map(q=>q.objective_id));
 const total=new Set(items.map(q=>q.objective_id)).size;
 const full=items.filter(q=>known(q)&&scores[q.id]===q.marks).length;
 function card(heading:string,text:string,queue:Summary[],mode:string){
   if(!queue.length)return null;
   return <article className={s.card}>
    <small>{mode} · {sum(queue.map(q=>q.marks))} marks</small>
    <h2>{heading}</h2><p>{text}</p>
    <ul>{queue.map(q=><li key={q.id}><b>{q.title}</b><span>{q.level} · {tags(q)} · {known(q)?"Last score "+scores[q.id]+"/"+q.marks:"Unmarked"}</span></li>)}</ul>
    <button className={s.start} onClick={()=>start(queue)}>Start {queue.length===1?"question":"set"} <ArrowRight size={15}/></button>
   </article>;
 }
 return <div className={s.study}>
   <section className={s.track} aria-label="Your progress">
    <div><b>{seen.size} of {total} topics attempted</b><progress aria-label="Topics with a score" value={seen.size} max={total||1}/></div>
    <strong>{full} full marks</strong><strong>{losses.length} to revisit</strong><strong>{unmarked} unmarked</strong>
   </section>
   <div className={s.line}><h2>Pick a session</h2>
    <button onClick={()=>turn(v=>v+1)}><Shuffle size={15}/> New selection</button></div>
   <div className={s.grid}>
     {card("Go back to a tricky topic","Try another question on a topic where you lost marks. If you’ve tried them all, revisit the original.",follow,"Targeted revision")}
     {card("Mix your skills",year===4?"Start with Foundation where possible, then try other levels.":"Practise across A–D, starting with Exam Standard where possible.",mixed,"Mixed practice")}
     {card("Work through a longer task","Keep your working. Use the tools to show your evidence and check each part against the scheme.",focus,"Exam skills")}
   </div>
   <div className={s.line}><h2>Practice by criterion</h2></div>
   <p>These totals use your latest scores on single-criterion questions. Mixed questions are included in practice, and excluded from the totals below.</p>
   <div className={s.bands}>
   {Object.entries(criteria).map(([c,name])=>{
     const set=items.filter(q=>skills(q)===c&&known(q));
     const raw=sum(set.map(q=>scores[q.id])),max=sum(set.map(q=>q.marks));
     return <button onClick={()=>filter(c)} key={c} aria-label={"Practise criterion "+c}>
       <b>{c}</b><span>{name}<small>{set.length} marked</small></span>
       <strong>{max?raw+" / "+max:"Get started"}</strong><ArrowRight size={15}/>
     </button>
   })}
   </div>
   <div className={s.line}><h2>Timed papers</h2><button onClick={mocks}>Mocks and scores <ArrowRight size={15}/></button></div>
   <p>See your A–D breakdown after you mark a full paper. Practice scores are self-assessments and do not predict an IB grade.</p>
 </div>
}
