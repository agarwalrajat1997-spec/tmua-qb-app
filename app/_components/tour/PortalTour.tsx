"use client";
import { useEffect, useState, type ReactNode } from "react";
import { firstVisit, claimTour } from "./progress";
import { tourSteps, type Programme } from "./steps";
import Spotlight from "./Spotlight";
import TourDemo from "./TourDemo";
import styles from "./PortalTour.module.css";

export function usePortalTour(exam: Programme, viewer: string, bank: boolean, practice: boolean, finishBank: () => void) {
  const enabled = !!viewer && (bank || practice);
  const [status, setStatus] = useState<{ viewer: string; index: number }>();
  const pending = enabled && status?.viewer !== viewer;
  const steps = tourSteps(exam, bank, practice);
  const index = !enabled || pending ? -1 : status?.index ?? -1;
  const current = steps[index];

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    async function start() {
      const eligible = await firstVisit(exam, viewer);
      if (!active) return;
      const show = eligible && await claimTour(exam, viewer);
      if (active) setStatus({ viewer, index: show ? 0 : -1 });
    }
    void start();
    return () => { active = false; };
  }, [enabled, exam, viewer]);

  function finish() {
    const params = new URLSearchParams(location.search);
    if (bank && params.has("tourBank")) {
      params.delete("tourBank");
      if (exam === "tmua") params.delete("view");
      location.replace(`/${exam}-question-bank${params.size ? "?" + params : ""}`);
      return;
    }
    if (bank && exam === "esat") {
      location.replace("/esat-question-bank");
      return;
    }
    setStatus({ viewer, index: -1 });
    if (bank) finishBank();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const last = index === steps.length - 1;
  const canStart = exam === "esat" && bank && index === 0;
  return {
    pending,
    section: current?.section,
    demo: current?.scene ? <TourDemo exam={exam} scene={current.scene} /> : null,
    overlay: current ? <Spotlight exam={exam} step={index + 1} total={steps.length}
      title={current.title} target={current.target}
      text={canStart
        ? "Choose a module and try a question now, or take a short tour to see how worked solutions and feedback help you practise."
        : current.text}
      onStart={canStart ? finish : undefined}
      onBack={index > 0 ? () => setStatus({ viewer, index: index - 1 }) : undefined}
      nextLabel={last ? (bank ? "Start practising" : "Finish") : index ? "Next" : canStart ? "Take tour" : "Let’s explore"}
      onNext={last ? finish : () => setStatus({ viewer, index: index + 1 })} /> : null,
  };
}

// Do not mount a linked question or start its timer beneath the tour.
export function BankEntry({ exam, children }: { exam: Programme; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void firstVisit(exam).then(show => {
      if (!active) return;
      if (!show) { setReady(true); return; }
      const params = new URLSearchParams(location.search);
      params.set("tourBank", "1");
      if (exam === "tmua") params.set("view", "tmua");
      location.replace((exam === "tmua" ? "/dashboard?" : "/esat?") + params);
    });
    return () => { active = false; };
  }, [exam]);
  return ready ? children : <p role="status" data-tour-pending="" className={styles.loading}>Opening your Question Bank…</p>;
}
