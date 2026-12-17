import type { Programme } from "../app/_components/tour/steps";

// Only student pages take the introductory detour. The dashboard, staff tools,
// public solutions and assets (including the diagrams) are not entry points.
export function tourEntry(path: string): { exam: Programme; section: "bank" | "practice" } | null {
  const bank = /^\/(tmua|esat)-question-bank(?:\/index(?:_diff45_only)?\.html|\/)?$/.exec(path);
  if (bank) return { exam: bank[1] === "esat" ? "esat" : "tmua", section: "bank" };
  const paper = /^\/(esat-)?practice-tests\/(?:index\.html|tests\/.+\.html|papers\/.+\.pdf)$/i.exec(path);
  if (paper) return { exam: paper[1] ? "esat" : "tmua", section: "practice" };
  return null;
}

export function returnAfterTour(exam: Programme, search: string, hash = "") {
  const path = new URLSearchParams(search).get("afterTour");
  if (!path?.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f]/.test(path)) return null;
  const target = new URL(path, "https://portal.invalid");
  if (target.origin !== "https://portal.invalid" || tourEntry(target.pathname)?.exam !== exam) return null;
  return target.pathname + target.search + (target.hash || (hash.startsWith("#") ? hash : ""));
}
