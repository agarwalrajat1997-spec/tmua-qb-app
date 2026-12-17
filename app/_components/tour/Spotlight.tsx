"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, GraduationCap } from "lucide-react";
import styles from "./Spotlight.module.css";

type Props = {
  target?: string;
  title: string;
  text: string;
  step: number;
  total: number;
  saving: boolean;
  saveError: boolean;
  onNext?: () => void;
  onBack?: () => void;
  onSkip: () => void;
  exam: "tmua" | "esat";
};

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const gap = 20;
const margin = 12;
const pad = 8;

// The dialog is in the browser's top layer. Place both children in its
// coordinate space so the page's stacking contexts cannot cover the tour.
function position(dialog: HTMLDialogElement, card: HTMLElement, subject?: HTMLElement) {
  const width = dialog.clientWidth;
  const height = dialog.clientHeight;
  const { width: w, height: h } = card.getBoundingClientRect();
  const center = { left: (width - w) / 2, top: (height - h) / 2 };
  if (!subject) return { card: center, hole: undefined, side: "", tip: 0 };

  const bar = document.querySelector<HTMLElement>('[data-tour-header], [data-tmua-bank-header], .portal-header, [class*="topbar"]');
  const head = bar && !bar.contains(subject) && /sticky|fixed/.test(getComputedStyle(bar).position)
    ? clamp(bar.getBoundingClientRect().bottom, 0, height / 3) : 0;
  let rect = subject.getBoundingClientRect();
  const sideRoom = width >= 760 && Math.max(rect.left, width - rect.right) >= w + gap + margin + pad;
  const roomBelow = height - h - gap - margin - pad;
  const roomAbove = h + gap + margin + pad;
  const tall = !sideRoom && roomBelow - head - pad < rect.height;

  // Bring a whole target into view when possible. For a tall panel, expose
  // its leading controls and reserve the rest of the screen for navigation.
  const outside = rect.top < head + pad || rect.bottom > height - pad;
  if (outside || (!sideRoom && rect.top < roomAbove && rect.bottom > roomBelow)) {
    const available = (sideRoom ? height : roomBelow) - head - pad * 2;
    // Stacking the card first on short screens can reclaim the sticky
    // header's height. If the page cannot scroll this far, clip below.
    const preferred = tall ? roomAbove + 2 : head + pad + Math.max(6, (available - rect.height) / 2);
    const delta = rect.top - preferred;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
    rect = subject.getBoundingClientRect();
  }

  const left = Math.max(4, rect.left - pad);
  const right = Math.min(width - 4, rect.right + pad);
  let top = Math.max(head + 3, rect.top - pad);
  let bottom = Math.min(height - 4, rect.bottom + pad);
  const x = (left + right) / 2;
  const y = (top + bottom) / 2;
  const centeredX = clamp(x - w / 2, margin, width - w - margin);
  const centeredY = clamp(y - h / 2, margin, height - h - margin);
  let box, side, tip;
  if (sideRoom) {
    const onRight = width - right >= w + gap + margin;
    side = onRight ? "left" : "right";
    box = { left: onRight ? right + gap : left - w - gap, top: centeredY };
    tip = clamp(y - box.top, 26, h - 26);
  } else {
    const above = bottom + gap + h + margin > height && y >= height / 2;
    const cardTop = above ? Math.max(margin, top - gap - h) : Math.min(bottom + gap, height - h - margin);
    box = { left: centeredX, top: cardTop };
    side = above ? "bottom" : "top";
    tip = clamp(x - centeredX, 26, w - 26);
    if (above) top = Math.max(top, cardTop + h + gap);
    else bottom = Math.min(bottom, cardTop - gap);
  }
  if (bottom <= top || right <= left) return { card: center, hole: undefined, side: "", tip: 0 };
  return { card: box, hole: { left, top, width: right - left, height: bottom - top }, side, tip };
}

