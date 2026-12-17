import psychologyMocks from "@/content/ib/psychology-mocks-2027/catalog.json";
import { applySyllabusAmendments } from "./syllabus-amendments";
import economicsMocks from "@/content/ib/economics-mocks-2022/catalog.json";
import biologyMocks from "@/content/ib/biology-mocks-2025/catalog.json";
import chemistryMocks from "@/content/ib/chemistry-mocks-2025/catalog.json";
import manifest from "@/content/ib/catalog.json";
import physicsMocks from "@/content/ib/physics-mocks-2026/catalog.json";
import mathsMocks from "@/content/ib/aa-mocks-2026/catalog.json";
import aiSlMathsMocks from "@/content/ib/ai-sl-mocks-2026/catalog.json";
import extraAi from "@/content/ib/practice-2027/ai-catalog.json";
import { businessPapers } from "./practice-catalog";
import aiMathsMocks from "@/content/ib/ai-mocks-2026/catalog.json";
import { IB_COURSES, ibIsMathSubject, ibSyllabusSubtopics, ibTopicVisible, ibTopicsForCourse, type IbCourseLevel, type IbSubject, type IbSummary } from "./catalog";
import { IB_COLLECTIONS, questionAvailableForCourse, type IbQuestion } from "./question";
import { ibTopicGroups } from "./topic-groups";

import retiredChemistry from "@/content/ib/chemistry-retired.json";
const retiredIds = new Set(Object.keys(retiredChemistry));

/** Build-time navigation metadata. Never include prompts, diagrams or answers. */
export function buildIbContentIndex(all: IbQuestion[]) {
  if (new Set(all.map(q => q.id)).size !== all.length) throw new Error("Duplicate IB question IDs");
  const published = all.filter(q => q.status === "published").map(applySyllabusAmendments);
  function summary(course: IbCourseLevel): IbSummary {
    const result = {} as IbSummary;
    for (const subject of Object.keys(IB_COURSES) as IbSubject[]) {
      const questions = published.filter(q => q.subject === subject && !retiredIds.has(q.id) && questionAvailableForCourse(q, course));
      result[subject] = {
        questions: questions.length,
        mocks: subject === "business-management" ? businessPapers(course).length : subject === "psychology" ? psychologyMocks.filter(t=>t.course===course && t.status==="published").reduce((sum,t)=>sum+t.papers.filter(p=>p.status==="published").length,0) : subject === "economics" ? economicsMocks.filter(t => t.course === course && t.status === "published").reduce((sum,t) => sum+t.papers.filter(p => p.status === "published").length,0) : subject === "biology" ? biologyMocks.filter(t => t.course === course && t.status === "published").reduce((sum,t) => sum+t.papers.filter(p => p.status === "published").length,0) : subject === "chemistry" ? chemistryMocks.filter(t => t.course === course && t.status === "published").reduce((sum,t) => sum+t.papers.filter(p => p.status === "published").length,0) : subject === "physics-hl" ? physicsMocks.filter(t => t.course === course && t.status === "published").reduce((sum, t) => sum + t.papers.filter(p => p.status === "published").length, 0) : subject === "math-aa-hl" || subject === "math-aa-sl" ? mathsMocks.filter(t => t.course === (subject === "math-aa-sl" ? "sl" : "hl") && t.status === "published").length : subject === "math-ai-sl" ? aiSlMathsMocks.filter(t => t.status === "published").length : subject === "math-ai-hl" ? [...aiMathsMocks,...extraAi].filter(t => t.status === "published").length : (manifest.mockTests as { subject: string; status: string }[]).filter(t => t.subject === subject && t.status === "published").length,
        topics: Object.fromEntries(ibTopicsForCourse(subject, course).map(topic => [topic.id, questions.filter(q => q.topicId === topic.id).length])),
        collections: IB_COLLECTIONS.filter(c => c.subject === subject && ibTopicVisible(subject, c.topicId, course)).map(collection => {
          const items = questions.filter(q => q.collectionId === collection.id);
          return { ...collection, groups: ibTopicGroups(collection, items, course), count: items.length, subtopics: [...new Set(items.map(q => q.subtopic))].sort(),
            ...(!ibIsMathSubject(subject) ? { syllabus: ibSyllabusSubtopics(subject, collection.topicId, course).map(topic => ({ ...topic, count: items.filter(q => q.syllabusCode === topic.code).length })) } : {}) };
        }),
      };
    }
    return result;
  }
  return { questionCollections: Object.fromEntries(published.map(q => [q.id, q.collectionId])), summaries: { sl: summary("sl"), hl: summary("hl") } };
}
