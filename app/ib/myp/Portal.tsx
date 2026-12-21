"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ArrowRight, ChartNoAxesCombined, Bookmark, BookOpen, Check, ChevronDown, Clock3, Search, Settings2 } from "lucide-react";
import { courses, criteriaFor, getUnits, type Course } from "@/lib/myp/catalog";
import { levels, type Bank, type Profile, type Summary } from "./model";
import { saveObjective, saveProfile } from "./actions";
import { Orbit, symbols } from "./Orbit";
import Frame from "./Frame";
import ib from "../ib.module.css";
import s from "./myp.module.css";
import tools from "./tools.module.css";
import Study from "./Study";
import {fieldwork,skills,tags} from "./skills";

const Practice = dynamic(()=>import("./Practice"),{loading:()=> <p role="status">Loading practice…</p>});
const Mocks = dynamic(()=>import("./Mocks"),{loading:()=> <p role="status">Loading papers…</p>});
const views = [
  {id:"bank", title:"Question bank",Icon:BookOpen},
  {id:"plan",title:"Study plan",Icon:ChartNoAxesCombined},
  {id:"saved",title:"Saved topics",Icon:Bookmark},
  {id:"mocks",title:"Mock tests",Icon:Clock3},
] as const;
type View = typeof views[number]["id"];
const count = (n:number,label:string) => n+" "+label+(n===1?"":"s");

