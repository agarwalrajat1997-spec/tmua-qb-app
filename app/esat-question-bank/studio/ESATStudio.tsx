'use client';

import { useEffect, useState } from 'react';
import { moduleLabel, topicLabel } from '@/lib/esat-bank';
import { MathHtml } from '@/src/tmua-studio/components/MathHtml';
import { NotebookWorkspace } from '@/src/tmua-studio/components/NotebookWorkspace';
import { acceptStudioViewer, studioRead } from '@/src/tmua-studio/lib/api';
import { resumeCloudSync } from '@/src/tmua-studio/lib/cloud-storage';
import { studentErrorMessage } from '@/src/tmua-studio/lib/student-content';
import { questionKey, type Question } from '@/src/tmua-studio/types';
import { QuestionContent, OptionHeadings, type QuestionBody } from '../QuestionContent';

type Selection = { viewerId: string; qid: string; contentVersion: string; number: number };
type Loaded = { viewerId: string; question: Question & QuestionBody; configured: boolean };

export default function ESATStudio() {
  const [selection, setSelection] = useState<Selection>();
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (window.parent === window) return;
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      const data = event.data;
      if (data?.type === 'ts-esat-studio-hide') setSelection(undefined);
      if (data?.type === 'ts-esat-studio-open' && typeof data.qid === 'string' && data.qid &&
          typeof data.contentVersion === 'string' && data.contentVersion &&
          typeof data.viewerId === 'string' && data.viewerId && Number.isInteger(data.number)) {
        setSelection(data);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented ||
          document.querySelector('dialog[open], [role="dialog"], .feedback-detail')) return;
      event.preventDefault();
      window.parent.postMessage({ type: 'ts-esat-studio-close' }, location.origin);
    };
    const connection = () => setOnline(navigator.onLine);
    connection();
    window.addEventListener('message', receive);
    window.addEventListener('keydown', escape);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    window.parent.postMessage({ type: 'ts-esat-studio-ready' }, location.origin);
    return () => {
      window.removeEventListener('message', receive);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
    };
  }, []);

  return <main className="studio-embed esat-studio">
    {selection
      ? <QuestionWorkspace key={JSON.stringify(selection)} selection={selection} online={online} />
      : <div className="studio-embed-empty"><a href="/esat-question-bank">Open AI feedback from the ESAT Question Bank</a></div>}
  </main>;
}

function QuestionWorkspace({ selection, online }: { selection: Selection; online: boolean }) {
  const [loaded, setLoaded] = useState<Loaded>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [saveStatus, setSaveStatus] = useState('');
  const { qid, contentVersion, viewerId } = selection;
  useEffect(() => {
    let active = true;
    void studioRead<Loaded>('question', { qid, contentVersion, expectedUserId: viewerId }).then(data => {
      if (!active) return;
      if (data.viewerId !== viewerId) throw Error('Your account changed. Reload the question bank to continue.');
      if (data.question.exam !== 'esat' || data.question.qid !== qid || data.question.content_version !== contentVersion) {
        throw Error('This question changed. Reload the question bank to open its latest version.');
      }
      acceptStudioViewer(data.viewerId);
      setLoaded(data);
      void resumeCloudSync().catch(() => { /* Individual pads also restore when opened. */ });
    }).catch(reason => { if (active) setError(studentErrorMessage(reason)); });
    return () => { active = false; };
  }, [viewerId, qid, contentVersion, retry]);

  if (error) return <div className="studio-embed-empty" role="alert">
    <p>{error}</p>
    <button className="secondary" onClick={() => { setError(''); setRetry(n => n + 1); }}>Try again</button>
  </div>;
  if (!loaded) return <div className="studio-embed-empty" role="status">Opening your question and saved working…</div>;

  const { question, configured } = loaded;
  const scope = `user:${viewerId}:practice:${questionKey(question)}`;
  return <>
    {!online ? <div className="studio-embed-notice" role="status">Offline · You can keep writing on this device.</div>
      : !configured && <div className="studio-embed-notice" role="status">AI feedback is temporarily unavailable. You can keep working and submit later.</div>}
    <div className="workbench">
      <section className="question-panel" aria-label="Question">
        <div className="question-content" tabIndex={0}>
          <div className="question-meta"><span className="tag">{moduleLabel(question.paper)}</span> Level {question.difficulty}</div>
          <p className="studio-topic">{topicLabel(question.topic)}</p>
          <h1>Question {selection.number}</h1>
          <QuestionContent q={question} />
          <OptionHeadings q={question} />
          <div className="options" role="list" aria-label="Answer choices">
            {question.options.map(option => <div key={option.label} className="answer-option" role="listitem">
              <span className="option-letter">{option.label}</span><MathHtml html={option.html} />
            </div>)}
          </div>
        </div>
      </section>
      <section className="writing-panel" aria-label="Your working">
        <div className="writing-heading">
          <div><span className="small-dot" /><strong>Your working</strong></div>
          <small>{saveStatus}</small>
        </div>
        <NotebookWorkspace scope={scope} question={question} isMock={false} readOnly={false}
          online={online} aiReady={configured} onStatus={setSaveStatus}
          onConnect={() => setSaveStatus('AI feedback is temporarily unavailable.')} onReviewComplete={feedback => { if (feedback) setSaveStatus('Feedback ready'); }} />
      </section>
    </div>
  </>;
}
