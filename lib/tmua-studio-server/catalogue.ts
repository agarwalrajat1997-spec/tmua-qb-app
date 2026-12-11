import { canonicalQuestionState } from "../qb/question-identities.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { SourceQuestion } from "./question-reference";
import { canonicalTmuaQuestionTaxonomy } from "../tmua-taxonomy.ts";

export type ReleasedQuestion = SourceQuestion & {
  exam: "tmua"; paper: string; topic: string; subtopic: string; difficulty: number;
  content_version: string; source_sha256: string; app_question_id: string;
  tags?: string[]; skill_search?: string; guide_path?: string; bank_qid?: string;
  answer_verified: boolean; audited?: boolean;
};
const root = join(process.cwd(), "content", "tmua-studio");
const read = <T,>(name: string): T => JSON.parse(readFileSync(join(root, name), "utf8")) as T;
const eligibility = read<{active_audit_ids: string[]; excluded_ids: string[]; bank_aliases: Record<string,string>}>("eligibility.json");
type StudentCopy = {
  promptHtml?: string;
  optionHtml?: Record<string, string>;
  diagramDescription?: string;
  solutionHtml?: string;
  steps?: string[];
  hints?: string[];
};
const studentCopy = read<Record<string, StudentCopy>>("student-copy-20261108.json");
function withStudentCopy(q: ReleasedQuestion): ReleasedQuestion {
  const edit = studentCopy[q.content_version];
  if (!edit) return q;
  const ref = q.audited_reference as Record<string,unknown> | undefined;
  const optionHtml = edit.optionHtml;
  const options = optionHtml && Array.isArray(q.options)
    ? q.options.map(o => ({...o, html: optionHtml[o.label] ?? o.html}))
    : q.options;
  const method = edit.steps?.join(" ");
  return {
    ...q,
    prompt_html: edit.promptHtml ?? q.prompt_html,
    options,
    solution_html: edit.solutionHtml ?? q.solution_html,
    ...(method && ref ? {audited_reference: {...ref, ordinary_method: method, concise_proof: method}} : {}),
  };
}
const originalQuestions = read<ReleasedQuestion[]>("questions.json").map(withStudentCopy);
// Additional reviewed practice is released separately; preserve the original
// question/version archives and all identities referenced by saved progress.
const geometryPractice = read<ReleasedQuestion[]>("geometry-practice-20261130.json").map(withStudentCopy);
const versions = [...read<ReleasedQuestion[]>("versions.json"), ...geometryPractice].map(withStudentCopy);
const guideFiles = read<Record<string,string>>("guide-index.json");
const active = new Set(eligibility.active_audit_ids);
export const canonicalQid = (qid: string) => eligibility.bank_aliases[qid] ?? qid;
type OriginalRelease = {
  previous_version: string;
  question: ReleasedQuestion;
  guide: import("../../src/tmua-studio/lib/audited-content").Guide;
};
const replacements: OriginalRelease[] = JSON.parse(gunzipSync(
  readFileSync(join(root, "originals-20261108.json.gz"))
).toString("utf8"));
const replacementsById = new Map(replacements.map(r => [canonicalQid(r.question.qid), r]));
const guidesByVersion = new Map(replacements.map(r => [r.question.content_version, r.guide]));
const main = originalQuestions.map(old => {
  const release = replacementsById.get(canonicalQid(old.qid));
  if (!release) return old;
  if (release.previous_version !== old.content_version ||
      release.guide.version_id !== release.question.content_version ||
      release.guide.source_sha256 !== release.question.source_sha256 ||
      release.question.app_question_id !== old.app_question_id) throw new Error("TMUA replacement identity mismatch");
  return release.question;
}).concat(geometryPractice);
if (replacementsById.size !== 447 || main.filter(q => guidesByVersion.has(q.content_version)).length !== 447) {
  throw new Error("Incomplete TMUA replacement release");
}
const byCanonical = new Map(main.map(q => [canonicalQid(q.qid), q]));
// Historical paper numbers were reused. Only aliases proved against both
// immutable source banks are eligible; excluded questions remain excluded.
const legacyIds = new Map<string,string[]>();
for (const [alias, qid] of Object.entries(read<Record<string,string>>("legacy-identities.json"))) {
  const canonical = canonicalQid(qid);
  if (!/^PAPER[12]-Q[1-9]\d*$/.test(alias)) throw new Error("Invalid legacy question identity");
  if (byCanonical.has(canonical)) legacyIds.set(canonical, [...(legacyIds.get(canonical) ?? []), alias]);
}
const byVersion = new Map([...versions,...replacements.map(r => r.question)].map(q => [JSON.stringify([canonicalQid(q.qid), q.content_version]), q]));
if (geometryPractice.length !== 15 || main.length !== 2193 || active.size !== 2193 || eligibility.excluded_ids.length !== 22 || byCanonical.size !== main.length || main.some(q => !active.has(q.qid) || (!guideFiles[q.content_version] && !guidesByVersion.has(q.content_version)))) {
  throw new Error("TMUA release completeness validation failed");
}

