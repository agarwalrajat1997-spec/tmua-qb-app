"use client";
import { useState, type ReactNode } from "react";
import { tourSteps, type Programme } from "./steps";
import Spotlight from "./Spotlight";
import TourDemo from "./TourDemo";

export function usePortalTour(exam: Programme, viewer: string, bank: boolean, practice: boolean) {
  const enabled = !!viewer && (bank || practice);
  const [tour, setTour] = useState<{ exam: Programme; viewer: string; index: number; top: number }>();
  const steps = tourSteps(exam, bank, practice);
  const index = enabled && tour?.exam === exam && tour.viewer === viewer ? tour.index : -1;
  const current = steps[index];
  const last = index === steps.length - 1;

  function start() {
    setTour({ exam, viewer, index: 0, top: window.scrollY });
  }

  function goTo(index: number) {
    setTour(previous => previous && { ...previous, index });
  }

  function finish() {
    setTour(undefined);
    // Dismiss the preview without navigating away from the student's original tab.
    if (tour) requestAnimationFrame(() => window.scrollTo({ top: tour.top, behavior: "instant" }));
  }

  return {
    start: enabled ? start : undefined,
    section: current?.section,
    demo: current?.scene ? <TourDemo exam={exam} scene={current.scene} /> : null,
    overlay: current ? <Spotlight exam={exam} step={index + 1} total={steps.length}
      title={current.title} target={current.target} text={current.text}
      onSkip={finish}
      onBack={index > 0 ? () => goTo(index - 1) : undefined}
      nextLabel={last ? "Finish" : "Next"}
      onNext={last ? finish : () => goTo(index + 1)} /> : null,
  };
}

// Direct links open immediately. Tours are available on demand in the dashboard.
export function BankEntry({ children }: { exam: Programme; children: ReactNode }) {
  return children;
}
