"use client";

import styles from "./dashboard.module.css";

export type StudySection = "bank" | "practice" | "classes" | "resources";

type Access = {
  bank: boolean;
  practice: boolean;
  classes: boolean;
};

// Respect direct links. Without one, a student with bank access can start or
// resume practice immediately. A locked section never overrides access.
export function initialSection(search: string, access: Access): StudySection {
  const section = new URLSearchParams(search).get("section");
  if (section === "resources") return section;
  if ((section === "classes" || section === "practice" || section === "bank") && access[section]) return section;
  return access.bank ? "bank" : access.practice ? "practice" : "classes";
}

export function StudyNavigation({ exam, active, access, onSelect }: {
  exam: "TMUA" | "ESAT";
  active: StudySection;
  access: Access;
  onSelect: (next: StudySection) => void;
}) {
  const sections = [
    { id: "bank", label: "Question Bank", short: "Practice" },
    { id: "practice", label: "Practice tests", short: "Tests" },
    { id: "classes", label: "Classes", short: "Classes" },
    { id: "resources", label: "Resources", short: "Resources" },
  ] as const;

  function choose(section: StudySection) {
    onSelect(section);
    // Returning from a test or reloading a deep link should retain the tab.
    const url = new URL(window.location.href);
    if (exam === "TMUA") url.searchParams.set("view", "tmua");
    url.searchParams.set("section", section);
    window.history.replaceState(window.history.state, "", url);
    window.scrollTo(0, 0);
  }

  return (
    <nav className={styles.studyNav} aria-label={exam + " portal"}>
      {sections.map(({ id, label, short }) => (id === "resources" || access[id]) && (
        <button key={id} type="button" onClick={() => choose(id)} aria-current={active === id ? "page" : undefined}>
          <span>{label}</span><span>{short}</span>
        </button>
      ))}
    </nav>
  );
}

export function RecommendedTest({ loading, failed, title, detail, onStart }: {
  loading: boolean;
  failed: boolean;
  title?: string;
  detail: string;
  onStart: () => void;
}) {
  if (loading) return <p role="status" className={styles.muted}>Checking your latest attempts…</p>;
  if (failed) return <p role="status" className={styles.muted}>Attempt history is unavailable. You can still choose a test below.</p>;
  if (!title) return <p className={styles.muted}>All tests complete. Review your attempts or retake a paper below.</p>;

  return (
    <section className={styles.studyNext} data-tour-test="" aria-label="Recommended test">
      <div>
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
      <button type="button" onClick={onStart}>Start recommended test</button>
    </section>
  );
}