export default function Portal({bank}:{bank:Bank}) {
  const [profile,setProfile]=useState(bank.profile);
  const [choosing,setChoosing]=useState(!bank.profile);
  const [year,setYear]=useState<4|5>(bank.profile?.year ?? 5);
  const [course,setCourse]=useState<Course>(bank.profile?.course ?? "MS");
  const [view,setView]=useState<View>("bank");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [scores,setScores]=useState(bank.scores);
  const [saved,setSaved]=useState(()=>new Set(bank.saved ?? []));
  const [exam,setExam]=useState<import("./paper").Sitting|null>(null);
  const [queue,setQueue]=useState<Summary[]>([]);
  const [format,setFormat]=useState("");
  const [query,setQuery]=useState("");
  const [level,setLevel]=useState("");
  const [criterion,setCriterion]=useState("");
  const [unmarked,setUnmarked]=useState(false);

  function resetFilters() {
    setFormat("");setQuery("");setLevel("");setCriterion("");setUnmarked(false);
  }
  function navigate(next:View) {
    resetFilters();
    setView(next);
    window.scrollTo(0,0);
    setError("");
  }
  async function changeProfile(next:Profile) {
    if (busy) return;
    setBusy(true);setError("");
    try {
      if (!await saveProfile(next.year,next.course)) throw new Error();
      setProfile(next);setChoosing(false);
      setYear(next.year);setCourse(next.course);
      navigate("bank");
    } catch {setError("We couldn’t save your course. Refresh the page and try again.");}
    finally {setBusy(false);}
  }
  async function toggle(id:string) {
    if (busy) return;
    const add=!saved.has(id);
    setBusy(true);setError("");
    try {
      if (!await saveObjective(id,add)) throw new Error();
      const next=new Set(saved);
      if (add) next.add(id); else next.delete(id);
      setSaved(next);
    } catch {setError("We couldn’t update your saved topics. Refresh the page and try again.");}
    finally {setBusy(false);}
  }
  if (choosing || !profile) return <Frame email={bank.email}>
    <main id="myp" className={s.choose}>
      <span className={s.kicker}>YOUR LEARNING SPACE</span>
      <h1>Choose your year and subject<span>.</span></h1>
      <p>You can switch at any time. Both years share the same question bank.</p>
      <div className={s.year}>{([4,5] as const).map(y=>
        <button key={y} disabled={busy} onClick={()=>setYear(y)} aria-pressed={year===y}>
          <b>MYP {y}</b><small>{y===4 ? "Build strong foundations" : "Prepare for eAssessment"}</small>
        </button>)}</div>
      <div className={s.chooseGrid}>{courses.map(c=>
        <button key={c.id} disabled={busy} aria-pressed={course===c.id} onClick={()=>setCourse(c.id)}>
          <i>{symbols[c.id]}</i><strong>{c.name}</strong>
          <small>{count(getUnits(bank.objectives,c.id).length,"unit")}</small>
          {course===c.id && <Check className={s.tick} size={18}/>}
        </button>)}</div>
      {error && <p role="alert" className={s.alert}>{error}</p>}
      <div className={s.row}>
        <button className={s.primary} disabled={busy} onClick={()=>changeProfile({year,course})}>
          {busy ? "Saving…" : "Open question bank"} <ArrowRight size={17}/></button>
        {profile && <button className={s.text} disabled={busy} onClick={()=>{setYear(profile.year);setCourse(profile.course);setChoosing(false);setError("");}}>Cancel</button>}
      </div>
    </main>
  </Frame>;

  if(exam) return <Frame email={bank.email}><main id="myp" className={s.practice}>
    <Mocks course={profile.course} exam={exam} launch={setExam} />
  </main></Frame>;

  if (queue.length) return <Frame email={bank.email}><main id="myp" className={s.practice}>
    <Practice queue={queue} onExit={()=>{setQueue([]);window.scrollTo(0,0);}}
      onResult={(id,score)=>setScores(prev=>({...prev,[id]:score}))}/>
  </main></Frame>;

  const units=getUnits(bank.objectives,profile.course);
  const all=units.flatMap(u=>u.objectives);
  const ids=new Set(all.map(o=>o.id));
  const questions=bank.questions.filter(q=>ids.has(q.objective_id));
  const criteria=criteriaFor(profile.course);
  const completed=questions.filter(q=>Object.hasOwn(scores,q.id)).length;
  const filters=!!(format || level || criterion || unmarked);
  const needle=query.trim().toLowerCase();
  const buckets=new Map<string,Summary[]>();
  for (const q of questions) {
    if ((level && q.level!==level) || (criterion && !skills(q).includes(criterion)) ||
      (format==="sets"&&!fieldwork(q)) || (format==="long"&&q.marks<10) || (format==="retry"&&(!Object.hasOwn(scores,q.id)||scores[q.id]>=q.marks)) || (unmarked && Object.hasOwn(scores,q.id))) continue;
    const list=buckets.get(q.objective_id) ?? [];
    list.push(q);buckets.set(q.objective_id,list);
  }
  const matched=units.map(u=>({...u,objectives:u.objectives.flatMap(o=>{
    if (view==="saved" && !saved.has(o.id)) return [];
    const direct=[u.name,o.topic,o.objective,o.id].join(" ").toLowerCase().includes(needle);
    const items=(buckets.get(o.id)??[]).filter(q=>direct || q.id.toLowerCase().includes(needle) || q.title.toLowerCase().includes(needle)).sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level));
    return items.length || (direct && !filters) ? [{...o,items}] : [];
  })})).filter(u=>u.objectives.length);
  const savedCount=all.filter(o=>saved.has(o.id)).length;
  const focus=profile.year===4 ? "Foundation" : "Exam Standard";
  const available=matched.flatMap(u=>u.objectives.flatMap(o=>o.items));
  const accent=views.find(v=>v.id===view)!;
  function start(items:Summary[]) {
    setQueue(items);window.scrollTo(0,0);
  }

  return <Frame email={bank.email}>
    <div className={ib.shell}>
      <aside className={ib.sidebar}>
        <div className={ib.sidebarHeading}>YOUR LEARNING SPACE</div>
        <nav aria-label="MYP sections" className={s.nav}>
          {views.map(({id,title,Icon})=><button key={id} aria-current={id===view?"page":undefined}
            onClick={()=>navigate(id)}><Icon size={17}/>{title}</button>)}
        </nav>
        <div className={ib.sidebarNote}><span className={ib.noteRule}/><strong>MYP {profile.year}</strong>
          <p>{profile.year===4 ? "Save a topic from your lessons. Start with Foundation questions when they’re available." : "Use Exam Standard questions to practise all four criteria. Save topics to revisit before your exam."}</p>
        </div>
        <div className={ib.sidebarFooter}><span className={ib.statusDot}/> Middle Years Programme</div>
      </aside>
      <main id="myp" className={ib.main}>
        <div className={s.toolbar}>
          <label>Subject
            <select disabled={busy} value={profile.course} onChange={e=>changeProfile({year:profile.year,course:e.target.value as Course})}>
              {courses.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
            </select>
          </label>
          <button className={s.text} disabled={busy} onClick={()=>setChoosing(true)}><Settings2 size={15}/> MYP {profile.year} · Change</button>
        </div>
        {error && <p role="alert" className={s.alert}>{error}</p>}
        <section className={s.hero}>
          <div><div className={s.kicker}>{profile.year===5?"MYP 5 · eAssessment":"YEAR 4 · FOUNDATIONS"}</div>
            <h1>{accent.title}<span>.</span></h1>
            <p>{view==="mocks" ? "Year 5 practice papers with a timer and worked mark schemes." : view==="plan" ? "Choose fresh practice using your year, saved topics and previous scores." : view==="saved" ? "Your revision list for this subject." :
              questions.length ? "Open a unit or filter by difficulty and assessment criterion." : "Explore the syllabus and save topics while questions are being added."}</p>
          </div>
          <Orbit symbol={symbols[profile.course]}/>
        </section>
        {view==="mocks" ? <Mocks key={profile.course} course={profile.course} exam={null} launch={setExam} practise={c=>{navigate("bank");setCriterion(c)}}/>
          : view==="plan" ? <Study key={profile.course} items={questions} scores={scores} year={profile.year} saved={saved} criteria={criteria}
              start={start} filter={c=>{navigate("bank");setCriterion(c)}} mocks={()=>navigate("mocks")}/> : <>
          <div className={s.stats}>
            <span><b>{all.length}</b> topics</span>
            <span><b>{questions.length}</b> published</span>
            <span><b>{completed}</b> marked</span>
            <span><b>{savedCount}</b> saved</span>
          </div>
          <div className={tools.discovery} aria-label="Practice focus">
            <strong>Practice focus</strong>
            {[["","All questions"],["sets","Exam skills"],["long","10+ marks"],["retry","Revisit lost marks"]].map(([id,text])=>
              <button key={id} aria-pressed={format===id} onClick={()=>{setFormat(id);if(id==="retry")setUnmarked(false)}}>{text}</button>)}
          </div>
          <div className={s.filters}>
            <label className={s.search}><Search size={17}/><input type="search" aria-label="Search topics and questions" placeholder="Search topics and questions" value={query} onChange={e=>setQuery(e.target.value)}/></label>
            {questions.length>0 && <>
              <select aria-label="Difficulty" value={level} onChange={e=>setLevel(e.target.value)}>
                <option value="">All levels</option>{levels.map(l=><option key={l} value={l}>{l}{l===focus?" · Suggested":""}</option>)}
              </select>
              <select aria-label="Assessment criterion" value={criterion} onChange={e=>setCriterion(e.target.value)}>
                <option value="">All criteria</option>{Object.entries(criteria).map(([id,name])=><option key={id} value={id}>{id} · {name}</option>)}
              </select>
              <label className={s.check}><input type="checkbox" checked={unmarked} onChange={e=>{setUnmarked(e.target.checked);if(format==="retry")setFormat("")}}/>Unmarked</label>
            </>}
          </div>
          <div className={s.toolrow}>
            <b aria-live="polite">{count(matched.length,"unit")}{questions.length>0 ? " · "+count(available.length,"question") : ""}</b>
            {(needle || filters) && <button className={s.text} onClick={resetFilters}>Clear filters</button>}
            {available.length>0 && <button className={s.primary} onClick={()=>start(available.slice(0,format==="long"?3:10))}>Practise {Math.min(available.length,format==="long"?3:10)} <ArrowRight size={15}/></button>}
          </div>
          {!matched.length && <section className={s.none}>{view==="saved" && !savedCount ?
            <><h2>No saved topics in this subject yet.</h2><p>Open a unit in the question bank and select the bookmark beside a topic.</p><button className={s.text} onClick={()=>navigate("bank")}>Browse topics →</button></> :
            <><h2>No matches.</h2><p>Try a different search or clear your filters.</p></>}</section>}
          <div className={s.units} key={[view,profile.course,needle,level,criterion,unmarked,format].join("/")}>
            {matched.map(u=>{
              const unitQs=u.objectives.flatMap(o=>o.items);
              return <details key={u.family} open={!!needle||filters||view==="saved"}>
                <summary>
                  <span className={s.number}>{String(units.findIndex(x=>x.family===u.family)+1).padStart(2,"0")}</span>
                  <span className={s.unitTitle}><strong>{u.name}</strong>
                    <small>{count(u.objectives.length,"topic")}{unitQs.length ? " · "+count(unitQs.length,"question") : ""}</small>
                  </span>
                  <ChevronDown size={17}/>
                </summary>
                {unitQs.length>1 && <div className={s.unitAction}><button className={s.text} onClick={()=>start(unitQs.slice(0,20))}>Practise this unit · {Math.min(20,unitQs.length)} →</button></div>}
                {u.objectives.map(o=><article className={s.topic} key={o.id}>
                  <button className={s.save} aria-label={(saved.has(o.id)?"Remove bookmark for ":"Save ")+o.topic} aria-pressed={saved.has(o.id)} disabled={busy} onClick={()=>toggle(o.id)}><Bookmark size={18} fill={saved.has(o.id)?"currentColor":"none"}/></button>
                  <div><h3>{o.topic}</h3><p>{o.objective}</p>
                    {o.items.map(q=><button key={q.id} className={s.item} onClick={()=>start([q])}>
                      <span>{q.title}<small>{q.level} · {tags(q)} · {count(q.marks,"mark")}</small></span>
                      {Object.hasOwn(scores,q.id) && <b>{scores[q.id]}/{q.marks}</b>}<ArrowRight size={15}/>
                    </button>)}
                  </div>
                </article>)}
              </details>;
            })}
          </div>
        </>}
      </main>
    </div>
  </Frame>;
}
