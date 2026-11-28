export const FOCUS_DELAY_MS = 4_000;

type TimerStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function questionTimerKey(viewerId: string, qid: string, version: string) {
  return `ts-tmua-focus-time:v1:${JSON.stringify([viewerId, qid, version])}`;
}

export function timerVisibilityKey(viewerId: string) {
  return `ts-tmua-timer-visible:v1:${viewerId}`;
}

/** Persist elapsed time only; time spent away never counts towards a question. */
export class QuestionFocusTimer {
  private elapsed = 0;
  private focusedAt: number | null = null;
  private storage?: TimerStorage;
  private storageKey?: string;
  private savedElapsed = 0;

  constructor(storageKey?: string, storage?: TimerStorage) {
    this.storageKey = storageKey;
    if (!storageKey) return;
    try {
      this.storage = storage ?? (typeof window === 'undefined' ? undefined : window.localStorage);
      const saved = Number(this.storage?.getItem(storageKey));
      if (Number.isSafeInteger(saved) && saved >= 0) this.elapsed = saved;
      this.savedElapsed = this.elapsed;
    } catch { /* Blocked storage keeps the in-memory timer usable. */ }
  }

  focus(now: number) {
    if (this.focusedAt === null) this.focusedAt = now;
  }

  pause(now: number) {
    this.elapsed = this.read(now).elapsedMs;
    this.focusedAt = null;
    this.checkpoint(now);
  }

  checkpoint(now: number) {
    const elapsed = Math.floor(this.read(now).elapsedMs);
    if (!this.storageKey || !this.storage || elapsed === this.savedElapsed) return;
    try {
      this.storage.setItem(this.storageKey, String(elapsed));
      this.savedElapsed = elapsed;
    } catch { /* Full/private storage must not interrupt practice. */ }
  }

  reset() {
    this.elapsed = 0;
    this.focusedAt = null;
    this.checkpoint(0);
  }

  read(now: number) {
    const dwell = this.focusedAt === null ? 0 : Math.max(0, now - this.focusedAt);
    return {
      elapsedMs: this.elapsed + Math.max(0, dwell - FOCUS_DELAY_MS),
      phase: this.focusedAt === null ? 'paused' : dwell < FOCUS_DELAY_MS ? 'waiting' : 'running',
      remainingSeconds: Math.ceil(Math.max(0, FOCUS_DELAY_MS - dwell) / 1_000),
    } as const;
  }
}

export function formatQuestionTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1_000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Pick one card by unobscured viewport area; keep the incumbent on exact ties. */
export function focusedQuestion<T extends { top: number; bottom: number }>(
  cards: T[], viewportTop: number, viewportBottom: number, previous?: T,
) {
  let current: T | undefined;
  let most = 0;
  for (const card of cards) {
    const shown = Math.max(0, Math.min(viewportBottom, card.bottom) - Math.max(viewportTop, card.top));
    if (shown > most || (shown > 0 && shown === most && card === previous)) {
      most = shown;
      current = card;
    }
  }
  return current;
}
