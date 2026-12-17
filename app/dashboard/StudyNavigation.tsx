"use client";

import styles from "./dashboard.module.css";

export type StudySection = "bank" | "practice" | "classes" | "resources";

type Access = Record<Exclude<StudySection, "resources">, boolean>;

// The classic workspace opens the full catalogue when available. Preserve
// explicit destinations, including bank-only trials and return links.
export function initialSection(search: string, access: Access): StudySection {
  const section = new URLSearchParams(search).get("section");
  if (section === "resources") return section;
  if ((section === "classes" || section === "practice" || section === "bank") && access[section]) return section;
  return access.practice ? "practice" : access.bank ? "bank" : "classes";
}

const labels = {
  bank: ["Question Bank", "Bank"],
  practice: ["Practice Tests", "Tests"],
  classes: ["Classes", "Classes"],
  resources: ["Resources", "Resources"],
};

export function StudyNavigation({ exam, active, access, onSelect }: {
  exam: "TMUA" | "ESAT";
  active: StudySection;
  access: Access;
  onSelect: (next: StudySection) => void;
}) {
  const sections: StudySection[] = exam === "TMUA"
    ? ["bank", "practice", "classes", "resources"]
    : ["practice", "bank", "classes", "resources"];

  function choose(section: StudySection) {
    onSelect(section);
    const url = new URL(window.location.href);
    if (exam === "TMUA") url.searchParams.set("view", "tmua");
    url.searchParams.set("section", section);
    window.history.replaceState(window.history.state, "", url);
    window.scrollTo(0, 0);
  }

  return (
    <nav aria-label={exam + " portal"}>
      <div className={styles.sideTitle}>Your {exam}<br />Workspace</div>
      {exam === "ESAT" && <div className={styles.sideSub}>Practice tests + question bank + live classes.</div>}
      <ul className={styles.nav}>
        {sections.map((id, index) => {
          const locked = id !== "resources" && !access[id];
          const [label, shortLabel] = labels[id];
          return (
            <li key={id} className={id === "resources" ? styles.resourcesTab : undefined}>
              <button
                type="button" disabled={locked} aria-label={label}
                title={locked ? label + " is not included in your access" : label}
                aria-current={active === id ? "page" : undefined}
                className={`${styles.navBtn} ${active === id ? styles.navBtnOn : ""}`}
                onClick={() => choose(id)}
              >
                <span aria-hidden="true" className={styles.step}>{id === "resources" ? "📁" : index + 1}</span>
                <span className={styles.navLabel}>{label}</span>
                <span className={styles.shortLabel}>{shortLabel}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
