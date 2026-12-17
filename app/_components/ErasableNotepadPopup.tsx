"use client";

import { count, remember, key } from "@/lib/notepad-dismissals";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "./erasable-notepad-popup.module.css";
import { isTmuaFinalReminderActive } from "@/lib/tmua-final-reminder";
import { isEsatFinalReminderActive } from "@/lib/esat-final-reminder";
import { ERASABLE_NOTEPAD_AMAZON_URL } from "@/lib/erasable-notepad-popup";

const PROMO_IMAGE_URL = "https://media.thrivingscholars.com/products/erasable-notepad/erasable-practice-notepad-kit.png";

const PORTAL_ROUTE_PREFIXES = [
  "/dashboard",
  "/esat",
  "/esat-question-bank",
  "/esat-practice-tests",
  "/tmua-question-bank",
  "/question-bank-tmua",
  "/practice-tests",
  "/classes",
  "/tmua-classes",
  "/group-sessions",
] as const;

// The root layout and the TMUA dashboard router can both mount this component.
// Only one instance should query or open the announcement on a page.
let popupInstanceActive = false;

type Props = {
  /** Mount after the mixed dashboard router has confirmed TMUA access. */
  forcePortal?: boolean;
};

type PopupPayload = {
  show?: boolean;
  dismissed?: boolean;
  dismissals?: number;
  remaining?: number;
};

function matchesPrefix(
  pathname: string,
  prefix: string,
) {
  return (
    pathname === prefix ||
    pathname.startsWith(`${prefix}/`)
  );
}

function isEligiblePortalRoute(pathname: string) {
  if (pathname === "/esat-question-bank/studio" || pathname === "/tmua-question-bank/studio") return false;
  return PORTAL_ROUTE_PREFIXES.some(
    (prefix) => matchesPrefix(pathname, prefix),
  );
}

