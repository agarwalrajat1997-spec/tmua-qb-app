import definitions from "@/content/ib/topic-groups.json";
import legacyDefinitions from "@/content/ib/topic-groups-legacy.json";
import { ibSyllabusSubtopics, type IbSubject, type IbCourseLevel } from "./catalog";
import { originalIbTaxonomy } from "./syllabus-amendments";

type SubtopicCodes = { subtopic: string; syllabusCodes: string[] };
type GroupDefinition = { id: string; title: string; subtopics?: string[]; syllabusCodes?: string[]; subtopicCodes?: SubtopicCodes[] };
type TopicQuestion = { id?: string; subtopic: string; syllabusCode?: string };
export type IbTopicGroup = { id: string; title: string; subtopics: string[]; syllabusCodes: string[]; subtopicCodes?: SubtopicCodes[]; legacy?: boolean; count: number };
const taxonomy: Record<string, GroupDefinition[]> = definitions;
const legacyTaxonomy: Record<string, GroupDefinition[]> = legacyDefinitions;

export function questionInTopicGroup(question: TopicQuestion, group: Pick<IbTopicGroup, "subtopics" | "syllabusCodes" | "subtopicCodes" | "legacy">) {
  const q = group.legacy ? originalIbTaxonomy(question) : question;
  return group.subtopics.includes(q.subtopic) || (!!q.syllabusCode && group.syllabusCodes.includes(q.syllabusCode))
    || !!group.subtopicCodes?.some(rule => rule.subtopic === q.subtopic && rule.syllabusCodes.includes(q.syllabusCode ?? ""));
}

/** Old category URLs retain their original question set, without cluttering the current menu. */
export function ibLegacyTopicGroups(collectionId: string, questions: TopicQuestion[], course: IbCourseLevel = "hl"): IbTopicGroup[] {
  return (legacyTaxonomy[`${collectionId}:${course}`] ?? legacyTaxonomy[collectionId] ?? []).map(definition => {
    const group = { ...definition, subtopics: definition.subtopics ?? [], syllabusCodes: definition.syllabusCodes ?? [], legacy: true, count: 0 };
    return { ...group, count: questions.filter(q => questionInTopicGroup(q, group)).length };
  });
}

/** Explicit subject-specific categories, including conditional aliases for broad imported labels. */
export function ibTopicGroups(collection: { id: string; subject: IbSubject; topicId: string }, questions: TopicQuestion[], course: IbCourseLevel = "hl"): IbTopicGroup[] {
  const syllabus = ibSyllabusSubtopics(collection.subject, collection.topicId, course);
  const availableCodes = new Set(syllabus.map(topic => topic.code));
  const availableSubtopics = new Set(questions.map(question => question.subtopic));
  const groups = (taxonomy[`${collection.id}:${course}`] ?? taxonomy[collection.id] ?? []).flatMap(definition => {
    const syllabusCodes = (definition.syllabusCodes ?? []).filter(code => availableCodes.has(code));
    const subtopics = (definition.subtopics ?? []).filter(title => availableSubtopics.has(title));
    const subtopicCodes = definition.subtopicCodes?.filter(rule => questions.some(q => q.subtopic === rule.subtopic && !!q.syllabusCode && rule.syllabusCodes.includes(q.syllabusCode)));
    if (!syllabusCodes.length && !subtopics.length && !subtopicCodes?.length) return [];
    const group = { id: definition.id, title: definition.title, syllabusCodes, subtopics, ...(subtopicCodes?.length ? { subtopicCodes } : {}), count: 0 };
    group.count = questions.filter(question => questionInTopicGroup(question, group)).length;
    return [group];
  });
  // Newly added content remains discoverable until its curated category is assigned.
  const coveredCodes = new Set(groups.flatMap(group => group.syllabusCodes));
  if (syllabus.length) {
    for (const topic of syllabus.filter(topic => !coveredCodes.has(topic.code))) {
      groups.push({ id: "syllabus:" + topic.code, title: topic.title, syllabusCodes: [topic.code], subtopics: [], count: questions.filter(q => q.syllabusCode === topic.code).length });
    }
  } else {
    const unmatched = questions.filter(q => !groups.some(group => questionInTopicGroup(q, group)));
    for (const subtopic of [...new Set(unmatched.map(q => q.subtopic))].sort()) {
      const items = unmatched.filter(q => q.subtopic === subtopic);
      const partiallyCovered = questions.some(q => q.subtopic === subtopic && !items.includes(q));
      groups.push({ id: "subtopic:" + subtopic, title: subtopic, subtopics: partiallyCovered ? [] : [subtopic], syllabusCodes: [],
        ...(partiallyCovered ? { subtopicCodes: [{ subtopic, syllabusCodes: [...new Set(items.map(q => q.syllabusCode ?? ""))] }] } : {}), count: items.length });
    }
  }
  return groups;
}