export default function Spotlight({ target, title, text, step, total, saving, saveError, onNext, onBack, onSkip, exam }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [layout, setLayout] = useState<ReturnType<typeof position>>();

  useLayoutEffect(() => {
    const dialog = modal.current!;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    dialog.showModal();
    window.dispatchEvent(new Event("ts-bank-focus"));
    return () => {
      root.style.overflow = overflow;
      dialog.close();
      window.dispatchEvent(new Event("ts-bank-focus"));
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = modal.current!;
    const card = panel.current!;
    primary.current?.focus({ preventScroll: true });
    card.scrollTop = 0;
    let frame = 0;
    let subject: HTMLElement | undefined;
    // Resolve late-loading tabs and replacement nodes. While a tab loads
    // the centred card remains usable even if the target never appears.
    function measure() {
      const visible = target ? Array.from(document.querySelectorAll<HTMLElement>(target))
        .find(el => el.offsetWidth && el.offsetHeight && getComputedStyle(el).visibility !== "hidden") : undefined;
      if (visible !== subject) {
        if (subject) sizes.unobserve(subject);
        subject = visible;
        if (subject) {
          sizes.observe(subject);
          subject.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        }
      }
      setLayout(position(dialog, card, subject));
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }
    const sizes = new ResizeObserver(schedule);
    sizes.observe(card);
    sizes.observe(dialog);
    sizes.observe(document.body);
    const changes = new MutationObserver(records => {
      if (records.some(record => !dialog.contains(record.target))) schedule();
    });
    if (target) changes.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, true);
    measure();
    return () => {
      sizes.disconnect();
      changes.disconnect();
      window.removeEventListener("scroll", schedule, true);
      cancelAnimationFrame(frame);
    };
  }, [step, target, saveError]);

  useLayoutEffect(() => {
    if (saveError && !saving) panel.current?.querySelector<HTMLButtonElement>("[data-tour-skip]")?.focus();
  }, [saving, saveError]);

  return (
    <dialog ref={modal} data-portal-tour={exam} data-step={step} className={styles.dialog}
      aria-modal="true" aria-labelledby={id} aria-describedby={id + "-text"}
      onCancel={event => { event.preventDefault(); onSkip(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === "Tab") {
          const buttons = panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
          if (!buttons?.length) { event.preventDefault(); return; }
          const first = buttons[0], last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }}>
      {layout?.hole
        ? <div className={styles.hole} data-tour-hole="" aria-hidden="true" style={layout.hole} />
        : <div className={styles.shade} aria-hidden="true" />}
      <div ref={panel} data-tour-card="" className={styles.card} style={layout?.card}>
        {layout?.side && <span aria-hidden="true" className={styles.tip} data-side={layout.side}
          style={["top", "bottom"].includes(layout.side) ? { left: layout.tip } : { top: layout.tip }} />}
        <div aria-live="polite" aria-atomic="true">
          <div className={styles.meta}>
            <span><GraduationCap size={20} aria-hidden="true" />{exam.toUpperCase()} tour</span>
            <span>Step {step} of {total}</span>
          </div>
          <div className={styles.track} aria-hidden="true"><div style={{ width: (step / total * 100) + "%" }} /></div>
          <h2 id={id}>{title}</h2>
          <p id={id + "-text"}>{text}</p>
          {saveError && <p role="alert">We couldn’t save your choice. Check your connection and select Skip tour again.</p>}
        </div>
        <div className={styles.actions} aria-busy={saving}>
          {onBack && <button type="button" data-tour-back="" onClick={onBack} disabled={saving}>
            <ArrowLeft size={17} aria-hidden="true" /> Back
          </button>}
          <button ref={onNext ? undefined : primary} type="button" data-tour-skip=""
            className={onNext ? undefined : styles.primary} disabled={saving} onClick={onSkip}>
            {saving ? "Saving…" : "Skip tour"}
          </button>
          {onNext && <button ref={primary} type="button" className={styles.primary} data-tour-next=""
            onClick={onNext} disabled={saving}>
            Next <ArrowRight size={17} aria-hidden="true" />
          </button>}
        </div>
      </div>
    </dialog>
  );
}
