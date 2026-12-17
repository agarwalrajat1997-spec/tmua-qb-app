'use client';

import { answersChecked, mockSet } from '@/lib/mock-practice';
import { clearPracticeLink, linkedSet, pendingIndex, startSet, type PracticeSet, lastModule, rememberModule } from '@/lib/practice-session';
import { CheckActions, PracticeStart, usePracticeSession } from '../components/PracticeActions';
import MockSetComplete from '../components/MockSetComplete';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Bookmark, ChevronLeft, Clock3, Lightbulb, Sparkles, X } from 'lucide-react';
import { MathHtml } from '@/src/tmua-studio/components/MathHtml';
import { ESAT_MODULES, compareTopics, filterESATQuestions, hasAttempt, moduleLabel, normalizeESATDetail, progressLabel, topicKey, topicLabel, type ESATDetail, type ESATFilters, type ESATQuestion } from '@/lib/esat-bank';
import { loadProgress, saveQuestionProgress, type ProgressMap, type QuestionProgress } from '@/lib/esat-bank-progress';
import { focusedQuestion, formatQuestionTime, QuestionFocusTimer } from '@/lib/tmua-focus-timer';
import { useQuestionTimer } from '../tmua-question-bank/useQuestionTimer';
import { QuestionContent, OptionHeadings } from './QuestionContent';
import { StudioDialog } from './StudioDialog';
import '../tmua-question-bank/bank.css';
import './esat-bank.css';

const PAGE_SIZE = 15;
const initialFilters: ESATFilters = { module: ESAT_MODULES[0], topic: 'all', subtopic: 'all', difficulty: 'all', status: 'all', search: '' };
const message = (error: unknown) => error instanceof Error ? error.message : 'Please try again.';

async function api<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(20000) });
  const data = await response.json();
  if (!response.ok || data.ok === false) throw new Error(response.status === 401 ? 'Your session has ended. Sign in to continue.' : response.status === 403 ? 'ESAT Question Bank access is required for this account.' : data.error || 'The question bank could not load. Please retry.');
  return data as T;
}

function Difficulty({ value }: { value: number }) {
  return <span className={`difficulty ${value <= 2 ? 'easy' : value === 3 ? 'medium' : 'hard'}`}><span className="difficulty-bars" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <i key={n} className={n <= value ? 'on' : ''} style={{ height: 3 + n * 2 }} />)}</span>Level {value}</span>;
}

