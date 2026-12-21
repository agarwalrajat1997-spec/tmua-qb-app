"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Calculator, Check, ChevronDown, CircleHelp, Clock3, Download, Flag, ListChecks, Mail, X } from "lucide-react";
import { Mark, Cover } from "./Art";
import { booklet, clock, duration, labels, sendReport, type Attempt, type Level, type Score } from "./report";
import "./practice.css";

type Question = {question: string; choices: string[]; svg?: string; alt?: string};
const storage = "ts.amc8.practice.v1";
const levels: Level[] = ["medium","hard"];
const abc = "ABCDE";
const formatCount = (items: unknown[]) => items.filter(Boolean).length;
const remaining = (a: Attempt) => Math.max(0, Math.ceil((a.started + duration - Date.now()) / 1000));
const top = () => window.scrollTo({top:0,behavior:"instant"});

function Prompt({item}:{item: Question}) {
  return <>
    <p className="prompt">{item.question}</p>
    {item.svg && <img className="figure" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(item.svg)} alt={item.alt || ""}/>}
  </>;
}
function Button({children, onClick}:{children: ReactNode;onClick:()=>void}) {
  return <button type="button" className="text-btn" onClick={onClick}>{children}</button>;
}
function EmailField({initial = ""}:{initial?: string}) {
  return <input type="email" required id="report-address" name="email" aria-label="Report email address" defaultValue={initial} maxLength={254}
    pattern=".+@.+[.].+" autoComplete="email" placeholder="you@example.com" />;
}
function Header({children}:{children: ReactNode}) {
  return <header className="topbar"><div className="wrap line">
    <span className="wordmark"><Mark/>Thriving Scholars</span>
    {children}
  </div></header>;
}
function Help() {
  return <ul className="how">
    <li>You have 40 minutes for 25 questions. Use scratch paper and work without a calculator.</li>
    <li>Choose one answer per question. Each correct answer earns one point. Wrong answers and blanks earn zero.</li>
    <li>Flag questions to revisit. The timer keeps running if you refresh this tab. Your answers submit when time runs out.</li>
    <li>After submitting, open any question for an explanation or download the full solution booklet.</li>
  </ul>;
}
export default function Practice({papers}:{papers: Record<Level, Question[]>}) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [seconds, setSeconds] = useState(2400);
  const [panel, setPanel] = useState<"help" | "submit" | Level | null>(null);
  const [issue, setIssue] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState<"idle"|"sending"|"error">("idle");
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef<Attempt | null>(null);
  const lock = useRef(false);

  function commit(next: Attempt | null) {
    latest.current = next;
    setAttempt(next);
    try {
      if (next) sessionStorage.setItem(storage, JSON.stringify(next));
      else sessionStorage.removeItem(storage);
    } catch { /* Browsers with storage disabled can still finish the test. */ }
  }

  async function deliver(a: Attempt, email: string) {
    if (!a.score || !email || a.sent) return;
    setMail("sending");
    try {
      await sendReport(a, a.score, email);
      commit({...a, email:"", sent:true});
      setMail("idle");
    } catch { setMail("error"); }
  }
  async function finish() {
    const current = latest.current;
    if (!current || current.score || lock.current) return;
    lock.current = true;
    setPanel(null);
    setBusy(true);
    setIssue(false);
    const closed = {...current, end:current.end ?? Math.min(Date.now(), current.started + duration)};
    commit(closed);
    top();
    try {
      const res = await fetch("/api/amc-8-mocks", {
        method:"POST", headers:{"Content-Type":"application/json"}, signal:AbortSignal.timeout(15000),
        body:JSON.stringify({level:closed.level, selections:closed.selections}),
      });
      if (!res.ok) throw new Error("Scoring failed");
      const score: Score = await res.json();
      if (score.solutions?.length !== 25) throw new Error("Missing key");
      const done = {...closed, score};
      commit(done);
      if (done.email) void deliver(done, done.email);
    } catch { setIssue(true); }
    finally { setBusy(false); lock.current = false; }
  }

  useEffect(() => {
    try {
      const saved: Attempt | null = JSON.parse(sessionStorage.getItem(storage) || "null");
      if (saved && levels.includes(saved.level) && saved.selections?.length === 25 &&
        saved.flags?.length === 25 && saved.index >= 0 && saved.index < 25 && Number.isFinite(saved.started)) {
        commit(saved);
        setSeconds(remaining(saved));
        if (saved.end && !saved.score) void finish();
      }
    } catch { /* Discard an unreadable session. */ }
    function tick() {
      const a = latest.current;
      if (!a || a.end) return;
      const left = remaining(a);
      setSeconds(left);
      if (!left) void finish();
    }
    tick();
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  useEffect(() => {
    if (panel && !dialog.current?.open) dialog.current?.showModal();
    if (!panel) dialog.current?.close();
  },[panel]);

  function setup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (panel === "submit") return void finish();
    if (panel === "help" || !panel) return setPanel(null);
    const email = String(new FormData(event.currentTarget).get("email") || "").trim();
    commit({level: panel, started:Date.now(), index:0, selections:Array(25).fill(null),
      flags:Array(25).fill(false), email});
    setPanel(null);
    setSeconds(2400);
    setMail("idle");
    setIssue(false);
    top();
  }
  function change(values: Partial<Attempt>) {
    const a = latest.current;
    if (!a || a.end) return;
    if (remaining(a) <= 0) return void finish();
    commit({...a,...values});
    if (values.index !== undefined) top();
  }
  function select(choice: string | null) {
    if (!attempt) return;
    change({selections:attempt.selections.map((v,i) => i === attempt.index ? choice : v)});
  }
  const a = attempt;
  const score = a?.score;
  const count = a ? formatCount(a.selections) : 0;
  const flagged = a ? formatCount(a.flags) : 0;
  const index = a?.index ?? 0;
  const now = a && papers[a.level][index];
  const selected = a?.selections[index];

  return <div className="amc8">
    <Header>
      {!a ? <Button onClick={()=>setPanel("help")}><CircleHelp size={18}/>Test guide</Button> :
        !a.end ? <span className={"clock" + (seconds <= 300 ? " urgent" : "")} role="timer"><Clock3 size={20}/>{clock(seconds)}</span> :
        <button disabled={mail==="sending"} className="text-btn" data-home onClick={()=>{commit(null);top()}}><ArrowLeft size={17}/>Both tests</button>}
    </Header>
    {!a && <main className="wrap landing">
      <div className="intro">
        <h1>AMC 8 practice tests</h1>
        <p>Two original papers inspired by past AMC 8 contests.</p>
        <ul className="facts">
          <li><ListChecks/>25 questions</li><li><Clock3/>40 minutes</li><li><Calculator/>No calculator</li>
        </ul>
      </div>
      <div className="covers">
        {levels.map((level,i)=><article key={level} className={"paper "+level}>
          <Cover hard={i===1}/>
          <div className="paper-info">
            <span className="eyebrow">Test 0{i+1}</span>
            <h2>{labels[level]}</h2>
            <p>{i===0 ? "Slightly easier than a typical AMC 8." : "Close to contest level, with a slightly tougher finish."}</p>
          </div>
          <button className={"primary " + (i===1?"navy":"")} data-start={level} onClick={()=>setPanel(level)}>
            Start {level} test <ArrowRight size={19}/>
          </button>
        </article>)}
      </div>
      <section className="perks">
        <div><Mail/><div><h3>Score report</h3><p>See your score right away and get a copy by email.</p></div></div>
        <div><BookOpen/><div><h3>Worked solutions</h3><p>Review each answer or download the PDF after you submit.</p></div></div>
      </section>
      <footer>Independent practice materials by Thriving Scholars. Unofficial AMC 8 papers.</footer>
    </main>}

    {a && !a.end && now && <main className="wrap exam">
      <section className="box question">
        <div className="line">
          <span className="eyebrow">AMC 8 &nbsp; / &nbsp; {labels[a.level]}</span>
          <button className={"flag text-btn"+(a.flags[index]?" active":"")} data-flag aria-pressed={a.flags[index]}
            onClick={()=>change({flags:a.flags.map((v,i)=>i===index?!v:v)})}>
            <Flag size={16} fill={a.flags[index]?"currentColor":"none"}/>{a.flags[index]?"Flagged":"Flag for review"}
          </button>
        </div>
        <h1 aria-live="polite">Question {index+1} <span>of 25</span></h1>
        <Prompt item={now}/>
        <div className={"choices"+(now.choices.some(s=>s.length>5)?" wide":"")} role="group" aria-label="Answer choices">
          {now.choices.map((value,i)=><button key={i} data-choice={abc[i]} aria-pressed={selected===abc[i]} onClick={()=>select(abc[i])}>
            <b>{abc[i]}</b><span>{value}</span></button>)}
        </div>
        <div className="clear-line"><Button onClick={()=>select(null)}>{selected ? "Clear answer" : ""}</Button></div>
        <div className="line moves">
          <button className="text-btn" disabled={!index} onClick={()=>change({index:index-1})}><ArrowLeft size={18}/>Previous</button>
          <button className="primary" onClick={()=>index===24?setPanel("submit"):change({index:index+1})}>
            {index===24?"Finish test":"Next question"}<ArrowRight size={18}/>
          </button>
        </div>
      </section>
      <aside className="box map">
        <div className="line"><h2>Questions</h2><span>{count} / 25 answered</span></div>
        <progress value={count} max="25" aria-label="Questions answered"/>
        <div className="jump">
          {a.selections.map((v,i)=><button key={i} data-jump={i+1}
            aria-label={"Question "+(i+1)+(v?", answered "+v:", blank")+(a.flags[i]?", flagged":"")}
            className={v?"filled":""} aria-current={i===index?"step":undefined} onClick={()=>change({index:i})}>
            {i+1}{a.flags[i] && <span/>}</button>)}
        </div>
        <div className="legend"><span>{25-count} blank</span><span><Flag size={14}/>{flagged} flagged</span></div>
        <button className="secondary" data-finish onClick={()=>setPanel("submit")}>Finish test</button>
      </aside>
    </main>}

    {a?.end && !score && <main className="wrap box waiting" role="status">
      <h1>{busy?"Scoring your test…":"Your answers are saved in this tab"}</h1>
      {issue && <><p>We couldn’t reach the scoring service. Check your connection and try again.</p>
        <button className="primary" onClick={finish}>Retry scoring</button></>}
    </main>}

    {a && score && <main className="wrap results">
      <section className="box summary">
        <span className="eyebrow">AMC 8 &nbsp; / &nbsp; {labels[a.level]} &nbsp; / &nbsp; Score report</span>
        <div className="line scoreline">
          <h1 data-score>{score.correct} <span>/ 25</span></h1>
          <a className="primary" href={booklet(a.level)} target="_blank" rel="noopener noreferrer"><Download size={18}/>Worked solutions (PDF)</a>
        </div>
        <p className="stats"><b>{score.correct} correct</b> &nbsp; · &nbsp; {score.incorrect} incorrect &nbsp; · &nbsp; {score.blank} blank</p>
        <p>{(a.end ?? 0)-a.started >= duration ? "Time expired. Your answers were submitted automatically." :
          "Time taken " + clock(Math.max(0,Math.round(((a.end ?? 0)-a.started)/1000)))}</p>
        <div className="mail-result" role="status">
          {a.sent ? <span><Check size={18}/>Score report sent by email.</span> :
            mail==="sending" ? <span><Mail size={18}/>Sending your report…</span> :
            <form onSubmit={event=>{event.preventDefault(); const e=String(new FormData(event.currentTarget).get("email")||"").trim(); if(e) void deliver(a,e)}}>
              {mail==="error" && <p>We couldn’t send the report. Check the address and try again.</p>}
              <label htmlFor="report-address">Email a copy of your report</label>
              <div className="mail-row"><EmailField initial={a.email}/><button className="secondary" type="submit"><Mail size={17}/>Send report</button></div>
            </form>}
        </div>
      </section>
      <div className="line review-head"><h2>Answer review</h2><span>Open a question to see the steps.</span></div>
      {score.solutions.map((s,i)=>{
        const q = papers[a.level][i];
        const got = a.selections[i];
        const right = s.answer===got;
        return <details key={i}>
          <summary><b>{i+1}.</b><span>{s.title} {a.flags[i] && <Flag size={14}/>}</span>
            <strong className={right?"good":got?"wrong":"skipped"}>{right?"Correct":got?"Incorrect":"Blank"}</strong><ChevronDown size={17}/></summary>
          <div className="review"><Prompt item={q}/>
            <p className="comparison">Your answer <b>{got ? got + " · "+q.choices[abc.indexOf(got)] : "Blank"}</b> &nbsp; &nbsp;
              Correct answer <b>{s.answer} · {q.choices[abc.indexOf(s.answer)]}</b></p>
            <h3>Solution</h3><p className="prompt">{s.solution}</p></div>
        </details>
      })}
      <button className="secondary back" disabled={mail==="sending"} onClick={()=>{commit(null);top()}}><ArrowLeft size={18}/>Back to both tests</button>
    </main>}

    <dialog ref={dialog} onCancel={()=>setPanel(null)} aria-labelledby="modal-title">
      {panel && <form key={panel} onSubmit={setup}>
        <button aria-label="Close" type="button" className="close" onClick={()=>setPanel(null)}><X size={21}/></button>
        {panel==="help" ? <><h2 id="modal-title">Test guide</h2><Help/></> :
          panel==="submit" ? <>
            <h2 id="modal-title">Submit your test?</h2>
            <p>You’ve answered {count} of 25 questions. You have {25-count} blank and {flagged} flagged.</p>
            <p>You can review your work after submitting. Answers will be locked.</p>
          </> : <>
            <span className="eyebrow">AMC 8 practice</span><h2 id="modal-title">{labels[panel]} test</h2>
            <p>You’ll have 40 minutes to answer 25 questions without a calculator. There’s no penalty for guessing.</p>
            <label htmlFor="setup-email">Email for your score report <span>(optional)</span></label>
            <input id="setup-email" type="email" maxLength={254} name="email" pattern=".+@.+[.].+" placeholder="you@example.com" autoComplete="email"/>
            <small>Enter your email or a parent’s email with permission. We’ll send the score and solution booklet link when you finish.</small>
          </>}
        <div className="dialog-actions">
          {panel==="submit" && <Button onClick={()=>setPanel(null)}>Keep working</Button>}
          <button type="submit" className="primary">{panel==="help"?"Got it":panel==="submit"?"Submit test":"Start timer"}<ArrowRight size={17}/></button>
        </div>
      </form>}
    </dialog>
  </div>;
}
