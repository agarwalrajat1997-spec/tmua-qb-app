import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ESATQuestion } from '@/lib/esat-bank';

export function StudioDialog({ viewer, question, onClose }: {
  viewer: string; question?: ESATQuestion; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || !frame.current || event.source !== frame.current.contentWindow) return;
      if (event.data?.type === 'ts-esat-studio-ready') setReady(true);
      if (event.data?.type === 'ts-esat-studio-close') dialog.current?.close();
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  useEffect(() => {
    if (!question) return;
    if (!dialog.current?.open) {
      dialog.current?.showModal();
      window.dispatchEvent(new Event('ts-bank-focus'));
    }
    if (ready) frame.current?.contentWindow?.postMessage({
      type: 'ts-esat-studio-open', viewerId: viewer, qid: question.qid,
      contentVersion: String(question.content_version || 1), number: question.display_order,
    }, location.origin);
  }, [question, viewer, ready]);

  // Keep the notebook queue alive while a review completes. Unmount just the
  // visible pad on close so the QR session is cancelled and pending edits save.
  return <dialog ref={dialog} className="qb-modal studio-modal" aria-labelledby="esat-studio-title"
    onClose={() => {
      frame.current?.contentWindow?.postMessage({ type: 'ts-esat-studio-hide' }, location.origin);
      onClose();
      window.dispatchEvent(new Event('ts-bank-focus'));
    }}>
    <header className="solution-modal-header">
      <div>
        <h2 id="esat-studio-title">ESAT · AI feedback</h2>
        <p>Write or type your steps. Select Add photo for device or QR upload.</p>
      </div>
      <button className="icon-btn" aria-label="Close AI feedback" onClick={() => dialog.current?.close()}>
        <X className="icon" />
      </button>
    </header>
    {(question || ready) && <iframe ref={frame} src="/esat-question-bank/studio" title="ESAT working and AI feedback" />}
  </dialog>;
}