function QuestionCard({ next, q, progress, getDetail, save, showSolution, showStudio, reportQuestion, clock, timerVisible, toggleTimer }: {
  q: ESATQuestion; progress?: QuestionProgress; getDetail: (q: ESATQuestion) => Promise<ESATDetail>;
  next: { label: string; run: () => void };
  save: (q: ESATQuestion, patch: QuestionProgress) => void; showSolution: (q: ESATQuestion) => void;
  showStudio: (q: ESATQuestion) => void;
  reportQuestion: (q: ESATQuestion, selected: string) => void;
  clock: QuestionFocusTimer; timerVisible: boolean; toggleTimer: () => void;
}) {
  const card = useRef<HTMLElement>(null);
  const [detail, setDetail] = useState<ESATDetail>();
  const [error, setError] = useState('');
  const [selection, setSelection] = useState('');
  const [checked, setChecked] = useState<boolean | undefined>();
  const [hint, setHint] = useState(false);
  const [assisted, setAssisted] = useState(!!progress?.assisted || !!progress?.solutionViewed);
  const timer = useQuestionTimer(card, clock, !!detail && checked === undefined);
  const load = useCallback(() => { setError(''); void getDetail(q).then(setDetail).catch(e => setError(message(e))); }, [q, getDetail]);
  function markAssisted(solutionViewed = false) {
    setAssisted(true);
    if (!progress?.assisted || solutionViewed && !progress?.solutionViewed) {
      save(q, { assisted: true, ...(solutionViewed ? { solutionViewed: true } : {}) });
    }
  }
  useEffect(() => {
    const node = card.current; if (!node) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { load(); observer.disconnect(); } }, { rootMargin: '400px' });
    observer.observe(node); return () => observer.disconnect();
  }, [load]);
  function check() {
    if (!detail || !selection || !detail.answer) return;
    clock.pause(performance.now());
    const correct = selection.toUpperCase() === detail.answer;
    setChecked(correct);
    save(q, { selected_answer: selection, status: correct ? 'correct' : 'wrong', submission_id: `esat-qid-v1|${q.qid}|${crypto.randomUUID()}`,
      answer_elapsed_seconds: assisted || progress?.assisted || progress?.solutionViewed ? null : Math.floor(clock.read(performance.now()).elapsedMs / 1000), answer_submitted_at: new Date().toISOString(), assisted });
  }
  const long = detail?.options.some(o => o.html.replace(/<[^>]*>/g, '').length > 65 || /<(table|img)/i.test(o.html)) || !!detail?.option_table_headers?.length;
  return <article ref={card} className="question-card" id={`question-${q.qid}`} aria-labelledby={`title-${q.qid}`} tabIndex={-1}>
    <div className="question-layout"><div className="question-content">
      <div className="question-top"><div><h2 className="question-number" id={`title-${q.qid}`}>Question {q.display_order}</h2><p className="question-ref">{moduleLabel(q.paper)} · {topicLabel(q.topic)}{q.subtopic ? ` · ${topicLabel(q.subtopic)}` : ''}</p></div><Difficulty value={q.difficulty} /></div>
      {detail ? <><QuestionContent q={detail} /><OptionHeadings q={detail} />
        <div className={`options-grid ${long ? 'long-options' : ''}`} role="group" aria-label={`Answer options for question ${q.display_order}`}>
          {detail.options.map(o => <button key={o.label} className={`answer-option ${selection === o.label ? 'selected' : ''} ${checked !== undefined && o.label.toUpperCase() === detail.answer ? 'correct' : ''} ${checked === false && selection === o.label ? 'incorrect' : ''}`} aria-pressed={selection === o.label} disabled={checked !== undefined} onClick={() => setSelection(o.label)}><span className="answer-letter">{o.label}</span><MathHtml html={o.html} className="option-value" /></button>)}
        </div>
        {hint && <div className="hint-box"><h3 className="hint-label">Hint</h3><MathHtml html={detail.nice_tip_html} /></div>}
        <CheckActions next={next} correct={checked} disabled={!selection || !detail.answer} check={check}
          solution={detail.solution_html ? () => { markAssisted(true); showSolution(q); } : undefined}
          retry={() => { clock.reset(); setChecked(undefined); setSelection(''); setHint(false); }}
          previous={hasAttempt(progress) ? `Previous attempt: ${progress?.selected_answer || ''} · ${progressLabel(progress)}` : ''} />
        {!detail.answer && <p className="bank-error">Answer checking is unavailable for this question. You can still open its solution or report the issue.</p>}
      </> : <div className="question-loading" role="status">{error ? <><p>{error}</p><button className="btn" onClick={load}>Retry question</button></> : 'Loading question…'}</div>}
    </div><aside className="question-tools" aria-label={`Tools for question ${q.display_order}`}>
      <div className="tools-top"><span className={`pill ${progress?.status === 'correct' ? 'green' : progress?.status === 'wrong' ? 'warning' : ''}`}>{progressLabel(progress)}</span><button className={`icon-btn ${progress?.flagged ? 'saved' : ''}`} aria-label={progress?.flagged ? 'Unsave question' : 'Save question'} aria-pressed={!!progress?.flagged} onClick={() => save(q, { flagged: !progress?.flagged })}><Bookmark className="icon" /></button></div>
      <button className="tool-button solution-button" onClick={() => { markAssisted(true); showSolution(q); }}><BookOpen className="icon" />Solution</button>
      <button className="tool-button ai-button" disabled={!detail} aria-haspopup="dialog" onClick={() => {
        if (!detail) return;
        markAssisted();
        showStudio(detail);
      }}><Sparkles className="icon" />AI feedback</button>
      {detail?.nice_tip_html && <button className="tool-button hint-button" aria-expanded={hint} onClick={() => { setHint(!hint); markAssisted(); }}><Lightbulb className="icon" />{hint ? 'Hide hint' : 'Hint'}</button>}
      <div className="question-timer"><button className="tool-button timer-toggle" aria-expanded={timerVisible} aria-controls={`timer-${q.qid}`} onClick={toggleTimer}><Clock3 className="icon" /><span>{timerVisible ? 'Hide timers' : 'Show timers'}</span><span className={`timer-switch ${timerVisible ? 'on' : ''}`} aria-hidden="true" /></button><div id={`timer-${q.qid}`} className={`timer-display is-${timer.phase}`} hidden={!timerVisible}><span className="timer-value" role="timer" aria-label={`Time on question ${q.display_order}`} aria-live="off">{formatQuestionTime(timer.elapsedMs)}</span><span className="timer-status">{checked !== undefined ? 'Complete' : timer.phase === 'running' ? 'Timing' : timer.phase === 'waiting' ? `Starts in ${timer.remainingSeconds}s` : 'Paused'}</span></div></div>
      <button className="text-link esat-report" onClick={() => reportQuestion(q, selection)}>Report a question</button>
    </aside></div>
  </article>;
}

