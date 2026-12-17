'use client';

import { useEffect, useRef, useState } from 'react';
import { loadSet, pendingIndex, rememberSet, type PracticeSet } from '@/lib/practice-session';
import './practice-actions.css';

type Item = {
  qid: string; paper: string; topic: string; difficulty: number;
  content_version?: number | string;
};
type Progress = Record<string, { submission_id?: string | null; status?: string | null }>;

export function usePracticeSession<T extends Item>(
  exam: 'tmua' | 'esat', viewer: string, questions: T[], progress: Progress,
  active: boolean, set: PracticeSet<T> | undefined, visible: T[],
  pageSize: number, setPage: (n: number) => void,
) {
  const [recent, setRecent] = useState<PracticeSet<T>>();
  const [target, setTarget] = useState('');
  const currentPage = useRef<PracticeSet<T> | undefined>(undefined);
  const visibleKeys = JSON.stringify(visible.map(q => q.qid));

  useEffect(() => {
    if (viewer && questions.length) setRecent(loadSet(exam, viewer, questions));
  }, [exam, viewer, questions]);

  useEffect(() => {
    if (!active || !viewer) return;
    if (set) {
      rememberSet(exam, viewer, set);
      setRecent(set);
      return;
    }
    // Preserve one full page of the student's chosen questions, in the same order
    // even if their progress filter or a random sort would now yield a different list.
    // Browsing or typing in search alone should not replace an unfinished set.
    currentPage.current = {
      kind: 'page', label: exam.toUpperCase() + ' practice', questions: visible,
      previous: new Map(visible.map(q => [q.qid, progress[q.qid]?.submission_id])),
    };
    // Snapshot once per visible pool, never when an answer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, exam, viewer, set, visibleKeys]);

  function recordAnswer(id: string) {
    const group = set || currentPage.current;
    if (!group || !group.previous.has(id)) return;
    const updated = group.kind === 'page'
      ? { ...group, cursor: (group.questions.findIndex(q => q.qid === id) + 1) % group.questions.length }
      : group;
    rememberSet(exam, viewer, updated);
    setRecent(updated);
  }

  useEffect(() => {
    if (!target || !active) return;
    const card = document.getElementById(target);
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start' });
    setTarget('');
  }, [target, visibleKeys, active]);

  function goTo(index: number, list: T[]) {
    if (!list[index]) return;
    setPage(Math.floor(index / pageSize));
    setTarget('question-' + list[index].qid);
  }

  function next(index: number, list: T[], finish: () => void) {
    const nextIndex = set ? pendingIndex(set, progress, index + 1) : index + 1;
    if (nextIndex >= 0 && list[nextIndex]) {
      return { label: 'Next question', run: () => goTo(nextIndex, list) };
    }
    if (!set) return { label: 'All topics', run: finish };
    const wrong = list.findIndex(q => progress[q.qid]?.status !== 'correct');
    return wrong < 0 || wrong === index
      ? { label: 'View results', run: () => setTarget(exam + '-set-results') }
      : { label: 'Review mistakes', run: () => goTo(wrong, list) };
  }

  const index = recent ? pendingIndex(recent, progress) : -1;
  return { goTo, next, recordAnswer, resume: recent && index >= 0 ? { set: recent, index } : undefined };
}

export function PracticeStart<T extends Item>({ resume, start, subject, changeModule, browse }: {
  resume?: { set: PracticeSet<T>; index: number };
  start: (set?: PracticeSet<T>) => void;
  subject?: string; changeModule?: () => void; browse: () => void;
}) {
  return <div className="practice-launch">
    <div>
      <h1>{resume?.set.label || subject || 'TMUA practice'}</h1>
      <p>{resume
        ? 'Question ' + (resume.index + 1) + ' of ' + resume.set.questions.length
        : subject ? 'Five questions with worked solutions.' : 'Five questions from Paper 1 and Paper 2.'}</p>
    </div>
    <div className="practice-choices">
      <button type="button" className="btn primary" onClick={() => start(resume?.set)}>
        {resume ? 'Continue where you left off' : 'Start 5 questions'}
      </button>
      {changeModule && <button type="button" className="text-link" onClick={changeModule}>Change module</button>}
      <button type="button" className="text-link" onClick={browse}>Browse topics</button>
    </div>
  </div>;
}

export function CheckActions({ correct, busy, disabled, check, solution, retry, next, previous }: {
  correct?: boolean; busy?: boolean; disabled: boolean; check: () => void;
  solution?: () => void; retry: () => void; next: { label: string; run: () => void };
  previous: string;
}) {
  return <div className="check-row practice-actions">
    {correct === undefined
      ? <button className="btn primary" disabled={disabled || busy} onClick={check}>{busy ? 'Checking…' : 'Check answer'}</button>
      : <>
        {correct
          ? <button className="btn primary" onClick={next.run}>{next.label}</button>
          : solution && <button className="btn primary" onClick={solution}>See worked solution</button>}
        <button className={!correct && !solution ? 'btn primary' : 'text-link'} onClick={retry}>Try again</button>
        {!correct && <button className="text-link" onClick={next.run}>{next.label}</button>}
      </>}
    <p className={`check-message ${correct ? 'success' : ''}`} role="status">
      {correct === undefined ? previous : correct ? 'Correct.' : 'Incorrect.'}
    </p>
  </div>;
}
