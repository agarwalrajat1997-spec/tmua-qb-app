'use client';

import { answersChecked, mockSet } from '@/lib/mock-practice';
import { clearPracticeLink, linkedSet, pendingIndex, startSet, type PracticeSet } from '@/lib/practice-session';
import { CheckActions, PracticeStart, usePracticeSession } from '../components/PracticeActions';
import MockSetComplete from '../components/MockSetComplete';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, ChevronLeft, Clock3, Lightbulb, Sparkles, X } from 'lucide-react';
import { MathHtml, MathText } from '@/src/tmua-studio/components/MathHtml';
import { skillName, type Guide } from '@/src/tmua-studio/lib/audited-content';
import { studentMethods } from '@/src/tmua-studio/lib/student-content';
import type { Question, StoredSolution } from '@/src/tmua-studio/types';
import { loadProgress, saveQuestionProgress, sortQuestions, type BankQuestion, type QuestionProgress } from '@/lib/tmua-bank-client';
import { supabaseBrowser } from '@/utils/supabase/browser';
import PastPaperPracticeLink from '../components/PastPaperPracticeLink';
import { focusedQuestion, formatQuestionTime, QuestionFocusTimer, questionTimerKey, timerVisibilityKey } from '@/lib/tmua-focus-timer';
import { useQuestionTimer } from './useQuestionTimer';
import './bank.css';

type Detail = { question: Question; guide: Guide; viewerId: string };
const PAGE_SIZE = 15;
const cleanTopic = (s: string | null | undefined) => String(s || 'General practice').replace(/^\s*\d+[._\-):\s]+/, '').replaceAll('_',' ').replaceAll('&amp;','&').replaceAll('â€”','—').replaceAll('â€“','–');
async function studio<T>(action: string, q?: BankQuestion, viewerId?: string): Promise<T> {
  const params = new URLSearchParams({ action });
  if (viewerId) params.set('expectedUserId',viewerId);
  if (q) { params.set('qid', q.qid); params.set('contentVersion', q.content_version); }
  const res = await fetch(`/api/tmua/studio?${params}`, { cache: 'no-store' });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || 'This question could not be loaded. Please retry.');
  return result as T;
}

function Level({ value }: { value: number }) {
  return <span className={`difficulty ${value <= 2 ? 'easy' : value === 3 ? 'medium' : 'hard'}`}><span className="difficulty-bars" aria-hidden="true">{[1,2,3,4,5].map(n => <i key={n} className={n <= value ? 'on' : ''} style={{height: 3+n*2}} />)}</span>Level {value}</span>;
}
function stateLabel(p?: QuestionProgress) {
  if (p?.status === 'correct') return 'Correct';
  if (p?.status === 'wrong' || p?.status === 'incorrect') return 'Needs review';
  if (hasAttempt(p)) return 'Attempted';
  return 'Not attempted';
}
function hasAttempt(p?: QuestionProgress) {
  return !!p?.selected_answer || ['correct','wrong','incorrect','answered','attempted'].includes(p?.status || '');
}

function BankLoading() {
  return <section className="bank-loading" role="status" aria-live="polite">
    <video className="bank-loading-mascot" autoPlay loop muted playsInline aria-hidden="true" poster="/tmua-studio/brand/thinking.png"><source src="/tmua-studio/brand/thinking.webm" type="video/webm"/><source src="/tmua-studio/brand/thinking.mp4" type="video/mp4"/></video>
    <span className="bank-loading-spinner" aria-hidden="true"/>
    <h1>Getting your question bank ready</h1>
    <p>Loading your questions and saved progress…</p>
  </section>;
}

