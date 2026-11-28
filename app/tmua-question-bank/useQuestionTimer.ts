'use client';

import { useEffect, useState, type RefObject } from 'react';
import { QuestionFocusTimer } from '@/lib/tmua-focus-timer';

export function useQuestionTimer(container: RefObject<HTMLElement | null>, clock: QuestionFocusTimer, ready: boolean) {
  const [snapshot, setSnapshot] = useState(() => clock.read(performance.now()));

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let lastCheckpoint = performance.now();
    const update = (event?: Event) => {
      clearTimeout(timeout);
      const now = performance.now();
      const active = event?.type !== 'blur' && event?.type !== 'pagehide' && ready &&
        !document.hidden && document.hasFocus() && container.current?.classList.contains('is-in-focus') &&
        !container.current?.closest('.tmua-bank-root')?.querySelector('dialog[open]');
      if (active) clock.focus(now);
      else clock.pause(now);
      if (active && now - lastCheckpoint >= 5000) {
        clock.checkpoint(now);
        lastCheckpoint = now;
      }
      const next = clock.read(now);
      setSnapshot(previous => previous.phase === next.phase && previous.remainingSeconds === next.remainingSeconds &&
        Math.floor(previous.elapsedMs / 1000) === Math.floor(next.elapsedMs / 1000) ? previous : next);
      if (active) timeout = setTimeout(update, 200);
    };
    window.addEventListener('ts-bank-focus', update);
    window.addEventListener('focus', update);
    window.addEventListener('blur', update);
    window.addEventListener('pagehide', update);
    window.addEventListener('pageshow', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      clearTimeout(timeout);
      clock.pause(performance.now());
      window.removeEventListener('ts-bank-focus', update);
      window.removeEventListener('focus', update);
      window.removeEventListener('blur', update);
      window.removeEventListener('pagehide', update);
      window.removeEventListener('pageshow', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [clock, container, ready]);

  return snapshot;
}
