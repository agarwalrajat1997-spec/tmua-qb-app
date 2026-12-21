"use client";

import { memo, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CircleCheck, RotateCw } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { getQuestion, markWritten, submitAnswer } from "./actions";
import type { Summary } from "./model";
import s from "./practice.module.css";
import Figure from "./Figure";
import Workspace, {hasWork} from "./Workspace";
import Lab,{experiment,recordsFor} from "./Lab";
import {tags} from "./skills";

function rubric(t:string,total:number){
 const rows=t.split(/^###\s+/m).slice(1).map(s=>{
  const [head,...body]=s.split("\n");
  const m=Array.from(body.join(" ").matchAll(/\[(\d+)\]/g),x=>Number(x[1]));
  return {head:head.trim(),max:m.reduce((a,b)=>a+b,0)};
 });
 return rows.length>=2&&rows.every(r=>r.max>0)&&rows.reduce((n,r)=>n+r.max,0)===total?rows:[];
}

type PracticeProps = {
  queue: Summary[];
  onExit: () => void;
  onResult: (id: string, score: number) => void;
};

export const Content = memo(function Content({ text }: { text: string }) {
  const blocks = text.split(/^::myp-figure (.+)$/m);
  return <div className={s.content}>
    {blocks.map((block,i) => i%2 ? <Figure key={i} source={block}/> :
      <Markdown key={i} skipHtml unwrapDisallowed disallowedElements={["img", "a", "input"]}
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { trust: false, maxSize: 25, maxExpand: 500 }]]}>
        {block}
      </Markdown>)}
  </div>;
});