function QuestionCard({ next, q, index, viewerId, state, onSave, onSolution, onStudio, getDetail, clock, timerVisible, onToggleTimer }: {
  q: BankQuestion; index: number; viewerId: string; state?: QuestionProgress;
  next: { label: string; run: () => void };
  onSave: (q: BankQuestion, patch: Partial<QuestionProgress>) => void;
  onSolution: (q: BankQuestion) => void; onStudio: (q: BankQuestion) => void;
  getDetail: (q: BankQuestion) => Promise<Detail>;
  clock: QuestionFocusTimer; timerVisible: boolean; onToggleTimer: () => void;
}) {
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState('');
  const [selection, setSelection] = useState('');
  const [checked, setChecked] = useState<{ correct: boolean; answer: string }>();
  const [busy, setBusy] = useState(false);
  const [hints, setHints] = useState(0);
  const container = useRef<HTMLElement>(null);
  const timer = useQuestionTimer(container, clock, !!detail && !checked && !busy);
  const load = useCallback(() => { setError(''); void getDetail(q).then(setDetail).catch(e => setError(e.message)); }, [getDetail,q]);
  useEffect(() => {
    const node = container.current; if (!node) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(x => x.isIntersecting)) { load(); observer.disconnect(); }
    }, { rootMargin: '500px' });
    observer.observe(node); return () => observer.disconnect();
  }, [load]);
  async function check() {
    if (!selection || busy) return;
    clock.pause(performance.now());
    const answerSeconds = Math.floor(clock.read(performance.now()).elapsedMs / 1000);
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/tmua/studio?action=answers', {method:'POST', headers:{'Content-Type':'application/json','X-TS-Studio':'1'}, body:JSON.stringify({expectedUserId:viewerId,exam:'tmua', qid:q.qid, answer:selection, contentVersion:q.content_version})});
      const result = await res.json();
      if (!res.ok) throw Error(result.error || 'Answer check unavailable. Your selection is kept.');
      setChecked(result);
      onSave(q, { selected_answer:selection, status:result.correct ? 'correct' : 'wrong', submission_id:`tmua-stable-v1|${q.display_order}|${crypto.randomUUID()}`, answer_elapsed_seconds:answerSeconds, answer_submitted_at:new Date().toISOString() });
    } catch(e) { setError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  const fromPreviousVersion = q.revised && hasAttempt(state) &&
    !state?.submission_id?.startsWith(`tmua-stable-v1|${q.display_order}|version=${q.content_version}|`);
  const attemptLabel = fromPreviousVersion ? `Earlier version · ${stateLabel(state)}` : stateLabel(state);
  const longOptions = detail?.question.options.some(o => o.html.replace(/<[^>]*>/g,'').length > 70);
  return <article ref={container} className="question-card" id={`question-${q.qid}`} data-question={q.qid} aria-labelledby={`title-${q.qid}`} tabIndex={-1}>
    <div className="question-layout"><div className="question-content">
      <div className="question-top"><div><h2 className="question-number" id={`title-${q.qid}`}>Question {index}</h2><div className="question-ref">{cleanTopic(q.subtopic)}</div></div><Level value={q.difficulty}/></div>
      {detail ? <><MathHtml html={detail.question.prompt_html} className="question-stem"/>
        <div className={`options-grid ${longOptions ? 'long-options' : ''}`} role="group" aria-label={`Answer options for question ${index}`}>
          {detail.question.options.map(o => <button key={o.label} className={`answer-option ${selection===o.label?'selected':''} ${checked && o.label===checked.answer?'correct':''} ${checked && selection===o.label && !checked.correct?'incorrect':''}`} aria-pressed={selection===o.label} disabled={!!checked || busy} onClick={() => setSelection(o.label)}><span className="answer-letter">{o.label}</span><MathHtml html={o.html} className="option-value" inline/></button>)}
        </div>
        {hints>0 && <div className="hint-box"><div className="hint-label"><Lightbulb className="icon small"/>Hint · {hints} / {detail.guide.enrichment.hints.length}</div>{detail.guide.enrichment.hints.slice(0,hints).map(h => <MathText key={h.hint_id} text={h.text} inline={false}/>)}{hints<detail.guide.enrichment.hints.length && <button className="text-link" onClick={() => setHints(n=>n+1)}>A little more help <ArrowRight className="icon small"/></button>}</div>}
        <CheckActions next={next} correct={checked?.correct} busy={busy} disabled={!selection} check={check}
          solution={() => onSolution(q)} retry={() => {clock.reset();setChecked(undefined);setSelection('');setHints(0);}}
          previous={state?.selected_answer ? `Previous attempt: ${state.selected_answer} · ${attemptLabel}` : ''} />
      </> : <div className="question-loading" role="status">{error ? <><p>{error}</p><button className="btn" onClick={load}>Retry</button></> : 'Loading question…'}</div>}
      {detail && error && <p className="bank-error" role="alert">{error}</p>}
    </div><aside className="question-tools" aria-label={`Tools for question ${index}`}>
      <div className="tools-top"><span className={`pill ${state?.status==='correct'?'green':state?.status==='wrong'?'warning':'grey'}`}>{attemptLabel}</span><button className={`icon-btn ${state?.flagged?'saved':''}`} aria-label={state?.flagged?'Unsave question':'Save question'} aria-pressed={!!state?.flagged} onClick={() => onSave(q,{flagged:!state?.flagged})}><Bookmark className="icon small"/></button></div>
      <button className="tool-button solution-button" onClick={() => onSolution(q)}><BookOpen className="icon"/>Solution</button>
      <button className="tool-button ai-button" onClick={() => onStudio(q)}><Sparkles className="icon"/>AI feedback</button>
      <button className="tool-button hint-button" disabled={!detail} aria-expanded={hints>0} onClick={() => setHints(n=>n?0:1)}><Lightbulb className="icon"/>Hint</button>
      <div className="question-timer">
        <button className="tool-button timer-toggle" aria-expanded={timerVisible} aria-controls={`timer-${q.qid}`} title="Show or hide timers on all questions" onClick={onToggleTimer}><Clock3 className="icon"/><span>{timerVisible ? 'Hide timers' : 'Show timers'}</span><span className={`timer-switch ${timerVisible ? 'on' : ''}`} aria-hidden="true"/></button>
        <div id={`timer-${q.qid}`} className={`timer-display is-${timer.phase}`} hidden={!timerVisible} title="Starts after 4 seconds in focus. Pauses when you move away. Time is saved on this device.">
          <span className="timer-value" role="timer" aria-label={`Time on question ${index}`} aria-live="off">{formatQuestionTime(timer.elapsedMs)}</span>
          <span className="timer-status" role="status">{checked ? 'Complete' : timer.phase === 'running' ? 'Timing' : timer.phase === 'waiting' ? `Starts in ${timer.remainingSeconds}s` : 'Paused'}</span>
        </div>
      </div>
    </aside></div>
  </article>;
}

