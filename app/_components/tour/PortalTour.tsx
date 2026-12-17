"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { tourSteps, type Programme } from "./steps";
import { needsTour, skipTour } from "./progress";
import { returnAfterTour } from "../../../lib/portal-tour-entry";
import Spotlight from "./Spotlight";
import TourDemo from "./TourDemo";

type Visit = {
  scope: string;
  phase: "active" | "saving" | "ready" | "failed" | "retrySave";
  index: number;
  top: number;
};

export function usePortalTour(exam: Programme, viewer: string, bank: boolean, practice: boolean) {
  const scope = viewer && (bank || practice) ? `${exam}:${viewer}:${bank}:${practice}` : "";
  const [visit, setVisit] = useState<Visit>();
  const [attempt, setAttempt] = useState(0);
  const lifetime = useRef<AbortController | null>(null);
  const saving = useRef(false);

  useEffect(() => {
    if (!scope) {
      setVisit(undefined);
      return;
    }
    const controller = new AbortController();
    lifetime.current = controller;
    saving.current = false;
    const { signal } = controller;
    const initial = { scope, index: 0, top: window.scrollY };
    void needsTour(exam, viewer, signal).then(required => {
      if (signal.aborted) return;
      // A different tab may have dismissed the tour during a direct-link redirect.
      const back = returnAfterTour(exam, window.location.search, window.location.hash);
      if (!required && back) {
        window.location.replace(back);
        return;
      }
      setVisit({ ...initial, phase: required ? "active" : "ready" });
    }).catch(() => {
      if (!signal.aborted) setVisit({ ...initial, phase: "failed" });
    });
    return () => controller.abort();
  }, [exam, viewer, scope, attempt]);

  const own = scope && visit?.scope === scope ? visit : undefined;
  const steps = tourSteps(exam, bank, practice);
  const index = own && own.phase !== "ready" && own.phase !== "failed" ? own.index : -1;
  const current = steps[index];

  function goTo(next: number) {
    if (!own || saving.current || !steps[next]) return;
    setVisit({ ...own, index: next, phase: "active" });
  }

  async function dismiss() {
    const signal = lifetime.current?.signal;
    if (!own || !current || !signal || signal.aborted || saving.current) return;
    saving.current = true;
    setVisit({ ...own, phase: "saving" });
    try {
      await skipTour(exam, viewer);
      if (signal.aborted) return;
      const back = returnAfterTour(exam, window.location.search, window.location.hash);
      if (back) {
        window.location.replace(back);
        return;
      }
      setVisit({ ...own, phase: "ready" });
      requestAnimationFrame(() => {
        if (!signal.aborted) window.scrollTo({ top: own.top, behavior: "instant" });
      });
    } catch {
      if (!signal.aborted) setVisit({ ...own, phase: "retrySave" });
    } finally {
      if (!signal.aborted) saving.current = false;
    }
  }

  return {
    pending: !!scope && !own,
    error: own?.phase === "failed",
    retry: () => { setVisit(undefined); setAttempt(n => n + 1); },
    section: current?.section,
    demo: current?.scene ? <TourDemo exam={exam} scene={current.scene} /> : null,
    overlay: current ? <Spotlight exam={exam} step={index + 1} total={steps.length}
      title={current.title} target={current.target} text={current.text}
      saving={own?.phase === "saving"} saveError={own?.phase === "retrySave"}
      onSkip={dismiss}
      onBack={index > 0 ? () => goTo(index - 1) : undefined}
      onNext={index < steps.length - 1 ? () => goTo(index + 1) : undefined} /> : null,
  };
}

// Direct bank links are routed through the dashboard by the access proxy.
export function BankEntry({ children }: { exam: Programme; children: ReactNode }) {
  return children;
}