// Keep the accessible data alternative available without revealing trials before a run.
export function Stimulus({text,interactive}:{text:string;interactive:boolean}){
 const match=interactive && /\bIf (?:the )?(?:observation )?(?:cards|controls?|picker|simulator|simulation) (?:cannot be|is unavailable|are unavailable|do not work|is not available|are not available)/i.exec(text);
 if(!match)return <Content text={text}/>;
 const start=match.index,rest=text.slice(start);
 const end=rest.search(/\s*\[\d+\](?=\s*(?:\n|$))|\n### /);
 const first=text.slice(0,start).trimEnd();
 const marks=end>=0?rest.slice(end).match(/^\s*\[\d+\]/)?.[0]||"":"";
 const next=end>=0?rest.slice(end+marks.length).trimStart():"";
 return <>
   <Content text={first+(marks?" "+marks.trim():"")}/>
   <details className={s.backup}><summary>Alternative readings if you cannot use the controls</summary>
     <Content text={end<0?rest:rest.slice(0,end)}/>
   </details>
   {next&&<Content text={next}/>}
 </>;
}

export default function Practice({ queue, onExit, onResult }: PracticeProps) {
  // Marking may change the parent bank's filters. Keep this session in its original order.
  const [items] = useState(() => queue.slice());
  const [position, setPosition] = useState(0);
  const [total, setTotal] = useState(0);
  const item = items[position];

  if (!item) return <section className={s.finish} role="status">
    <CircleCheck size={34} aria-hidden="true" />
    <h2>{items.length ? "Practice complete" : "No questions selected"}</h2>
    {items.length > 0 && <p>{total} of {items.reduce((sum, q) => sum + q.marks, 0)} marks earned in this session.</p>}
    <button className={s.primary} onClick={onExit}>Back to question bank <ArrowRight size={16} /></button>
  </section>;

  return <Question key={position} item={item} number={position + 1} count={items.length}
    onExit={onExit} onNext={() => setPosition(n => n + 1)}
    onMarked={score => { setTotal(n => n + score); onResult(item.id, score); }} />;
}

function Question({ item, number, count, onExit, onNext, onMarked }: {
  item: Summary; number: number; count: number; onExit: () => void;
  onNext: () => void; onMarked: (score: number) => void;
}) {
  const uid = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLElement>(null);
  const mounted = useRef(false);
  const saving = useRef(false);
  const [retry, setRetry] = useState(0);
  const [question, setQuestion] = useState<Awaited<ReturnType<typeof getQuestion>>>();
  const [result, setResult] = useState<Awaited<ReturnType<typeof submitAnswer>>>(null);
  const [answer, setAnswer] = useState("");
  const [single,setSelectedMark]=useState("");
  const [partMarks,award]=useState<Record<number,string>>({});
  const [working,setWorking]=useState("");
  const [lab,setLab]=useState("");
  const records=recordsFor(item.id,question?.prompt||"");
  const parts=rubric(question?.prompt||"",item.marks);
  const selectedMark=parts.length?(parts.every((_,i)=>!!partMarks[i])?String(parts.reduce((n,_,i)=>n+Number(partMarks[i]),0)):""):single;
  const response=answer.trim()||(!question?.options&&hasWork(working)?"Working recorded in this tab":"");
  const [score, setScore] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    mounted.current = true;
    let active = true;
    heading.current?.focus();
    void getQuestion(item.id).then(data => { if (active) setQuestion(data); })
      .catch(() => { if (active) setQuestion(null); });
    return () => { active = false; mounted.current = false; };
  }, [item.id, retry]);

  useEffect(() => {
    if (result) feedback.current?.focus();
  }, [result, score]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question || !response || saving.current || score !== null || (result && !selectedMark)) return;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      if (result) {
        const mark = Number(selectedMark);
        if (!await markWritten(result.attempt, mark)) throw new Error();
        if (!mounted.current) return;
        setScore(mark);
        onMarked(mark);
      } else {
        const checked = await submitAnswer(item.id, response);
        if (!checked) throw new Error();
        if (!mounted.current) return;
        setResult(checked);
        if (checked.correct_index !== null) {
          const mark = checked.correct_index === Number(answer) ? item.marks : 0;
          setScore(mark);
          onMarked(mark);
        }
      }
    } catch {
      if (mounted.current) setError("We couldn’t confirm the save. Check your connection and try again.");
    } finally {
      saving.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return <section className={s.practice} aria-labelledby={uid}>
    <div className={s.top}>
      <button className={s.exit} disabled={pending} onClick={onExit}><ArrowLeft size={16} /> Exit practice</button>
      <span>Question {number} of {count}</span>
    </div>
    <progress aria-label="Questions completed" value={number - (score === null ? 1 : 0)} max={count} />
    <div className={s.panel}>
      <div className={s.meta}>
        <span>{item.level}</span><span>{tags(item)}</span>
        <strong>{item.marks} {item.marks === 1 ? "mark" : "marks"}</strong>
      </div>
      <h2 id={uid} tabIndex={-1} ref={heading}>{item.title}</h2>
      {question === undefined ? <p role="status">Loading question…</p> : !question ? <div role="alert">
        <p>This question is unavailable. Try again or return to the bank.</p>
        <button className={s.exit} onClick={() => { setQuestion(undefined); setRetry(n => n + 1); }}>
          <RotateCw size={15} /> Try again
        </button>
      </div> : <>
        <Stimulus text={records?.prompt??question.prompt} interactive={!!experiment(item.id)} />
        {records&&<>
          <Lab cards={records.cards} value={lab} edit={setLab} locked={pending||!!result}/>
          <details className={s.backup}><summary>Alternative readings if you cannot use the controls</summary>
            <Content text={records.table}/></details>
        </>}
        {experiment(item.id)&&<Lab model={experiment(item.id)} value={lab} edit={setLab} locked={pending||!!result}/>}
        {!question.options&&<Workspace value={working} edit={setWorking} locked={pending||!!result} hint={question.prompt}/>} 
        <form onSubmit={save}>
          {question.options ? <fieldset disabled={pending || !!result}>
            <legend>Choose one answer</legend>
            {question.options.map((option, i) => {
              const id = uid + "-" + i;
              return <div key={i} className={s.choice} data-selected={answer === String(i)} data-correct={result?.correct_index === i}>
                <input id={id} type="radio" name={uid} value={i} checked={answer === String(i)}
                  aria-labelledby={id + "-letter " + id + "-text"} onChange={e => setAnswer(e.target.value)} />
                <label id={id + "-letter"} htmlFor={id}>{String.fromCharCode(65 + i)}</label>
                <div id={id + "-text"}><Content text={option} /></div>
                {result?.correct_index === i && <Check size={18} aria-label="Correct answer" />}
              </div>;
            })}
          </fieldset> : <div className={s.written}>
            <label htmlFor={uid + "-answer"}>Your answer and working</label>
            <textarea id={uid + "-answer"} rows={6} maxLength={6000} value={answer}
              readOnly={pending || !!result} onChange={e => setAnswer(e.target.value)} />
            {!result && <small>{answer.length} / 6000 characters</small>}
          </div>}
          {result && <section tabIndex={-1} ref={feedback} className={s.feedback}>
            <div className={s.summary}>
              <h3>{result.correct_index === null ? "Mark scheme" :
                score === item.marks ? "Correct" : "Correct answer · " + String.fromCharCode(65 + result.correct_index)}</h3>
              {score !== null && <strong>{score} / {item.marks}</strong>}
            </div>
            <Content text={result.solution} />
            {parts.length>0&&<div className={s.marks}>
              <strong>Mark each part {selectedMark!==""?"· "+selectedMark+" / "+item.marks:""}</strong>
              <p>Credit equivalent reasoning and valid follow-through. Count each mark once.</p>
              {parts.map(({head,max},i)=><label key={i}>{head}
                <select aria-label={"Award marks for "+head} disabled={pending||score!==null} value={partMarks[i]??""} onChange={e=>award({...partMarks,[i]:e.target.value})}>
                  <option value="">Select marks</option>{Array.from({length:max+1},(_,n)=><option key={n} value={n}>{n} / {max}</option>)}
                </select>
              </label>)}
            </div>}
            {score === null && !parts.length && <div className={s.marks}>
              <label htmlFor={uid + "-score"}>How many marks did your work earn?</label>
              <select id={uid + "-score"} value={selectedMark} disabled={pending} onChange={e => setSelectedMark(e.target.value)}>
                <option value="">Select marks</option>
                {Array.from({ length: item.marks + 1 }, (_, n) => <option key={n} value={n}>{n} / {item.marks}</option>)}
              </select>
            </div>}
          </section>}
          {error && <p role="alert" className={s.error}>{error}</p>}
          <div className={s.bottom}>
            {score !== null ? <button type="button" className={s.primary} onClick={onNext}>
              {number === count ? "Finish practice" : "Next question"} <ArrowRight size={17} />
            </button> : <button className={s.primary} type="submit" disabled={pending || !response || (!!result && !selectedMark)}>
              {pending ? "Saving…" : result ? "Save marks" : question.options ? "Check answer" : "Submit and view mark scheme"}
              <ArrowRight size={17} />
            </button>}
          </div>
        </form>
      </>}
    </div>
  </section>;
}