function Solution({ q, detail, result }: {q:BankQuestion; detail:Detail; result:StoredSolution}) {
  const [collapsed,setCollapsed] = useState(false);
  const g = detail.guide;
  const useful = studentMethods(g.enrichment.shortcut_assessments);
  return <div className={`solution-interior ${collapsed?'is-question-collapsed':''}`}>
    <div className="solution-workspace">
      <section className="solution-question-pane" aria-label="Question" hidden={collapsed} tabIndex={0}><header className="solution-question-heading"><h3>Question</h3><Level value={q.difficulty}/></header><MathHtml html={detail.question.prompt_html} className="solution-question-stem"/>
        <div className="solution-question-options">{detail.question.options.map(o=><div key={o.label} className={`solution-question-option ${o.label===result.answer?'is-correct':''}`}><span className="option-letter">{o.label}</span><MathHtml html={o.html} inline className="option-value"/></div>)}</div>
      </section>
      <div className="solution-divider"><button id="solutionCollapseButton" aria-expanded={!collapsed} aria-label={collapsed?'Expand question pane':'Collapse question pane'} onClick={()=>setCollapsed(!collapsed)}><ChevronLeft className="icon"/></button></div>
      <section className="solution-answer-pane" aria-label="Worked solution" tabIndex={0}><div id="solutionAnswerContent"><div className="solution-header"><h3>Worked solution</h3><span className="pill green">Answer {result.answer}</span></div>
        <MathHtml html={result.solutionHtml} className="solution-answer"/>
        {g.enrichment.solution_steps.length>0 && <details className="audit-details"><summary>Step-by-step reasoning</summary><ol className="solution-steps">{g.enrichment.solution_steps.map(s=><li key={s.step_id}><div><MathText text={s.explanation} inline={false}/>{s.check && <p className="step-check"><MathText text={s.check}/></p>}</div></li>)}</ol></details>}
        {useful.map(s=><div className="shortcut-box" key={s.id}><p className="eyebrow">{s.label}</p><h4>{s.title}</h4><MathText text={s.explanation} inline={false}/>{s.conditions.length>0 && <div className="shortcut-condition"><b>When it works</b>{s.conditions.map((c,i)=><MathText key={i} text={c} inline={false}/>)}</div>}{s.limitations.length>0 && <div className="shortcut-condition"><b>Take care</b>{s.limitations.map((c,i)=><MathText key={i} text={c} inline={false}/>)}</div>}</div>)}
        {g.enrichment.error_hypotheses.length>0 && <div className="trap-box"><b>Common mistakes to watch for</b>{g.enrichment.error_hypotheses.map(e=><MathText key={e.error_id} text={e.description} inline={false}/>)}</div>}
        <div className="solution-footer"><div className="skill-tags" aria-label="Skills practised">{g.enrichment.skills.map(s=><span key={s.skill_id}>{skillName(g,s.skill_id)}</span>)}</div></div>
      </div></section>
    </div>
  </div>;
}

