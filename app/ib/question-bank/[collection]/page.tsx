import { ChemistryAction, ChemistryTools } from "../../components/ChemistryPractice";
import chemStyles from "../../components/ChemistryPractice.module.css";
import { gradeSeven, paperName, timedSelection } from "@/lib/ib/chemistry-practice";
import type { Metadata } from "next";
import Link from "@/app/ib/components/IbLink";
import { notFound } from "next/navigation";
import { requireIbUser } from "@/lib/ib/auth";
import { ibHref, ibHasCourseChoice, ibCoreLevel, ibIsHumanitiesSubject, ibSyllabusSubtopics, ibCourseLevel, ibCourseLabel, ibCourseHref, ibTopicVisible } from "@/lib/ib/catalog";
import { psychologyPaperStyles } from "@/lib/ib/psychology-catalog";
import { getIbQuestions } from "@/lib/ib/content";
import { ibTopicGroups, ibLegacyTopicGroups, questionInTopicGroup } from "@/lib/ib/topic-groups";
import { ibSubtopicAliases } from "@/lib/ib/syllabus-amendments";
import { ibFilterHref, queryValues, selectedValues, singleQueryValue as single, type IbFilterQuery as Query } from "@/lib/ib/question-filters";
import AutoFilterForm, { AutoSearchInput } from "../../components/AutoFilterForm";
import MultiSelectFilter from "../../components/MultiSelectFilter";
import { variedPracticeOrder } from "@/lib/ib/practice-order";
import { IB_COLLECTIONS, getIbCollection, questionPrompt, isScienceQuestion, isHumanitiesQuestion } from "@/lib/ib/question";
import ExamShell from "../../components/ExamShell";
import ExamInstructions from "../../components/ExamInstructions";
import QuestionBody, { QuestionBadges } from "../../components/QuestionBody";
import styles from "../../questions.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "IB Question Bank | Thriving Scholars", robots: { index: false, follow: false } };
const PAGE_SIZE = 8;