function Solution({ q }: { q: ESATDetail }) {
  const [collapsed, setCollapsed] = useState(false);
  return <div className={`solution-interior ${collapsed ? 'is-question-collapsed' : ''}`}><div className="solution-workspace">
    <section className="solution-question-pane" aria-label="Question" hidden={collapsed} tabIndex={0}><div className="solution-question-heading"><h3>Question {q.display_order}</h3><Difficulty value={q.difficulty} /></div><QuestionContent q={q} /><OptionHeadings q={q} /><div className="solution-question-options">{q.options.map(o => <div key={o.label} className={`solution-question-option ${o.label.toUpperCase() === q.answer ? 'is-correct' : ''}`}><span className="option-letter">{o.label}</span><MathHtml html={o.html} className="option-value" /></div>)}</div></section>
    <div className="solution-divider"><button aria-expanded={!collapsed} aria-label={collapsed ? 'Expand question pane' : 'Collapse question pane'} onClick={() => setCollapsed(!collapsed)}><ChevronLeft className="icon" /></button></div>
    <section className="solution-answer-pane" aria-label="Worked solution" tabIndex={0}><div className="solution-header"><h3>Worked solution</h3>{q.answer && <span className="pill green">Answer {q.answer}</span>}</div>{q.solution_html ? <MathHtml html={q.solution_html} className="solution-answer" /> : <p className="esat-empty-solution">A worked solution is not available for this question yet.</p>}{q.nice_tip_html && <details className="audit-details"><summary>Helpful approach</summary><MathHtml html={q.nice_tip_html} /></details>}</section>
  </div></div>;
}