export function resolveQuestion(qid: string, version?: string | null) {
  const canonical = canonicalQid(qid);
  if (!byCanonical.has(canonical)) return undefined;
  return version ? byVersion.get(JSON.stringify([canonical, version])) : byCanonical.get(canonical);
}
export function questionMetadata(q: ReleasedQuestion) {
  const taxonomy = canonicalTmuaQuestionTaxonomy({ ...q, qid: canonicalQid(q.qid) });
  return {
    exam: "tmua" as const, qid: canonicalQid(q.qid), bank_qid: canonicalQid(q.qid), audit_qid: canonicalQid(q.qid),
    display_order: Number(q.app_question_id), app_question_id: q.app_question_id,
    ...(guidesByVersion.has(q.content_version) ? { revised: true } : {}),
    legacy_ids: legacyIds.get(canonicalQid(q.qid)) ?? [],
    paper: q.paper, topic: taxonomy.topic, subtopic: taxonomy.subtopic, difficulty: q.difficulty,
    tags: q.tags ?? [], content_version: q.content_version, source_sha256: q.source_sha256,
    skill_search: taxonomy.skill_search, taxonomy_version: taxonomy.taxonomy_version, audited: true, answer_verified: true,
  };
}
export const catalogue = main.map(questionMetadata).sort((a,b) =>
  a.topic.localeCompare(b.topic, undefined, {numeric:true}) || a.difficulty-b.difficulty || a.display_order-b.display_order);
export function publicQuestion(q: ReleasedQuestion) {
  // This archived option is plain English wrapped in incomplete TeX. Keep its
  // version and option label so existing attempts still resolve correctly.
  const options = q.qid === "TMUA-P2-0528-38785261" && Array.isArray(q.options)
    ? q.options.map(o => o.label === "E" && o.html === "\\(\\text{infinitely many\\)" ? {...o, html: "infinitely many"} : o)
    : q.options;
  return {...questionMetadata(q), prompt_html: q.prompt_html, options, updated_at: q.updated_at,
    guide_path: `/api/tmua/studio?action=guide&qid=${encodeURIComponent(canonicalQid(q.qid))}&contentVersion=${encodeURIComponent(q.content_version)}`};
}
// Add first-step hints to these exact audited versions. Future revisions can
// change the prompt and must supply their own hints.
const firstStepHints: Record<string,string> = {
  "studio-20261029-73a6bd3c83786bd5b898e98b": "Write the number in place-value columns. What is the largest value the final two digits can add, and can they carry into the hundreds column?",
  "studio-20261029-1c19d484365068f633412279": "Consider the opposite event: nobody solves the problem. How does independence help you find its probability?",
  "studio-20261029-ddba4f523d8d527013edf9e8": "Fix the first jump. The possible endpoints of the second jump form a circle. Which arc lies inside a radius-one circle around the starting point?",
  "studio-20261029-da5dfe2fc362c5e188c456b7": "Let p be the probability of heads. Count the orders with two heads in four flips, then write down the probability of one such order.",
  "studio-20261029-faaf89615117c2c1e9349459": "List the points for the first few instances. From the first to the nth instance, how many times has the award increased?",
  "studio-20261029-34b0f3d9846bb4837703c198": "Work out how many items the dealer buys per refill. Then use the average number of refills in four weeks.",
};
export function questionGuide(q: ReleasedQuestion) {
  const replacementGuide = guidesByVersion.get(q.content_version);
  if (replacementGuide) return canonicalQuestionState({...replacementGuide, audit_qid: canonicalQid(q.qid), qid: canonicalQid(q.qid)});
  const file = guideFiles[q.content_version];
  if (!file || !/^[a-f0-9]{64}\.json\.gz$/.test(file)) return null;
  const guide = JSON.parse(gunzipSync(readFileSync(join(root,"guides",file))).toString("utf8"));
  if (guide.qid !== q.qid || guide.version_id !== q.content_version || guide.source_sha256 !== q.source_sha256) throw new Error("Guide version mismatch");
  const hint = firstStepHints[q.content_version];
  if (hint && !guide.enrichment.hints?.length) {
    guide.enrichment.hints = [{hint_id:"first-step",stage:"orient",text:hint,skill_ids:[]}];
  }
  const edit = studentCopy[q.content_version];
  if (edit?.diagramDescription) {
    guide.enrichment.accessibility = {...guide.enrichment.accessibility,
      diagram_required: true, diagram_description: edit.diagramDescription};
  }
  if (edit?.steps && edit.hints) {
    const e = guide.enrichment;
    e.ordinary_method = e.concise_proof = edit.steps.join(" ");
    e.hints = edit.hints.map((text,i)=>({hint_id:"H"+(i+1),stage:i?"method":"orient",text,skill_ids:[]}));
    e.solution_steps = edit.steps.map((explanation,i)=>({step_id:"S"+(i+1),explanation,check:"",skill_ids:[]}));
    // Earlier annotations may discuss wording that has since been corrected.
    e.error_hypotheses = []; e.shortcut_assessments = []; e.teaching_note = "";
  }
  if (q.content_version === "studio-20261029-30918975bbc41ae9983d6645") {
    for (const step of guide.enrichment.solution_steps) step.explanation = step.explanation.replace(
      "The two ranges are separate intervals, as the corrected prompt explicitly states.", "The two ranges are separate intervals.");
  }
  // Adapt public identities without rewriting the original audit archive or its hashes.
  guide.audit_qid = guide.qid;
  guide.qid = canonicalQid(q.qid);
  guide.routes = (guide.routes ?? []).filter((route: {target_qid:string; target_content_version?:string; target_source_sha256?:string}) => {
    const target = resolveQuestion(route.target_qid, route.target_content_version);
    const replacement = replacementsById.get(canonicalQid(route.target_qid));
    return target && target.source_sha256 === route.target_source_sha256 &&
      (!replacement || target.content_version === replacement.question.content_version);
  }).map((route: Record<string,unknown>) => ({...route, audit_target_qid: route.target_qid, target_qid: canonicalQid(String(route.target_qid))}));
  return byCanonical.get(canonicalQid(q.qid))?.content_version === q.content_version ? canonicalQuestionState(guide) : guide;
}