export default function ErasableNotepadPopup({ forcePortal = false }: Props) {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dismissedThisViewRef = useRef(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const eligibleRoute =
      forcePortal ||
      isEligiblePortalRoute(pathname || "");

    if (!eligibleRoute) {
      setVisible(false);
      return;
    }

    if (count() >= 2) return;
    if (popupInstanceActive) return;
    popupInstanceActive = true;

    let cancelled = false;
    let inFlight = false;
    // Give students an uninterrupted first question. The existing bank event
    // fires only after a checked answer is saved, not for a view or bookmark.
    const esatBank = pathname === "/esat-question-bank" || pathname === "/esat-question-bank/";
    let waitingForAnswer = esatBank;
    if (esatBank) setVisible(false);
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function check() {
      if (
        cancelled ||
        inFlight ||
        dismissedThisViewRef.current ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      if (count() >= 2) { setVisible(false); return; }
      // Exam reminders take priority while they are active. Recheck rather than
      // permanently suppressing this campaign for the current page visit.
      if (isTmuaFinalReminderActive() || isEsatFinalReminderActive()) {
        timer = setTimeout(() => {
          void check();
        }, 30_000);
        return;
      }

      // Do not put a product announcement over another open modal. Keep
      // checking after the higher-priority modal has been closed.
      const otherModal = Array.from(
        document.querySelectorAll("dialog[open], [aria-modal='true'], [data-tour-pending]"),
      ).some((modal) => modal !== dialogRef.current);

      if (otherModal) {
        timer = setTimeout(() => {
          void check();
        }, 1500);
        return;
      }

      inFlight = true;
      let shouldRetry = false;

      try {
        const result = await fetch("/api/student/erasable-notepad-popup", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: AbortSignal.timeout(15_000),
        });

        if (!result.ok) {
          shouldRetry = true;
          return;
        }

        const payload = (await result.json()) as PopupPayload;
        if (document.querySelector("[data-tour-pending], dialog[data-portal-tour][open]")) {
          shouldRetry = true;
          return;
        }
        if (!cancelled && !dismissedThisViewRef.current) {
          const total = remember(payload.dismissals ?? 0);
          setVisible(payload.show === true && total < 2);
        }
      } catch {
        // An optional announcement must never block the portal.
        shouldRetry = true;
      } finally {
        inFlight = false;

        if (
          shouldRetry &&
          !cancelled &&
          !dismissedThisViewRef.current
        ) {
          clearTimeout(timer);
          timer = setTimeout(() => {
            void check();
          }, 30_000);
        }
      }
    }

    function schedule() {
      clearTimeout(timer);
      if (waitingForAnswer || cancelled || dismissedThisViewRef.current) return;

      // Let the dashboard and any higher-priority announcement settle first.
      timer = setTimeout(() => {
        void check();
      }, esatBank ? 12_000 : 1100);
    }

    function afterAnswer() {
      waitingForAnswer = false;
      schedule();
    }
    if (esatBank) window.addEventListener("ts-esat-attempt-saved", afterAnswer, { once: true });

    const sync = (event: StorageEvent) => {
      if (event.key === key && count() >= 2) setVisible(false);
    };
    window.addEventListener("storage", sync);
    schedule();
    window.addEventListener("focus", schedule);
    window.addEventListener("online", schedule);
    document.addEventListener("visibilitychange", schedule);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", sync);
      window.removeEventListener("ts-esat-attempt-saved", afterAnswer);
      popupInstanceActive = false;
      clearTimeout(timer);
      window.removeEventListener("focus", schedule);
      window.removeEventListener("online", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [forcePortal, pathname]);

  useEffect(() => {
    if (!visible) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    return () => {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
    };
  }, [visible]);

  function dismiss() {
    if (dismissedThisViewRef.current) return;
    dismissedThisViewRef.current = true;
    const total = remember(count() + 1);
    setVisible(false);
    // Save immediately in this browser, then mirror the count for signed-in students.
    void fetch("/api/student/erasable-notepad-popup", {
      method: "POST", credentials: "same-origin", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss", total }),
    }).catch(() => {});
  }

  if (!visible) return null;

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="erasable-notepad-popup-title"
      aria-describedby="erasable-notepad-popup-description"
      data-testid="erasable-notepad-popup"
      onCancel={(event) => {
        event.preventDefault();
        void dismiss();
      }}

    >
      <article className={styles.card}>
        <button
          className={styles.close}
          type="button"
          aria-label="Close announcement"
          onClick={() => {
            void dismiss();
          }}

        >
          <span aria-hidden="true">×</span>
        </button>

        <div className={styles.media}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={styles.mainImage}
            src={PROMO_IMAGE_URL}
            alt="Thriving Scholars erasable notepad and marker"
            width={941}
            height={1672}
            loading="eager"
            decoding="async"
          />
        </div>

        <div className={styles.copy}>
          <p className={styles.eyebrow}>
            <span aria-hidden="true" /> Now available on Amazon UK
          </p>

          <h2 id="erasable-notepad-popup-title">
            Erasable practice notepad
          </h2>

          <p id="erasable-notepad-popup-description" className={styles.lead}>
            Practise your TMUA, ESAT or TARA working on reusable grid sheets.
          </p>

          <ul className={styles.features}>
            <li>
              <span aria-hidden="true">✓</span> Six reusable erasable sheets
            </li>
            <li>
              <span aria-hidden="true">✓</span> Staedtler non-permanent marker
            </li>
            <li>
              <span aria-hidden="true">✓</span> Built for calculations and diagrams
            </li>
          </ul>

          <div className={styles.amazonRow}>
            <del>£28.99</del><strong>£19.99</strong>
          </div>

          <a
            className={styles.cta}
            href={ERASABLE_NOTEPAD_AMAZON_URL}
            onClick={dismiss}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Amazon UK
            <span aria-hidden="true">↗</span>
          </a>

          

          <div className={styles.footerRow}>
            <span>Available directly from Amazon UK</span>
            <button
              type="button"
              onClick={() => {
                void dismiss();
              }}

            >
              Not now
            </button>
          </div>
        </div>
      </article>
    </dialog>
  );
}