export default function ESATQuestionBank({ embedded = false }: { embedded?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [questions, setQuestions] = useState<ESATQuestion[]>([]);
  const [followup, setFollowup] = useState<PracticeSet<ESATQuestion>>();
  const [chosenModule, setChosenModule] = useState('');
  const [choosing, setChoosing] = useState(false);
  const [catalogue, setCatalogue] = useState(false);
  const catalogueRef = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState('');
  const [progress, setProgress] = useState<ProgressMap>({});
  // Keep the current practice pool stable while checking an answer. Reapply
  // progress filters only when the student deliberately changes the selection.
  const [filterProgress, setFilterProgress] = useState<ProgressMap>({});
  const currentProgress = useRef<ProgressMap>({});
  const [filters, setFilters] = useState(initialFilters);
  const [practice, setPractice] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sync, setSync] = useState('');
  const [retry, setRetry] = useState(0);
  const [timerVisible, setTimerVisible] = useState(false);
  const [sort, setSort] = useState('difficulty');
  const [shuffle, setShuffle] = useState<Record<string, number>>({});
  const clocks = useRef(new Map<string, QuestionFocusTimer>());
  const cache = useRef(new Map<string, Promise<ESATDetail>>());
  const dialog = useRef<HTMLDialogElement>(null);
  const [studioQ, setStudioQ] = useState<ESATQuestion>();
  const [solutionQ, setSolutionQ] = useState<ESATQuestion>();
  const [solution, setSolution] = useState<ESATDetail>();
  const [solutionError, setSolutionError] = useState('');
  const generation = useRef(0);
  const saveGeneration = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const reportDialog = useRef<HTMLDialogElement>(null);
  const [report, setReport] = useState<{ question: ESATQuestion; selected: string }>();
  const [reportComment, setReportComment] = useState('');
  const [reportStatus, setReportStatus] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const reportGeneration = useRef(0);
  const reportRequestId = useRef('');
  const [mathError, setMathError] = useState(false);
  useEffect(() => {
    const onError = () => setMathError(true);
    window.addEventListener('ts-math-error', onError);
    return () => window.removeEventListener('ts-math-error', onError);
  }, []);
  function reportQuestion(question: ESATQuestion, selected: string) {
    reportGeneration.current++; reportRequestId.current = crypto.randomUUID();
    setReport({ question, selected }); setReportComment(''); setReportStatus(''); setReportSending(false);
    reportDialog.current?.showModal(); window.dispatchEvent(new Event('ts-bank-focus'));
  }
  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || !reportComment.trim() || reportSending) return;
    const request = reportGeneration.current;
    const requestId = reportRequestId.current;
    const q = report.question;
    setReportSending(true); setReportStatus('');
    try {
      const detail = await getDetail(q);
      const response = await fetch('/api/esat/qb/report', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ request_id: requestId, qid: q.qid,
          report_text: reportComment.trim(), content_version: detail.content_version,
          selected_answer: report.selected, checked_status: progressLabel(currentProgress.current[q.qid]) }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'The report could not be saved. Please try again.');
      if (request === reportGeneration.current) {
        setReportStatus(`Thank you. Your ESAT report is saved. Reference: ${result.report_id}`);
        setReportComment(''); reportRequestId.current = crypto.randomUUID();
      }
    } catch (e) { if (request === reportGeneration.current) setReportStatus(message(e)); }
    finally { if (request === reportGeneration.current) setReportSending(false); }
  }
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); cache.current.clear(); clocks.current.clear();
    void api<{ questions: ESATQuestion[]; user_id: string }>('/api/esat/qb/list').then(async data => {
      if (!data.user_id) throw new Error('Could not verify your account. Please reload.');
      const restored = await loadProgress(data.user_id, data.questions);
      if (!active) return;
      const remembered = lastModule(data.user_id, data.questions);
      if (remembered) {
        setChosenModule(remembered);
        setFilters({ ...initialFilters, module: remembered });
      }
      const requested = embedded ? null : new URLSearchParams(window.location.search).get('qid');
      const linked = requested ? data.questions.find(q => q.qid === requested || q.id === requested || q.aliases?.includes(requested)) : undefined;
      if (linked) { setFilters({ ...initialFilters, module: linked.paper, search: linked.qid }); setPractice(true); setPage(0); }
      else if (!embedded) {
        const key = new URLSearchParams(window.location.search).get('followup');
        const set = mockSet('esat', key, data.questions, restored.progress, id => hasAttempt(restored.progress[id]));
        if (set && key) {
          const group = linkedSet('esat', data.user_id, key, data.questions, restored.progress, set);
          setFollowup(group);
          const next = pendingIndex(group, restored.progress);
          if (next > 0) session.goTo(next, group.questions);
          setFilters({ ...initialFilters, module: group.questions[0].paper });
          setPractice(true);
        }
      }
      setViewer(data.user_id); setQuestions(data.questions); setProgress(restored.progress); setFilterProgress(restored.progress); currentProgress.current = restored.progress;
      setSync(restored.warnings.join(' ') || (restored.syncState === 'offline' ? 'Account sync is pending. Your work is retained on this device.' : ''));
      try { setTimerVisible(localStorage.getItem(`ts-esat-timers:v1:${data.user_id}`) === 'true'); } catch { /* Optional preference. */ }
    }).catch(e => { if (active) setError(message(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry, embedded]);
  const getDetail = useCallback((q: ESATQuestion) => {
    const key = `${viewer}:${q.qid}`;
    let value = cache.current.get(key);
    if (!value) {
      value = api<{ question: ESATDetail }>(`/api/esat/qb/question?qid=${encodeURIComponent(q.qid)}`).then(data => ({ ...normalizeESATDetail(data.question, q), display_order: q.display_order })).catch(e => { cache.current.delete(key); throw e; });
      cache.current.set(key, value);
    }
    return value;
  }, [viewer]);
  function clock(q: ESATQuestion) {
    const key = `ts-esat-focus-time:v1:${JSON.stringify([viewer, q.qid])}`;
    let value = clocks.current.get(key);
    if (!value) { value = new QuestionFocusTimer(key); clocks.current.set(key, value); }
    return value;
  }
  function toggleTimer() {
    setTimerVisible(!timerVisible);
    try { localStorage.setItem(`ts-esat-timers:v1:${viewer}`, String(!timerVisible)); } catch { /* Optional preference. */ }
  }
  function save(q: ESATQuestion, patch: QuestionProgress) {
    if (loading || !viewer) return;
    if (patch.submission_id) session.recordAnswer(q.qid);
    const sequence = ++saveGeneration.current;
    const updated = { ...currentProgress.current[q.qid], ...patch };
    currentProgress.current = { ...currentProgress.current, [q.qid]: updated }; setProgress(currentProgress.current); setSync('Saving…');
    void saveQuestionProgress(viewer, q, updated).then(result => {
      if (sequence === saveGeneration.current) setSync(result.warnings.join(' ') || (result.syncState === 'synced' ? 'Progress saved.' : 'Saved on this device · account sync pending.'));
    }).catch(e => { setSync(message(e)); if (e?.code === 'ACCOUNT_CHANGED') setError(message(e)); });
  }
  async function showSolution(q: ESATQuestion) {
    const request = ++generation.current;
    setSolutionQ(q); setSolution(undefined); setSolutionError('');
    if (!dialog.current?.open) dialog.current?.showModal();
    window.dispatchEvent(new Event('ts-bank-focus'));
    try { const result = await getDetail(q); if (request === generation.current) setSolution(result); }
    catch (e) { if (request === generation.current) setSolutionError(message(e)); }
  }
  const modules = useMemo(() => [...new Set([...ESAT_MODULES, ...questions.map(q => q.paper)])], [questions]);
  const moduleQuestions = useMemo(() => questions.filter(q => filters.module === 'all' || q.paper === filters.module), [questions, filters.module]);
  const topics = useMemo(() => {
    const groups = new Map<string, { key: string; paper: string; topic: string; questions: ESATQuestion[] }>();
    for (const q of moduleQuestions) { const key = topicKey(q); if (!groups.has(key)) groups.set(key, { key, paper: q.paper, topic: q.topic, questions: [] }); groups.get(key)!.questions.push(q); }
    return [...groups.values()].sort((a, b) => modules.indexOf(a.paper) - modules.indexOf(b.paper) || compareTopics(a.topic, b.topic));
  }, [moduleQuestions, modules]);
  const filtered = useMemo(() => {
    if (followup) return followup.questions;
    // A direct qid must not also match longer IDs with the same prefix.
    const exact = filters.search && questions.find(q => q.qid === filters.search);
    const result = filterESATQuestions(exact ? [exact] : questions, filterProgress, filters);
    return sort === 'random' ? result.sort((a, b) => (shuffle[a.qid] || 0) - (shuffle[b.qid] || 0)) : result;
  }, [followup, questions, filterProgress, filters, sort, shuffle]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1));
  const visible = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const visibleKeys = visible.map(q => q.qid).join('|');
  const session = usePracticeSession('esat', viewer, questions, progress, practice && !loading, followup, visible, PAGE_SIZE, setPage);
  function launch(restored?: PracticeSet<ESATQuestion>, subject = filters.module) {
    const selected = restored?.questions[0]?.paper || (subject === 'all' ? chosenModule : subject);
    if (!selected) { setPractice(false);setFollowup(undefined);setChoosing(true);return; }
    const set = restored ?? startSet('esat', questions, progress, selected, id => hasAttempt(progress[id]));
    rememberModule(viewer, selected); setChosenModule(selected); setChoosing(false);
    setFilters({ ...initialFilters, module: selected });
    if (!set) {
      setFollowup(undefined); setPage(0); setFilterProgress(currentProgress.current);setPractice(true);
      return;
    }
    setFollowup(set); setPractice(true);
    session.goTo(Math.max(0, pendingIndex(set, progress)), set.questions);
  }
  function browse() {
    setFollowup(undefined); setPractice(false); setCatalogue(true); setChoosing(false);
    changeFilters({ ...initialFilters, module: filters.module });
    requestAnimationFrame(() => catalogueRef.current?.scrollIntoView());
  }
  useEffect(() => {
    const bank = root.current; if (!bank || !practice || loading) return;
    const cards = [...bank.querySelectorAll<HTMLElement>('.question-card')];
    const update = () => {
      const top = Math.max(0, document.querySelector('.portal-header, [data-tmua-bank-header]')?.getBoundingClientRect().bottom || 0, bank.querySelector('.filter-panel')?.getBoundingClientRect().bottom || 0);
      const bounds = cards.map(card => ({ card, top: card.getBoundingClientRect().top, bottom: card.getBoundingClientRect().bottom }));
      const current = focusedQuestion(bounds, top, innerHeight, bounds.find(b => b.card.classList.contains('is-in-focus')))?.card;
      cards.forEach(card => card.classList.toggle('is-in-focus', card === current)); window.dispatchEvent(new Event('ts-bank-focus'));
    };
    let raf = 0; const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule); cards.forEach(card => observer.observe(card));
    window.addEventListener('scroll', schedule, { capture: true, passive: true }); window.addEventListener('resize', schedule); schedule();
    return () => { observer.disconnect(); cancelAnimationFrame(raf); window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule); };
  }, [visibleKeys, practice, loading]);
  function changeFilters(patch: Partial<ESATFilters>) {
    clearPracticeLink(embedded);
    setFollowup(undefined); setFilterProgress(currentProgress.current);
    setFilters(f => ({ ...f, ...patch })); setPage(0);
  }
  function openTopic(key = 'all', status = 'all') {
    clearPracticeLink(embedded);
    setFollowup(undefined);
    setFilterProgress(currentProgress.current);
    setFilters(f => ({ ...initialFilters, module: f.module, topic: key, status })); setPage(0); setPractice(true);
    requestAnimationFrame(() => { heading.current?.focus(); heading.current?.scrollIntoView({ block: 'start' }); });
  }
  function selectModule(module: string) {
    if (module !== 'all') { setChosenModule(module); rememberModule(viewer, module); }
    setCatalogue(true); setPractice(false);
    changeFilters({ ...initialFilters, module });
  }
  const saved = moduleQuestions.filter(q => progress[q.qid]?.flagged).length;
  const attempted = moduleQuestions.filter(q => hasAttempt(progress[q.qid])).length;
  const correct = moduleQuestions.filter(q => progress[q.qid]?.status === 'correct').length;
  const review = moduleQuestions.filter(q => ['wrong', 'incorrect'].includes(progress[q.qid]?.status || '')).length;
  const selectedTopic = topics.find(t => t.key === filters.topic);
  const subtopics = [...new Set(moduleQuestions.filter(q => filters.topic === 'all' || topicKey(q) === filters.topic).map(q => q.subtopic).filter(Boolean))].sort(compareTopics);
  const checkedCount = followup ? answersChecked(followup, progress) : 0;
  const correctInSet = followup?.questions.filter(q => progress[q.qid]?.status === 'correct').length || 0;
  return <div ref={root} className={`ts-qb-preview tmua-bank-root esat-bank-root ${embedded ? "bank-embedded" : ""}`}>
    {!embedded && <><a className="skip" href="#esat-bank-main">Skip to question bank</a>
    <header className="portal-header"><a className="portal-brand" href="/esat">Thriving Scholars</a><span className="portal-subtitle">ESAT STUDENT PORTAL</span><div className="portal-account"><a className="esat-dashboard-link" href="/esat">Dashboard</a><a className="logout-btn" href="/api/logout">Logout</a></div></header>
    <aside className="portal-sidebar" aria-label="Portal navigation"><div className="workspace-label">YOUR ESAT<br />WORKSPACE</div><nav className="workspace-nav"><button className="workspace-link active" aria-current="page" onClick={browse}><span className="nav-number">1</span><span className="nav-text">Question Bank</span></button><a className="workspace-link" href="/esat?section=practice"><span className="nav-number">2</span><span className="nav-text">Practice Tests</span></a><a className="workspace-link" href="/esat?section=classes"><span className="nav-number">3</span><span className="nav-text">Classes</span></a></nav><div className="sidebar-secondary"><a className="resource-link" href="/esat?section=resources"><BookOpen className="icon" /><span className="nav-text">Resources</span></a></div><div className="sidebar-foot"><strong>Support</strong><a href="mailto:outreach@thrivingscholars.com">outreach@<wbr />thrivingscholars.com</a><a href="https://wa.me/447459070019">WhatsApp: +44 7459 070019</a></div></aside>
    </>}
    <main className="ts-questionbank" id="esat-bank-main" aria-busy={loading}>
      {loading && <section className="bank-loading" role="status"><span className="bank-loading-spinner" aria-hidden="true" /><h1>Getting your ESAT question bank ready</h1><p>Loading your modules and saved progress…</p></section>}
      {mathError && <div className="bank-error" role="alert">Math formatting could not load. <button className="btn" onClick={() => { setMathError(false); window.dispatchEvent(new Event('ts-retry-math')); }}>Retry math formatting</button></div>}
      {error && <div className="bank-error" role="alert"><p>{error}</p><button className="btn" onClick={() => setRetry(n => n + 1)}>Retry loading</button><a className="btn" href="/esat-login">Sign in</a></div>}
      {!loading && !error && <section className="qb-view">
        <div className="practice-topline">{practice ? <button className="text-link" onClick={browse}>All topics</button> : <span className="view-label">YOUR ESAT PRACTICE</span>}<span className="bank-sync" role="status">{sync}</span></div>
        {followup ? <>
          <div className="page-heading"><div><h1>{followup.label}</h1><p>{followup.kind === 'mock' ? 'After your mock · ' : ''}Check each answer, then review the worked solutions.</p></div></div>
          <div className="results-bar"><span role="status">{checkedCount} of {followup.questions.length} checked</span><button className="text-link" onClick={() => openTopic()}>Browse all questions</button></div>
        </> : <>
        {!practice && (choosing || (!chosenModule && !session.resume)
          ? <div className="practice-launch">
              <div><h1>Choose your module</h1><p>Start with five questions. You can change modules any time.</p></div>
              <div className="practice-choices practice-modules" role="group" aria-label="Choose your module">
                {modules.filter(name => questions.some(q => q.paper === name)).map(name =>
                  <button key={name} className="btn" onClick={() => launch(undefined, name)}>{moduleLabel(name)}</button>)}
                {(session.resume || chosenModule) && <button className="text-link" onClick={() => setChoosing(false)}>Back</button>}
                <button className="text-link" onClick={browse}>Browse topics</button>
              </div>
            </div>
          : <PracticeStart resume={session.resume} start={() => launch(session.resume?.set, chosenModule)}
              subject={moduleLabel(chosenModule)} changeModule={() => {setChoosing(true);setCatalogue(false);}} browse={browse} />)}
        <div className="practice-catalogue" ref={catalogueRef} hidden={!practice && !catalogue}>
        <div className="page-heading"><div><h1 ref={heading} tabIndex={-1}>{practice ? selectedTopic ? topicLabel(selectedTopic.topic) : 'All questions' : 'All topics'}</h1><p>{practice ? `${filters.module === 'all' ? 'All ESAT modules' : moduleLabel(filters.module)} · Work at your own pace, then review your approach.` : 'Choose a module, explore its topics, and build your confidence one question at a time.'}</p></div><button className="btn" onClick={() => openTopic('all', 'saved')}><Bookmark className="icon small" />Saved {saved}</button></div>
        <nav className="esat-modules" aria-label="ESAT modules">{modules.map(module => <button key={module} className={filters.module === module ? 'active' : ''} aria-pressed={filters.module === module} onClick={() => selectModule(module)}><span>{moduleLabel(module)}</span><small>{questions.filter(q => q.paper === module).length} questions</small></button>)}<button className={filters.module === 'all' ? 'active' : ''} aria-pressed={filters.module === 'all'} onClick={() => selectModule('all')}><span>All modules</span><small>Mixed practice</small></button></nav></div>
        </>}
        {!practice ? <div hidden={!catalogue}><div className="esat-overview-summary"><div><strong>{moduleQuestions.length}</strong><span>questions</span></div><div><strong>{attempted}</strong><span>practised</span></div><div><strong>{correct}</strong><span>correct</span></div><button onClick={() => openTopic('all', 'review')}><strong>{review}</strong><span>needs review</span></button><button className="btn primary" onClick={() => openTopic()}>Browse questions</button></div><div className="esat-topic-heading"><h2>{filters.module === 'all' ? 'All module topics' : `${moduleLabel(filters.module)} topics`}</h2><p>Questions progress from Level 1 to Level 5.</p></div><div className="topic-overview-grid">{topics.map(t => {
          const done = t.questions.filter(q => hasAttempt(progress[q.qid])).length;
          const description = [...new Set(t.questions.map(q => q.subtopic).filter(Boolean))].slice(0, 3).map(topicLabel).join(' · ');
          return <article className="topic-tile" key={t.key}><div className="topic-tile-head"><span className="esat-topic-module">{moduleLabel(t.paper)}</span><span className="topic-count">{t.questions.length} questions</span></div><h3><button className="topic-open" onClick={() => openTopic(t.key)}>{topicLabel(t.topic)}</button></h3><p className="topic-description">{description || 'Focused practice with worked solutions.'}</p><div className="topic-progress-meta"><span>{done} / {t.questions.length} practised</span><span>{Math.round(done / t.questions.length * 100)}%</span></div><div className="progress-track" role="progressbar" aria-label={`${moduleLabel(t.paper)} ${topicLabel(t.topic)} practised`} aria-valuemin={0} aria-valuemax={t.questions.length} aria-valuenow={done}><span style={{ width: `${done / t.questions.length * 100}%` }} /></div><div className="topic-tile-foot"><button className="topic-open" onClick={() => openTopic(t.key)}>Open topic</button></div></article>;
        })}</div>{!topics.length && <div className="esat-empty">No questions are available for this module yet. Choose another module.</div>}</div> : <>
          {!followup && <>
          <div className="filter-panel" aria-label="Filter questions"><div className="field"><label htmlFor="esat-topic">Topic</label><select id="esat-topic" value={filters.topic} onChange={e => changeFilters({ topic: e.target.value, subtopic: 'all' })}><option value="all">All topics</option>{topics.map(t => <option key={t.key} value={t.key}>{filters.module === 'all' ? `${moduleLabel(t.paper)} · ` : ''}{topicLabel(t.topic)}</option>)}</select></div><div className="field"><label htmlFor="esat-subtopic">Subtopic</label><select id="esat-subtopic" value={filters.subtopic} onChange={e => changeFilters({ subtopic: e.target.value })}><option value="all">All subtopics</option>{subtopics.map(s => <option key={s} value={s}>{topicLabel(s)}</option>)}</select></div><div className="field"><label htmlFor="esat-level">Difficulty</label><select id="esat-level" value={filters.difficulty} onChange={e => changeFilters({ difficulty: e.target.value })}><option value="all">All levels</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>Level {n}</option>)}</select></div><div className="field"><label htmlFor="esat-progress">Progress</label><select id="esat-progress" value={filters.status} onChange={e => changeFilters({ status: e.target.value })}>{[['all', 'All questions'], ['unattempted', 'Not attempted'], ['attempted', 'Attempted'], ['correct', 'Correct'], ['review', 'Needs review'], ['saved', 'Saved']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="field"><label htmlFor="esat-search">Search</label><input id="esat-search" type="search" placeholder="Topic, skill or question ID" value={filters.search} onChange={e => changeFilters({ search: e.target.value })} /></div></div>
          <div className="results-bar"><span>{filtered.length ? `${safePage * PAGE_SIZE + 1}–${Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} of ${filtered.length} questions` : 'No matching questions'}</span><div className="esat-sort"><label htmlFor="esat-sort">Order</label><select id="esat-sort" value={sort} onChange={e => { setSort(e.target.value); setPage(0); if (e.target.value === 'random') setShuffle(Object.fromEntries(questions.map(q => [q.qid, Math.random()]))); }}><option value="difficulty">Easiest to hardest</option><option value="random">Random order</option></select><button className="text-link" onClick={() => { changeFilters({ ...initialFilters, module: filters.module, topic: filters.topic }); setSort('difficulty'); }}>Clear filters</button></div></div>
          </>}
          {visible.map((q,i) => <QuestionCard key={`${viewer}:${followup?.previous.get(q.qid) || ""}:${q.qid}`} next={session.next(safePage * PAGE_SIZE + i, filtered, browse)} q={q} progress={progress[q.qid]} getDetail={getDetail} save={save} showSolution={q => void showSolution(q)} showStudio={setStudioQ} reportQuestion={reportQuestion} clock={clock(q)} timerVisible={timerVisible} toggleTimer={toggleTimer} />)}
          {followup && checkedCount === followup.questions.length && <div id="esat-set-results" tabIndex={-1} className="practice-results">
            {followup.kind === 'mock'
              ? <MockSetComplete exam="esat" correct={correctInSet} />
              : <div className="practice-launch">
                <div><h2 role="status">{correctInSet} of {checkedCount} correct</h2><p>Practice complete</p></div>
                <div className="practice-choices">
                  {correctInSet < checkedCount && <button className="btn primary" onClick={() => session.goTo(followup.questions.findIndex(q => progress[q.qid]?.status !== 'correct'), followup.questions)}>Review mistakes</button>}
                  <button className={correctInSet === checkedCount ? 'btn primary' : 'text-link'} onClick={() => launch()}>Start another set</button>
                </div>
              </div>}
          </div>}
          {!filtered.length && <div className="esat-empty"><h2>No questions match these filters</h2><p>Try another difficulty, progress status or search term.</p><button className="btn" onClick={() => openTopic()}>Show all questions in this module</button></div>}
          {filtered.length > PAGE_SIZE && <nav className="bank-pagination" aria-label="Question pages"><button className="btn" disabled={safePage === 0} onClick={() => { setPage(safePage - 1); heading.current?.scrollIntoView(); heading.current?.focus(); }}>Previous</button><span>Page {safePage + 1} of {Math.ceil(filtered.length / PAGE_SIZE)}</span><button className="btn" disabled={(safePage + 1) * PAGE_SIZE >= filtered.length} onClick={() => { setPage(safePage + 1); heading.current?.scrollIntoView(); heading.current?.focus(); }}>Next</button></nav>}
        </>}
        <footer className="esat-footer"><p>Practise the modules required for your chosen course. Difficulty levels describe this question bank.</p><a href="/esat?section=resources">Formula sheets and ESAT resources</a></footer>
      </section>}
    </main>
    <StudioDialog key={viewer} viewer={viewer} question={studioQ} onClose={() => setStudioQ(undefined)} />
    <dialog ref={reportDialog} className="qb-modal esat-report-dialog" aria-labelledby="esat-report-title" onClose={() => { reportGeneration.current++; reportRequestId.current = crypto.randomUUID(); window.dispatchEvent(new Event('ts-bank-focus')); }}>
      <header><h2 id="esat-report-title">Report a question</h2><button className="icon-btn" aria-label="Close report" onClick={() => reportDialog.current?.close()}><X className="icon" /></button></header>
      <p>{report ? `Question ${report.question.display_order} · ${moduleLabel(report.question.paper)} · ${topicLabel(report.question.topic)}` : ''}</p>
      <form onSubmit={event => void submitReport(event)}><label htmlFor="esat-report-comment">What needs correcting?</label><textarea id="esat-report-comment" required minLength={5} maxLength={4000} rows={5} autoFocus value={reportComment} onChange={event => setReportComment(event.target.value)} disabled={reportSending} /><button className="btn primary" disabled={reportSending || !reportComment.trim()}>{reportSending ? 'Submitting…' : 'Submit report'}</button><p role="status">{reportStatus}</p></form>
    </dialog>
    <dialog ref={dialog} className="qb-modal solution-modal esat-solution" aria-labelledby="esat-solution-title" onClose={() => { generation.current++; window.dispatchEvent(new Event('ts-bank-focus')); }}><header className="solution-modal-header"><div><h2 id="esat-solution-title">Worked solution</h2><p>{solutionQ ? `${moduleLabel(solutionQ.paper)} · ${topicLabel(solutionQ.topic)}` : ''}</p></div><button className="icon-btn" aria-label="Close solution" onClick={() => dialog.current?.close()}><X className="icon" /></button></header>{solution ? <Solution key={solution.qid} q={solution} /> : <div className="bank-modal-loading" role="status">{solutionError || 'Loading the solution…'}{solutionError && solutionQ && <button className="btn" onClick={() => void showSolution(solutionQ)}>Retry solution</button>}</div>}</dialog>
  </div>;
}
