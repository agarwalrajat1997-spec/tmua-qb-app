import "server-only";
import { moderateChemistry } from "./chemistry-moderation";
import { applySyllabusAmendments } from "./syllabus-amendments";
import { IB_BANK_LOADERS } from "./bank-loaders";
import { collectionForQuestion } from "./content-index";
import { ibQuestionSchema, questionAvailableForCourse, type IbQuestion } from "./question";
import type { IbCourseLevel } from "./catalog";
export { getIbSummary } from "./content-index";

import retiredChemistry from "@/content/ib/chemistry-retired.json";
const retiredIds = new Set(Object.keys(retiredChemistry));

// Correct missing spaces in plain text in the frozen expansion. Leave TeX unchanged.
function chemistryCopy(question: IbQuestion): IbQuestion {
  if (question.subject !== "chemistry") return question;
  const stem = question.stem.replace(/^The following data are constructed for this question\.\s*/, "");
  if (question.number < 701 || question.number > 735) return stem === question.stem ? question : { ...question, stem };
  const clean = (s: string) => s.split("$").map((part,i) => i % 2 ? part :
    part.replace(/\b(contains|has|is|of|are|from|to|at|by|and|gives|with|for|in|the)(?=[0-9A-Z])/g, "$1 ")).join("$");
  return {
    ...question, stem: clean(stem),
    parts: question.parts.map(p => ({...p, prompt: clean(p.prompt)})),
    markScheme: question.markScheme.map(group => ({
      ...group, steps: group.steps.map(step => ({ ...step, text: clean(step.text) }))
    }))
  };
}

type Bank = { hl: IbQuestion[]; sl: IbQuestion[]; byId: Map<string, IbQuestion> };
// Immutable, deployment-bundled content only. No sessions or student data are cached.
const banks = new Map<string, Promise<Bank>>();
const empty: IbQuestion[] = [];
function loadBank(id: string): Promise<Bank> | undefined {
  if (!Object.hasOwn(IB_BANK_LOADERS, id)) return undefined;
  let promise = banks.get(id);
  if (!promise) {
    promise = IB_BANK_LOADERS[id as keyof typeof IB_BANK_LOADERS]().then(module => {
      const all = module.default.map(value => moderateChemistry(chemistryCopy(applySyllabusAmendments(ibQuestionSchema.parse(value)))));
      if (all.some(q => q.collectionId !== id) || new Set(all.map(q => q.id)).size !== all.length) throw new Error("Invalid IB bank identity");
      // Keep old links and attempt reviews resolvable while omitting retired items from practice.
      const published = all.filter(q => q.status === "published");
      const hl = published.filter(q => !retiredIds.has(q.id));
      return { hl, sl: hl.filter(q => questionAvailableForCourse(q, "sl")), byId: new Map(published.map(q => [q.id, q])) };
    }).catch(error => { banks.delete(id); throw error; });
    banks.set(id, promise);
  }
  return promise;
}
export async function getIbQuestions(collectionId?: string, course: IbCourseLevel = "hl"): Promise<IbQuestion[]> {
  if (!collectionId) return (await Promise.all(Object.keys(IB_BANK_LOADERS).map(id => getIbQuestions(id, course)))).flat();
  return (await loadBank(collectionId))?.[course] ?? empty;
}
export async function getIbQuestion(id: string, course: IbCourseLevel = "hl") {
  const collectionId = collectionForQuestion(id);
  if (!collectionId) return undefined;
  const question = (await loadBank(collectionId))?.byId.get(id);
  return question && questionAvailableForCourse(question, course) ? question : undefined;
}
