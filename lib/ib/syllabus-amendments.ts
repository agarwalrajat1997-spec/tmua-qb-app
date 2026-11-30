import type { IbQuestion } from "./question";
import amendments from "@/content/ib/subtopic-amendments.json";

type SubtopicAmendment = { previousSubtopic: string; previousSyllabusCode: string; subtopic?: string; syllabusCode?: string; level?: string; reason: string };
const subtopicAmendments: Record<string, SubtopicAmendment> = amendments;

/** Only for resolving pre-correction bookmarks; never displayed as the current tag. */
export function originalIbTaxonomy(question: { id?: string; subtopic: string; syllabusCode?: string }) {
  const amendment = question.id ? subtopicAmendments[question.id] : undefined;
  return amendment ? { ...question, subtopic: amendment.previousSubtopic, syllabusCode: amendment.previousSyllabusCode } : question;
}

export function ibSubtopicAliases(question: { id?: string; subtopic: string }) {
  return [...new Set([question.subtopic, originalIbTaxonomy(question).subtopic])];
}

// Reverse regression, formal independence and integration by inspection.
const revisedCodes: Record<string,string> = {"ib-aa-sp-008":"4.10","ib-aa-sp-021":"4.11","ib-aa-c2-017":"5.10"};
/** Correct publication metadata without rewriting the separately frozen author/reviewer evidence. */
export function applySyllabusAmendments(q: IbQuestion): IbQuestion {
  const amendment = subtopicAmendments[q.id];
  if (amendment) {
    q = { ...q, ...(amendment.subtopic ? { subtopic: amendment.subtopic } : {}), ...(amendment.syllabusCode ? { syllabusCode: amendment.syllabusCode } : {}) };
    if (amendment.level === "ahl" && q.subject === "math-aa-hl") q = { ...q, level: "ahl" };
  }
  if (q.subject === "math-aa-hl" && revisedCodes[q.id]) return {...q, syllabusCode:revisedCodes[q.id]};
  if (q.id === "ib-aihl-na-702" && q.subject === "math-ai-hl" && q.syllabusCode === "1.11") {
    // The limiting sum of the annually planted cohorts uses AHL 1.11.
    return { ...q, level: "ahl" };
  }
  return q;
}