export default function QuestionBank({embedded=false}:{embedded?:boolean}) {
  const bankRoot = useRef<HTMLDivElement>(null);
  const clocks = useRef(new Map<string, QuestionFocusTimer>());
  const [timerVisible, setTimerVisible] = useState(false);
  function questionClock(q: BankQuestion) {
    const key = questionTimerKey(viewer, q.qid, q.content_version);
    let clock = clocks.current.get(key);
    if (!clock) { clock = new QuestionFocusTimer(key); clocks.current.set(key, clock); }
    return clock;
  }
  const [questions,setQuestions] = useState<BankQuestion[]>([]);
  const [followup, setFollowup] = useState<PracticeSet<BankQuestion>>();
  const catalogueRef = useRef<HTMLDivElement>(null);
  const [filterProgress, setFilterProgress] = useState<Record<string, QuestionProgress>>({});
  const [viewer,setViewer] = useState('');
  useEffect(() => {
    if (!viewer) return;
    try { setTimerVisible(localStorage.getItem(timerVisibilityKey(viewer)) === 'true'); }
    catch { setTimerVisible(false); }
  }, [viewer]);
  function toggleTimers() {
    const visible = !timerVisible;
    setTimerVisible(visible);
    try { localStorage.setItem(timerVisibilityKey(viewer), String(visible)); } catch { /* Session setting still works. */ }
  }
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [retry,setRetry] = useState(0);
  const [progress,setProgress] = useState<Record<string,QuestionProgress>>({});
  const currentProgress = useRef(progress);
  const [sync,setSync] = useState('');
  const [topic,setTopic] = useState('');
  const [subtopic,setSubtopic] = useState('all');
  const [difficulty,setDifficulty] = useState('all');
  const [status,setStatus] = useState('all');
  const [search,setSearch] = useState('');
  const [page,setPage] = useState(0);
  const [solution,setSolution] = useState<{q:BankQuestion;detail:Detail;result:StoredSolution}>();
  const [solutionError,setSolutionError] = useState('');
  const [solutionQ,setSolutionQ] = useState<BankQuestion>();
  const solutionDialog = useRef<HTMLDialogElement>(null);
  const [studioQ,setStudioQ] = useState<BankQuestion>();
  const initialStudioQ = useRef<string>('');
  const studioOpenId = useRef('');
  const studioDialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const solutionGeneration = useRef(0);
  const viewerRef = useRef('');
  const studioSubmissions = useRef(new Set<string>());
  const cache = useRef(new Map<string,Promise<Detail>>());
  const getDetail = useCallback((q:BankQuestion) => {
    const key = `${viewerRef.current}:${q.qid}@${q.content_version}`;
    let value = cache.current.get(key);
    if (!value) { value = studio<Detail>('question',q,viewerRef.current).catch(e=>{cache.current.delete(key);throw e;});cache.current.set(key,value); }
    return value;
  },[]);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');
    void studio<{viewerId:string;questions:BankQuestion[]}>('catalogue').then(async data=>{
      if(!active)return;
      const sorted=sortQuestions(data.questions.map(q=>({...q,subtopic:q.subtopic||'General practice'})));
      viewerRef.current=data.viewerId;setViewer(data.viewerId);setQuestions(sorted);
      const restored=await loadProgress(data.viewerId,sorted);
      if(!active)return;
      setProgress(restored.progress);currentProgress.current=restored.progress;setFilterProgress(restored.progress);
      if (!embedded) {
        const key = new URLSearchParams(window.location.search).get('followup');
        const set = mockSet('tmua', key, sorted, restored.progress, id => hasAttempt(restored.progress[id]));
        if (set && key) {
          const group = linkedSet('tmua', data.viewerId, key, sorted, restored.progress, set);
          setFollowup(group);
          const next = pendingIndex(group, restored.progress);
          if (next > 0) session.goTo(next, group.questions);
          setTopic('all');
        }
      }
      setSync(restored.warnings.join(' ') || (restored.syncState==='offline'?'Saved work is on this device; account sync is pending.':''));
    }).catch(e=>active&&setError(e.message)).finally(()=>active&&setLoading(false));
    return()=>{active=false;};
  },[retry,embedded]);
  // Snapshot at the filter event, never at save time. An answer stays visible
  // for review even when it no longer satisfies the active progress filter.
  function changeFilter(setValue: (value: string) => void, value: string) {
    setFilterProgress(currentProgress.current);
    setPage(0);
    setValue(value);
  }
  useEffect(()=>{
    function receive(event:MessageEvent){
      if(event.origin!==location.origin || event.source!==frame.current?.contentWindow)return;
      if(event.data?.type==='ts-studio-answer') {
        const data=event.data;
        const q=questions.find(q=>q.qid===data.qid && q.content_version===data.contentVersion);
        if(q && typeof data.selected==='string' && typeof data.correct==='boolean' && typeof data.submissionId==='string' && !studioSubmissions.current.has(data.submissionId)) {
          studioSubmissions.current.add(data.submissionId);
          save(q,{selected_answer:data.selected,status:data.correct?'correct':'wrong',submission_id:`tmua-stable-v1|${q.display_order}|${data.submissionId}`,answer_elapsed_seconds:typeof data.answerElapsedSeconds==='number'?data.answerElapsedSeconds:null,answer_submitted_at:new Date().toISOString()});
        }
      }
      if(event.data?.type==='ts-studio-question') {const q=questions.find(q=>q.qid===event.data.qid);if(q)setStudioQ(q);}
      if(event.data?.type==='ts-studio-close') studioDialog.current?.close();
      if(event.data?.type==='ts-studio-ready' && studioQ) frame.current?.contentWindow?.postMessage({type:'ts-studio-open',qid:studioQ.qid,openId:studioOpenId.current},location.origin);
    }
    window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
  },[studioQ,viewer,questions,loading]);
  const topics=useMemo(()=>[...new Set(questions.map(q=>q.topic))],[questions]);
  const filtered=useMemo(()=>followup?.questions ?? questions.filter(q=>{
    const p=filterProgress[q.qid];
    return (!topic||topic==='all'||q.topic===topic) && (subtopic==='all'||q.subtopic===subtopic) && (difficulty==='all'||q.difficulty===Number(difficulty)) && (status==='all'||status==='saved'&&p?.flagged||status==='correct'&&p?.status==='correct'||status==='review'&&['wrong','incorrect'].includes(p?.status||'')||status==='attempted'&&hasAttempt(p)||status==='unattempted'&&!hasAttempt(p)) && (!search||`${q.qid} ${q.topic} ${q.subtopic} ${q.skill_search||''}`.toLowerCase().includes(search.toLowerCase()));
  }),[followup,questions,topic,subtopic,difficulty,status,search,filterProgress]);
  useEffect(()=>{setPage(p=>Math.min(p,Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1)));},[filtered.length]);
  const visible=filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);
  const visibleKeys = visible.map(q => `${q.qid}@${q.content_version}`).join('|');
  const session = usePracticeSession('tmua', viewer, questions, progress, !!topic && !loading, followup, visible, PAGE_SIZE, setPage);
  function launch(restored?: PracticeSet<BankQuestion>) {
    const set = restored ?? startSet('tmua', questions, progress, '', id => hasAttempt(progress[id]));
    if (!set) { openTopic('all'); return; }
    setFollowup(set); setTopic('all');
    session.goTo(Math.max(0, pendingIndex(set, progress)), set.questions);
  }
  function browse() {
    requestAnimationFrame(() => catalogueRef.current?.scrollIntoView());
  }
  useEffect(()=>{
    const root = bankRoot.current;
    if (!root) return;
    const cards = [...root.querySelectorAll<HTMLElement>('.question-card')];
    const update=()=>{
      // Include the surrounding portal header when this bank is embedded in the dashboard.
      const headers = [...document.querySelectorAll<HTMLElement>('.portal-header, [data-tmua-bank-header]')];
      const top = Math.max(0, ...headers.map(h => h.getBoundingClientRect().bottom), root.querySelector('.filter-panel')?.getBoundingClientRect().bottom ?? 0);
      const bounds = cards.map(card => { const {top, bottom} = card.getBoundingClientRect(); return {card, top, bottom}; });
      const current = focusedQuestion(bounds, top, innerHeight, bounds.find(b=>b.card.classList.contains('is-in-focus')))?.card;
      cards.forEach(c=>c.classList.toggle('is-in-focus',c===current));
      window.dispatchEvent(new Event('ts-bank-focus'));
    };
    let raf=0;const request=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(update);};
    const observer=new ResizeObserver(request);
    cards.forEach(c=>observer.observe(c));
    const filters = root.querySelector('.filter-panel'); if (filters) observer.observe(filters);
    window.addEventListener('scroll',request,{capture:true,passive:true});window.addEventListener('resize',request);request();
    return()=>{observer.disconnect();cancelAnimationFrame(raf);window.removeEventListener('scroll',request,true);window.removeEventListener('resize',request);cards.forEach(c=>c.classList.remove('is-in-focus'));window.dispatchEvent(new Event('ts-bank-focus'));};
  },[visibleKeys, topic, loading, error]);
  const saved=questions.filter(q=>progress[q.qid]?.flagged).length;
  function openTopic(name: string) {
    clearPracticeLink(embedded);
    setFollowup(undefined); setFilterProgress(currentProgress.current);
    setTopic(name); setSubtopic('all'); setDifficulty('all'); setStatus('all'); setSearch(''); setPage(0);
  }
  function save(q:BankQuestion,patch:Partial<QuestionProgress>){
    if (loading || !viewer) return;
    if (patch.submission_id) session.recordAnswer(q.qid);
    const updated={...currentProgress.current[q.qid],...patch};
    currentProgress.current={...currentProgress.current,[q.qid]:updated};setProgress(currentProgress.current);setSync('Saving…');
    void saveQuestionProgress(viewer,q,updated).then(r=>setSync(r.warnings.join(' ') || (r.syncState==='synced'?'Progress saved.':'Saved on this device · sync pending.'))).catch(e=>setSync(e.message));
  }
  async function showSolution(q:BankQuestion){
    const generation=++solutionGeneration.current;
    setSolution(undefined);setSolutionError('');setSolutionQ(q);if(!solutionDialog.current?.open)solutionDialog.current?.showModal();window.dispatchEvent(new Event('ts-bank-focus'));
    try{const [detail,result]=await Promise.all([getDetail(q),studio<StoredSolution>('solution',q,viewer)]);if(generation===solutionGeneration.current)setSolution({q,detail,result});}catch(e){if(generation===solutionGeneration.current)setSolutionError(e instanceof Error?e.message:'Solution unavailable.');}
  }
  function showStudio(q:BankQuestion){
    studioOpenId.current=crypto.randomUUID();
    if(!initialStudioQ.current)initialStudioQ.current=q.qid;
    setStudioQ(q);if(!studioDialog.current?.open)studioDialog.current?.showModal();window.dispatchEvent(new Event('ts-bank-focus'));
    frame.current?.contentWindow?.postMessage({type:'ts-studio-open',qid:q.qid,openId:studioOpenId.current},location.origin);
  }
  async function logout(){await supabaseBrowser().auth.signOut();location.assign('/login');}
  const checkedCount = followup ? answersChecked(followup, progress) : 0;
  const correctInSet = followup?.questions.filter(q => progress[q.qid]?.status === 'correct').length || 0;
  return <div ref={bankRoot} className={`ts-qb-preview tmua-bank-root ${embedded?'bank-embedded':''}`}>
    {!embedded && <><a className="skip" href="#tmua-bank-main">Skip to question bank</a><header className="portal-header"><a className="portal-brand" href="/dashboard?view=tmua">Thriving Scholars</a><span className="portal-subtitle">TMUA STUDENT PORTAL</span><div className="portal-account"><a className="tmua-dashboard-link" href="/dashboard?view=tmua">Dashboard</a><button className="logout-btn" onClick={()=>void logout()}>Logout</button></div></header>
      <aside className="portal-sidebar" aria-label="Portal navigation"><div className="workspace-label">YOUR TMUA<br/>WORKSPACE</div><nav className="workspace-nav"><button className="workspace-link active" aria-current="page" aria-label="Question Bank" onClick={()=>openTopic('')}><span className="nav-number">1</span><span className="nav-text">Question Bank</span></button><a className="workspace-link" href="/dashboard?view=tmua&section=practice" aria-label="Practice Tests"><span className="nav-number">2</span><span className="nav-text">Practice Tests</span></a><a className="workspace-link" href="/dashboard?view=tmua&section=classes" aria-label="Classes"><span className="nav-number">3</span><span className="nav-text">Classes</span></a></nav><div className="sidebar-secondary"><a className="resource-link" href="/dashboard?view=tmua&section=resources" aria-label="Resources"><BookOpen className="icon"/><span className="nav-text">Resources</span></a></div><div className="sidebar-foot"><strong>Support</strong><a href="mailto:outreach@thrivingscholars.com">outreach@<wbr/>thrivingscholars.com</a><a href="https://wa.me/447459070019">WhatsApp: +44 7459 070019</a></div></aside></>}
    <main className="ts-questionbank" id="tmua-bank-main" aria-busy={loading}>
      {loading && <BankLoading/>}
      {!loading && sync && <p className="bank-sync" role="status">{sync}</p>}
      {error && <div className="bank-error" role="alert"><p>{error}</p><button className="btn" onClick={()=>setRetry(n=>n+1)}>Retry loading</button><a className="btn" href="/login?next=%2Ftmua-question-bank">Sign in</a></div>}
      {!loading && !error && (!topic ? <section id="overview" className="qb-view">
        <div className="practice-catalogue" ref={catalogueRef}>
          <div className="page-heading practice-heading">
            <div><h1>QUESTION BANK</h1><p>Choose a topic. Questions progress from Level 1 to Level 5.</p></div>
            <div className="practice-tools">
              <PracticeStart resume={session.resume} start={launch} />
              <button className="btn" onClick={()=>{openTopic('all');setStatus('saved');}}><Bookmark className="icon small"/>Saved {saved}</button>
            </div>
          </div>
          <div className="practice-topics-label"><h2>All topics</h2></div>
          <div className="topic-overview-grid">{topics.map((t,i)=>{
        const set=questions.filter(q=>q.topic===t), done=set.filter(q=>hasAttempt(progress[q.qid])).length;
        const subjects=[...new Set(set.map(q=>q.subtopic))].slice(0,3).map(cleanTopic).join(' · ');
        return <article className="topic-tile" key={t}><div className="topic-tile-head"><span className="topic-index">{String(i+1).padStart(2,'0')}</span><span className="topic-count">{set.length} questions</span></div><h2><button className="topic-open" onClick={()=>openTopic(t)}>{cleanTopic(t)}</button></h2><p className="topic-description">{subjects}</p><div className="topic-progress-meta"><span>{done} / {set.length} practised</span></div><div className="progress-track" role="progressbar" aria-label={`${cleanTopic(t)} questions practised`} aria-valuemin={0} aria-valuemax={set.length} aria-valuenow={done}><span style={{width:`${done/set.length*100}%`}}/></div><div className="topic-tile-foot"><button className="topic-open" onClick={()=>openTopic(t)}>Open topic <ArrowRight className="icon small"/></button></div></article>;
      })}</div></div></section> : <section className="qb-view"><div className="practice-topline"><button className="text-link" onClick={()=>{openTopic('');browse();}}><ArrowLeft className="icon small"/>All topics</button><span className="view-label">QUESTION BANK</span></div>
        {followup ? <>
          <div className="page-heading"><div><h1>{followup.label}</h1><p>{followup.kind === 'mock' ? 'After your mock · ' : ''}Check each answer, then review the worked solutions.</p></div></div>
          <div className="results-bar"><span role="status">{checkedCount} of {followup.questions.length} checked</span><button className="text-link" onClick={() => openTopic('all')}>Browse all questions</button></div>
        </> : <>
        <div className="page-heading"><div><h1>{topic==='all'?'All topics':cleanTopic(topic)}</h1><p>Start with the foundations and work towards harder questions.</p></div><button className="btn" onClick={()=>changeFilter(setStatus, status==='saved'?'all':'saved')} aria-pressed={status==='saved'}><Bookmark className="icon small"/>Saved {saved}</button></div>
        <div className="filter-panel" aria-label="Filter questions"><div className="field"><label htmlFor="bank-topic">Topic</label><select id="bank-topic" value={topic} onChange={e=>openTopic(e.target.value)}><option value="all">All topics</option>{topics.map(t=><option key={t} value={t}>{cleanTopic(t)}</option>)}</select></div><div className="field"><label htmlFor="bank-subtopic">Subtopic</label><select id="bank-subtopic" value={subtopic} onChange={e=>changeFilter(setSubtopic, e.target.value)}><option value="all">All subtopics</option>{[...new Set(questions.filter(q=>topic==='all'||q.topic===topic).map(q=>q.subtopic))].map(s=><option key={s} value={s}>{cleanTopic(s)}</option>)}</select></div><div className="field"><label htmlFor="bank-level">Difficulty</label><select id="bank-level" value={difficulty} onChange={e=>changeFilter(setDifficulty, e.target.value)}><option value="all">All levels</option>{[1,2,3,4,5].map(l=><option key={l} value={l}>Level {l}</option>)}</select></div><div className="field"><label htmlFor="bank-progress">Progress</label><select id="bank-progress" value={status} onChange={e=>changeFilter(setStatus, e.target.value)}><option value="all">All questions</option><option value="unattempted">Not attempted</option><option value="attempted">Attempted</option><option value="review">Needs review</option><option value="correct">Correct</option><option value="saved">Saved</option></select></div><div className="field"><label htmlFor="bank-search">Search</label><input id="bank-search" type="search" placeholder="Search topics or skills…" value={search} onChange={e=>changeFilter(setSearch, e.target.value)}/></div></div>
        <div className="results-bar"><span>{filtered.length ? `${page*PAGE_SIZE+1}–${Math.min((page+1)*PAGE_SIZE,filtered.length)} of ${filtered.length}`:'No matching questions'} · Easiest to hardest</span><button className="text-link" onClick={()=>openTopic(topic)}>Clear filters</button></div>
        </>}
        {visible.map((q,i)=><QuestionCard key={`${viewer}:${followup?.previous.get(q.qid) || ""}:${q.qid}@${q.content_version}`} next={session.next(page * PAGE_SIZE + i, filtered, () => {openTopic('');browse();})} q={q} viewerId={viewer} index={page*PAGE_SIZE+i+1} state={progress[q.qid]} onSave={save} onSolution={q=>void showSolution(q)} onStudio={showStudio} getDetail={getDetail} clock={questionClock(q)} timerVisible={timerVisible} onToggleTimer={toggleTimers}/>)}
        {followup && checkedCount === followup.questions.length && <div id="tmua-set-results" tabIndex={-1} className="practice-results">
            {followup.kind === 'mock'
              ? <MockSetComplete exam="tmua" correct={correctInSet} />
              : <div className="practice-launch">
                <div><h2 role="status">{correctInSet} of {checkedCount} correct</h2><p>Practice complete</p></div>
                <div className="practice-choices">
                  {correctInSet < checkedCount && <button className="btn primary" onClick={() => session.goTo(followup.questions.findIndex(q => progress[q.qid]?.status !== 'correct'), followup.questions)}>Review mistakes</button>}
                  <button className={correctInSet === checkedCount ? 'btn primary' : 'text-link'} onClick={() => launch()}>Start another set</button>
                </div>
              </div>}
          </div>}
        {filtered.length>PAGE_SIZE && <nav className="bank-pagination" aria-label="Question pages"><button className="btn" disabled={page===0} onClick={()=>{setPage(n=>n-1);document.getElementById('tmua-bank-main')?.scrollIntoView();}}><ArrowLeft className="icon small"/>Previous</button><span>Page {page+1} of {Math.ceil(filtered.length/PAGE_SIZE)}</span><button className="btn" disabled={(page+1)*PAGE_SIZE>=filtered.length} onClick={()=>{setPage(n=>n+1);document.getElementById('tmua-bank-main')?.scrollIntoView();}}>Next<ArrowRight className="icon small"/></button></nav>}
      </section>)}
      {!loading && <footer className="bank-past-paper-link"><PastPaperPracticeLink /></footer>}
    </main>
    <dialog ref={solutionDialog} onClose={()=>window.dispatchEvent(new Event('ts-bank-focus'))} className="qb-modal solution-modal" aria-labelledby="bank-solution-title"><header className="solution-modal-header"><div><h2 id="bank-solution-title">Worked solution</h2><p>{cleanTopic(solutionQ?.subtopic)}</p></div><button className="icon-btn" aria-label="Close solution" onClick={()=>solutionDialog.current?.close()}><X className="icon"/></button></header>{solution ? <Solution {...solution}/> : <div className="bank-modal-loading" role="status">{solutionError || 'Loading the solution…'}{solutionError && solutionQ && <button className="btn" onClick={()=>void showSolution(solutionQ)}>Retry</button>}</div>}</dialog>
    <dialog ref={studioDialog} onClose={()=>window.dispatchEvent(new Event('ts-bank-focus'))} className="qb-modal studio-modal" aria-labelledby="bank-studio-title"><header className="solution-modal-header"><div><h2 id="bank-studio-title">Study Studio</h2><p>Write, type or upload your working.</p></div><button className="icon-btn" aria-label="Close Study Studio" onClick={()=>studioDialog.current?.close()}><X className="icon"/></button></header>{studioQ && <iframe ref={frame} src={`/tmua-question-bank/studio?qid=${encodeURIComponent(initialStudioQ.current)}`} title="Study Studio writing and feedback"/>}</dialog>
  </div>;
}