export default async function QuestionBank({ params, searchParams }: { params: Promise<{ collection: string }>; searchParams: Promise<Query> }) {
  const [{ collection: id }, raw] = await Promise.all([params, searchParams]);
  const collection = getIbCollection(id);
  if (!collection) notFound();
  const physics = collection.subject === "physics-hl";
  const courseChoice = ibHasCourseChoice(collection.subject);
  const science = physics || courseChoice;
  const humanities = ibIsHumanitiesSubject(collection.subject);
  const psychology = collection.subject === "psychology";
  const coreLevel = ibCoreLevel(collection.subject);
  const courseLevel = ibCourseLevel(single(raw.course));
  const courseLabel = ibCourseLabel(collection.subject, courseLevel);
  const paramsForLogin = new URLSearchParams();
  for (const key of ["q", "difficulty", "calculator", "subtopic", "syllabus", "level", "type", "style", "category", "page", "series"]) {
    for (const value of queryValues(raw[key])) if (value) paramsForLogin.append(key, value);
  }
  if (courseChoice) paramsForLogin.set("course", courseLevel);
  if(collection.subject==="chemistry" && /^\d{13}-(10|15|25|40|60)$/.test(single(raw.test)))paramsForLogin.set("test",single(raw.test));
  const pathname = "/ib/question-bank/" + collection.id;
  const baseHref = ibCourseHref(pathname, collection.subject, courseLevel);
  const user = await requireIbUser(pathname + (paramsForLogin.size ? "?" + paramsForLogin : ""));
  const [all, slQuestions, hlQuestions] = await Promise.all([getIbQuestions(id, courseLevel), getIbQuestions(id, "sl"), getIbQuestions(id, "hl")]);
  const isAA = collection.subject.startsWith("math-aa-");
  const isAI = collection.subject.startsWith("math-ai-");
  const biology = collection.subject === "biology";
  const seriesKey = isAI ? "applied" : "topical";
  const series = (biology || isAA || isAI) && single(raw.series) === seriesKey ? seriesKey : "";
  const seriesSource = isAI ? "AI applied practice" : isAA ? "AA topical adaptation" : "Adapted biology practice (2025 syllabus)";
  const seriesCount = biology || isAA || isAI ? all.filter(q => q.source.document === seriesSource).length : 0;
  const applied = series === "applied";
  const available = applied ? all.filter(q => q.source.document === seriesSource) : all;
  const subtopics = [...new Set(available.flatMap(ibSubtopicAliases))].sort();
  const syllabusTopics = isAA || isAI
    ? [...new Set(available.flatMap(q => q.syllabusCode ? [q.syllabusCode] : []))]
      .sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).map(code=>({code,title:"Syllabus statement"}))
    : ibSyllabusSubtopics(collection.subject, collection.topicId, courseLevel);
  const groups = ibTopicGroups(collection, available, courseLevel);
  const legacyGroups = ibLegacyTopicGroups(collection.id, available, courseLevel);
  const search = single(raw.q).trim().slice(0, 160);
  const chemistry = collection.subject === "chemistry";
  const test = chemistry && /^\d{13}-(10|15|25|40|60)$/.test(single(raw.test)) ? single(raw.test) : "";
  const difficulty = selectedValues(raw.difficulty, chemistry ? ["easy","medium","hard","challenge"] : ["easy", "medium", "hard"]);
  const calculator = selectedValues(raw.calculator, science || applied ? [] : ["yes", "no"]);
  // Preserve exact legacy links; applying the form carries them as explicit category choices.
  const subtopic = selectedValues(raw.subtopic, subtopics);
  const syllabus = selectedValues(raw.syllabus, syllabusTopics.map(topic => topic.code));
  const specificOptions = [
    ...subtopics.map(title => ({ value: "subtopic:" + title, label: "Specific subtopic: " + title })),
    ...syllabusTopics.map(topic => ({ value: "syllabus:" + topic.code, label: `${topic.code} ${topic.title}` })),
  ];
  const category = selectedValues(raw.category, [...groups.map(group => group.id), ...legacyGroups.map(group => group.id), ...specificOptions.map(option => option.value)]);
  const selectedCategories = [...new Set([...category, ...subtopic.map(title => "subtopic:" + title), ...syllabus.map(code => "syllabus:" + code)])];
  const selectedGroups = [...groups, ...legacyGroups].filter(group => selectedCategories.includes(group.id));
  const categoryOptions = [
    ...groups.map(group => ({ value: group.id, label: group.title, detail: [group.syllabusCodes.join(", "), `${group.count} ${group.count === 1 ? "question" : "questions"}`].filter(Boolean).join(" · ") })),
    ...legacyGroups.filter(group => selectedCategories.includes(group.id)).map(group => ({ value: group.id, label: group.title, detail: `${group.count} questions · Saved category` })),
    ...specificOptions.filter(option => selectedCategories.includes(option.value) && !groups.some(group => group.id === option.value)),
  ];
  const allowedLevels = courseChoice ? courseLevel === "sl" ? [coreLevel] : [coreLevel, "ahl"] : [];
  const level = selectedValues(raw.level, allowedLevels);
  const allowedStyles = psychology ? psychologyPaperStyles(courseLevel, collection.topicId) : humanities ? courseLevel === "sl" ? ["paper-1", "paper-2"] : ["paper-1", "paper-2", "paper-3"] : collection.subject === "math-aa-hl" || (collection.subject === "math-ai-hl" && !applied) ? ["short-response", "extended-response", "problem-solving"] : ["short-response", "extended-response"];
  const style = selectedValues(raw.style, !science || humanities ? allowedStyles : []);
  const allowedTypes = psychology ? ["short-response", "scenario-response", "extended-response", "research-methods", "data-response"] : science && !humanities ? ["multiple-choice", "structured", "data-based"] : [];
  const type = selectedValues(raw.type, allowedTypes);
  const filtered = available.filter(q => {
    if (series && q.source.document !== seriesSource) return false;
    if (difficulty.length && !difficulty.includes(q.difficulty) && !(difficulty.includes("challenge") && q.subject==="chemistry" && gradeSeven(q))) return false;
    if (!isScienceQuestion(q) && style.length && !style.includes(q.examStyle ?? "")) return false;
    if (calculator.length && !calculator.includes(q.calculator ? "yes" : "no")) return false;
    if (selectedCategories.length && !selectedGroups.some(group => questionInTopicGroup(q, group))
      && !ibSubtopicAliases(q).some(title => selectedCategories.includes("subtopic:" + title)) && !selectedCategories.includes("syllabus:" + q.syllabusCode)) return false;
    if ((isScienceQuestion(q) || isHumanitiesQuestion(q)) && ((level.length && !level.includes(q.level)) || (type.length && !type.includes(q.questionType)))) return false;
    const scienceTerms = isScienceQuestion(q) ? q.syllabusCode + " " + (q.options?.map(option => option.text).join(" ") ?? "") : q.syllabusCode ?? "";
    return !search || [q.number, q.id, q.title, q.subtopic, q.stem, q.parts.map(p => p.prompt).join(" "), scienceTerms].join(" ").toLowerCase().includes(search.toLowerCase());
  });
  const matches = test ? timedSelection(filtered,test) : collection.subject === "math-aa-sl" || collection.subject === "math-ai-sl" ? variedPracticeOrder(filtered) : filtered;
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const requestedPage = Number(single(raw.page) || 1);
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pages, Math.max(1, requestedPage)) : 1;
  const visible = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  function filterHref(overrides: Query) {
    return ibFilterHref(pathname, { ...(courseChoice ? { course: courseLevel } : {}), q: search, difficulty, calculator, subtopic, syllabus, level, type, style, category, series, ...overrides });
  }
  const slGroups = ibTopicGroups(collection, slQuestions, "sl");
  const slCodes = ibSyllabusSubtopics(collection.subject, collection.topicId, "sl").map(topic => topic.code);
  function categoriesForCourse(target: "sl" | "hl") {
    const targetQuestions = target === "sl" ? slQuestions : hlQuestions;
    const targetGroups = target === "sl" ? slGroups : ibTopicGroups(collection!, targetQuestions, "hl");
    const targetCodes = ibSyllabusSubtopics(collection!.subject, collection!.topicId, target).map(topic => topic.code);
    return [...new Set([
      ...targetGroups.filter(group => selectedGroups.some(selected => selected.syllabusCodes.some(code => group.syllabusCodes.includes(code)) || selected.subtopics.some(title => group.subtopics.includes(title)))).map(group => group.id),
      ...category.filter(value => targetCodes.some(code => value === "syllabus:" + code) || targetQuestions.some(q => value === "subtopic:" + q.subtopic)),
    ])];
  }
  const slStyles = humanities ? style.filter(value => value !== "paper-3") : style;

  return <ExamShell email={user.email} subject={collection.subject} courseLevel={courseLevel} mathsTopicId={collection.topicId} courseLinks={{ sl: filterHref({ course: "sl", level: level.filter(value => value !== "ahl"), syllabus: syllabus.filter(code => slCodes.includes(code)), subtopic: subtopic.filter(title => slQuestions.some(q => q.subtopic === title)), category: categoriesForCourse("sl"), style: slStyles }), hl: filterHref({ course: "hl", category: categoriesForCourse("hl") }) }}>
    <nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link href={ibHref(collection.subject, "questions", courseLevel)}>Question bank</Link><span>/</span><span>{collection.title}</span></nav>
    <nav className={styles.themeNav} aria-label={`${courseLabel.replace(/ (SL|HL)$/, "")} ${psychology ? "content areas" : science ? "themes" : "topics"}`}>{IB_COLLECTIONS.filter(item => item.subject === collection.subject && ibTopicVisible(collection.subject, item.topicId, courseLevel)).map(item => <Link key={item.id} href={applied ? ibFilterHref("/ib/question-bank/" + item.id, {series}) : ibCourseHref("/ib/question-bank/" + item.id, collection.subject, courseLevel)} aria-current={item.id === id ? "page" : undefined}><b>{item.code}</b> {item.title}</Link>)}</nav>
    <div className={styles.bankHeading}><div><span className={styles.overline}>IB {courseLabel.toUpperCase()} · {psychology ? "CONTENT AREA" : science ? "THEME" : "TOPIC"} {collection.code}</span><h1>{collection.title}{!/[.!?]$/.test(collection.title) ? <span>.</span> : null}</h1><p>{collection.description}</p></div><div className={styles.bankCount}><strong>{all.length}</strong><span>questions</span></div></div>
    <ExamInstructions subject={collection.subject} />
    <p className={styles.filterHint}>Choose one or more options in each filter. Related {psychology ? "content areas" : "subtopics"} are grouped into {groups.length} {psychology ? "content groups" : "study categories"}.</p>
    {seriesCount > 0 && <nav className={styles.themeNav} aria-label={isAI ? "Mathematics AI question sets" : isAA ? "Mathematics AA question sets" : "Biology question sets"}>
      <Link href={filterHref({series: ""})} aria-current={!series ? "page" : undefined}>All questions · {all.length}</Link>
      <Link href={filterHref({series: seriesKey})} aria-current={series ? "page" : undefined}>{isAI ? "Applied practice" : isAA ? "Paper 1 & 2 adaptations" : "Topical adaptations"} · {seriesCount}</Link>
    </nav>}
    <AutoFilterForm key={collection.id + courseLevel + series} className={`${styles.filters} ${styles.physicsFilters}`} action={pathname}>
      {series && <input type="hidden" name="series" value={series} />}
      {courseChoice ? <input type="hidden" name="course" value={courseLevel} /> : null}
      <label className={styles.searchFilter}>Search questions<AutoSearchInput search={search} /></label>
      <MultiSelectFilter name="category" label={psychology ? "Content areas" : "Study categories"} options={categoryOptions} selected={selectedCategories} allLabel="All categories" wide />
      <MultiSelectFilter name="difficulty" label="Difficulty" selected={difficulty} allLabel="All difficulties" options={[{ value: "easy", label: "Easy" }, { value: "medium", label: "Medium" }, { value: "hard", label: "Hard" }, ...(chemistry?[{value:"challenge",label:"Grade 7 challenge"}]:[])]} />
      {science ? <>
        <MultiSelectFilter name="level" label="Course content" selected={level} allLabel={courseLevel === "sl" ? "All SL content" : "SL + additional HL"} options={[{ value: coreLevel, label: "SL content" }, ...(courseLevel === "hl" ? [{ value: "ahl", label: "Additional HL" }] : [])]} />
        {humanities ? <><MultiSelectFilter name="style" label="Exam paper" selected={style} allLabel="All papers" options={allowedStyles.map(value => ({ value, label: "Paper " + value.slice(-1) }))} />{psychology ? <MultiSelectFilter name="type" label="Response type" selected={type} allLabel="All response types" options={allowedTypes.map(value => ({ value, label: ({ "short-response": "Short response", "scenario-response": "Scenario response", "extended-response": "Extended response", "research-methods": "Research methods", "data-response": "Data response" } as Record<string, string>)[value] }))} /> : null}</> : <MultiSelectFilter name="type" label="Question type" selected={type} allLabel="All question types" options={[{ value: "multiple-choice", label: chemistry || biology?"Paper 1A · Multiple choice":"Multiple choice" }, { value: "structured", label: chemistry || biology?"Paper 2 · Structured":"Structured" }, { value: "data-based", label: chemistry || biology?"Paper 1B · Data-based":"Data-based" }]} />}
      </> : <>
        <MultiSelectFilter name="style" label="Response style" selected={style} allLabel="All response styles" options={allowedStyles.map(value => ({ value, label: ({ "short-response": "Short response", "extended-response": "Extended response", "problem-solving": "Problem solving" } as Record<string, string>)[value] }))} />
        {!applied && <MultiSelectFilter name="calculator" label="Calculator" selected={calculator} allLabel="All questions" options={[{ value: "no", label: "No calculator" }, { value: "yes", label: "Calculator" }]} />}
      </>}
      <div className={styles.filterActions}><Link href={baseHref} className={styles.reset}>Reset</Link></div>
    </AutoFilterForm>
    {selectedCategories.length || difficulty.length || level.length || type.length || style.length || calculator.length ? <div className={styles.activeFilters} aria-label="Applied filters">
      {[...categoryOptions.filter(option => selectedCategories.includes(option.value)).map(option => ({ key: "category", value: option.value, label: option.label })),
        ...Object.entries({ difficulty, level, type, style, calculator }).flatMap(([key, values]) => values.map(value => ({ key, value, label: `${key === "style" ? "Response" : key === "level" ? "Content" : key.charAt(0).toUpperCase() + key.slice(1)}: ${value === "ahl" ? "Additional HL" : value.replaceAll("-", " ")}` })))
      ].map(item => <Link key={`${item.key}:${item.value}`} href={filterHref(item.key === "category" ? { category: selectedCategories.filter(value => value !== item.value), syllabus: [], subtopic: [] } : { [item.key]: ({ difficulty, level, type, style, calculator } as Record<string, string[]>)[item.key].filter(value => value !== item.value) })} aria-label={`Remove ${item.label}`}>{item.label} <span aria-hidden="true">×</span></Link>)}
    </div> : null}
    {chemistry&&<ChemistryTools key={filterHref({})+test} account={user.id} course={courseLevel} seed={test} practice={filterHref({})} back={filterHref({})} hasMatches={matches.length>0} rows={test?visible.map(q=>({id:q.id,code:q.syllabusCode||"",marks:q.marks,mc:q.subject==="chemistry"&&q.questionType==="multiple-choice",sl:q.level==="sl"})):[]} />}
    <div className={styles.resultsLine}><span>{matches.length ? ((page - 1) * PAGE_SIZE + 1) + "–" + Math.min(page * PAGE_SIZE, matches.length) + " of " + matches.length + " questions" : "No matching questions"}</span><span>Mark schemes open in a new tab ↗</span></div>
    <div className={styles.questionList}>{visible.map(question => {
      const q = questionPrompt(question);
      return <article className={styles.questionCard} id={q.id} key={q.id}>
        <header className={styles.questionHeader}><div><Link href={ibCourseHref("/ib/questions/" + q.id, q.subject, courseLevel)} className={styles.questionNumber}>Question {q.number}</Link><span className={styles.subtopic}>{q.subtopic}{(q.subject === "math-ai-sl" || q.subject === "math-ai-hl") && question.source.document===seriesSource ? (q.examStyle === "short-response" ? " · Paper 1 practice" : " · Paper 2 practice") : ""}{isAA && question.source.document===seriesSource ? (q.calculator ? " · Paper 2 practice" : " · Paper 1 practice") : ""}{question.subject==="biology" && question.source.document==="Adapted biology practice (2025 syllabus)" ? " · Topical adaptation" : ""}{question.subject==="chemistry"?" · "+paperName(question)+(gradeSeven(question)?" · Grade 7":""):""}</span></div><QuestionBadges question={q} /></header>
        <div className={styles.questionContent}><QuestionBody question={q} /><aside data-chem-timed={test?"yes":undefined} className={styles.questionActions+(q.subject==="chemistry"?" "+chemStyles.chemAside:"")}><Link href={ibCourseHref("/ib/mark-scheme/" + q.id, q.subject, courseLevel)} target="_blank" rel="noopener noreferrer" className={styles.schemeButton}>Mark scheme <span aria-hidden="true">↗</span><span className={styles.srOnly}> for question {q.number} (opens in a new tab)</span></Link><span>Written solution<br />with mark allocations</span>{q.subject==="chemistry"&&<ChemistryAction key={q.id+courseLevel} id={q.id} account={user.id} course={courseLevel} sl={q.level==="sl"} code={q.syllabusCode} mc={q.questionType==="multiple-choice"} />}</aside></div>
      </article>;
    })}</div>
    {!matches.length ? <section className={styles.noResults}><h2>No questions match these filters.</h2><p>Try another keyword, difficulty or category.</p><Link href={baseHref}>Clear filters</Link></section> : null}
    {pages > 1 ? <nav className={styles.pagination} aria-label="Question pages">{page > 1 ? <Link href={filterHref({ page: String(page - 1) })}>← Previous</Link> : <span /> }<span>Page {page} of {pages}</span>{page < pages ? <Link href={filterHref({ page: String(page + 1) })}>Next →</Link> : <span />}</nav> : null}
  </ExamShell>;
}
