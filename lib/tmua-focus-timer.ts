export const FOCUS_DELAY_MS = 4_000;

/** Session-only clock. A fresh, uninterrupted dwell is required on every return. */
export class QuestionFocusTimer {
  private elapsed = 0;
  private focusedAt: number | null = null;

  focus(now: number) {
    if (this.focusedAt === null) this.focusedAt = now;
  }

  pause(now: number) {
    this.elapsed = this.read(now).elapsedMs;
    this.focusedAt = null;
  }

  reset() {
    this.elapsed = 0;
    this.focusedAt = null;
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
