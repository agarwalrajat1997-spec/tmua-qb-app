import { examiner, hintsFor } from "@/lib/ib/chemistry-practice";
import type { Metadata } from "next";
import Link from "@/app/ib/components/IbLink";
import { notFound } from "next/navigation";
import { requireIbUser } from "@/lib/ib/auth";
import { ibHref, ibHasCourseChoice, ibSubjectForPath, ibCourseLevel, ibCourseHref, ibCourseLabel } from "@/lib/ib/catalog";
import { getIbQuestion } from "@/lib/ib/content";
import { getIbCollection, questionPrompt, isScienceQuestion, isHumanitiesQuestion } from "@/lib/ib/question";
import MarkRubric from "../../components/MarkRubric";
import ExamShell from "../../components/ExamShell";
import QuestionBody, { QuestionBadges, QuestionDiagram } from "../../components/QuestionBody";
import MathContent from "../../components/MathContent";
import PrintButton from "../../components/PrintButton";
import styles from "../../questions.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "IB Mark Scheme | Thriving Scholars", robots: { index: false, follow: false } };
export default async function MarkScheme({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const courseLevel = ibCourseLevel(raw?.course);
  const pathname = `/ib/mark-scheme/${encodeURIComponent(id)}`;
  const user = await requireIbUser(ibCourseHref(pathname, ibSubjectForPath(pathname), courseLevel));
  const q = await getIbQuestion(id, courseLevel);
  if (!q) notFound();
  const collection = getIbCollection(q.collectionId)!;
  const bankPath = `/ib/question-bank/${collection.id}`;
  return <ExamShell email={user.email} subject={q.subject} courseLevel={courseLevel} mathsTopicId={q.topicId} courseLinks={{ sl: ibCourseHref(ibHasCourseChoice(q.subject) && q.level === "ahl" ? bankPath : pathname, q.subject, "sl"), hl: ibCourseHref(pathname, q.subject, "hl") }}>
    <div className={styles.schemeToolbar}><nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link href={ibHref(q.subject, "questions", courseLevel)}>Question bank</Link><span>/</span><Link href={ibCourseHref(bankPath, q.subject, courseLevel)}>{collection.title}</Link><span>/</span><Link href={ibCourseHref(`/ib/questions/${q.id}`, q.subject, courseLevel)}>Question {q.number}</Link></nav><PrintButton /></div>
    <header className={styles.schemeTitle}><div><span className={styles.overline}>IB {ibCourseLabel(q.subject, courseLevel).toUpperCase()} · {collection.title.toUpperCase()}</span><h1>Question {q.number} — Mark scheme</h1></div><QuestionBadges question={questionPrompt(q)} /></header>
    <div className={styles.schemeColumns}>
      <section className={styles.schemeQuestion}><h2>Question</h2><QuestionBody question={questionPrompt(q)} /></section>
      <section className={styles.schemeSolution}><h2>{q.subject==="chemistry"?"Examiner mark scheme":"Worked solution & mark allocation"}</h2>
        {q.subject==="chemistry"&&<details style={{marginBottom:18,lineHeight:1.55}}><summary style={{cursor:"pointer",fontWeight:650}}>Worked solution · step by step</summary>
        <p>{hintsFor(q)[0]}</p>{q.markScheme.map((group,i)=><section key={group.part||"answer"}>{group.part&&<h3>({group.part}) <MathContent>{q.parts[i].prompt}</MathContent></h3>}
        {group.steps.map((step,j)=><MathContent key={j}>{step.text}</MathContent>)}</section>)}
        </details>}
        <div className={styles.markLegend}>{q.subject === "psychology" ? <><span>Holistic best-fit bands</span><span>Indicative reasoning</span></> : <><span><b>M</b> Method</span><span><b>A</b> Accuracy</span><span><b>R</b> Reasoning</span></>}</div>
        {q.markScheme.map(group => <section className={styles.schemePart} key={group.part || "whole"}>
          {group.part ? <h3>Part ({group.part})<span>[{q.parts.find(p => p.label === group.part)?.marks} {q.parts.find(p => p.label === group.part)?.marks === 1 ? "mark" : "marks"}]</span></h3> : null}
          {group.rubric ? <MarkRubric rubric={group.rubric} /> : null}
          {group.rubric ? <h4 className={styles.indicativeHeading}>Indicative answer and reasoning</h4> : null}
          <ol className={styles.markSteps}>{group.steps.map((step, index) => <li key={index} className={step.code === "IND" ? styles.indicativeStep : undefined}><MathContent>{step.text}</MathContent>{step.code !== "IND" ? <strong className={styles.markCode}>{step.code}</strong> : null}</li>)}</ol>
        </section>)}
        <QuestionDiagram svg={q.markSchemeDiagramSvg} url={q.markSchemeDiagramUrl} caption={`Worked solution diagram for question ${q.number}`} credit={q.markSchemeDiagramCaption} />
        {q.subject==="chemistry"&&examiner(q).map(note=><p key={note} className={styles.markNote}>{note}</p>)}
        {(q.subject === "math-ai-sl" || q.subject === "math-ai-hl") && q.source.document === "AI applied practice" && <p className={styles.markNote}>
          AI {q.subject === "math-ai-sl" ? "SL" : "HL"} practice · {q.syllabusCode} · Show the model or calculator inputs and keep full precision until the final step.
        </p>}
        {(q.subject === "math-aa-sl" || q.subject === "math-aa-hl") && "paper" in q.source && <p className={styles.markNote}>
          AA {q.subject === "math-aa-sl" ? "SL" : "HL"} practice · {q.syllabusCode} · Adapted from the AA HL Paper {q.source.paper} collection, PDF page {q.source.page}. The worked solution and marks apply to this version.
        </p>}
        {q.subject === "biology" && q.source.document === "Adapted biology practice (2025 syllabus)" && <p className={styles.markNote}>
          Adapted practice · {q.syllabusCode} · Biology {q.source.paper?.slice(0,2)} Paper {q.source.paper?.slice(-1)} Topical Past Papers, PDF page {q.source.page}. This marking guidance applies to the adapted question.
        </p>}
        <div className={styles.schemeTotal}>Total <strong>{q.marks} {q.marks === 1 ? "mark" : "marks"}</strong></div>
        <p className={styles.markNote}>{isHumanitiesQuestion(q) ? "Apply the stated marking points, bands or criteria up to each part’s maximum. For levelled responses, use best fit; indicative content is not an additive checklist. Credit accurate alternative analysis and supported judgements. For calculations, accept equivalent valid methods and apply the stated units and rounding." : isScienceQuestion(q)
          ? q.questionType === "multiple-choice" ? `Award one mark for the correct option. The explanation develops the ${q.subject === "biology" ? "biology" : q.subject === "chemistry" ? "chemistry" : "physics"} behind the choice and does not earn additional marks.`
            : `Accept equivalent ${q.subject === "biology" ? "biological" : q.subject === "chemistry" ? "chemical" : "physics"} reasoning and valid alternative methods unless a method is specified. Award the separate marking points up to the stated maximum. ${q.subject === "chemistry" ? "Use any specific instructions given in the scheme first. Apply rounding or unit penalties only where specified." : "Apply error carried forward, unit requirements and significant-figure penalties only where the individual marking note states them."}`
          : "Accept equivalent exact forms and valid alternative methods unless a method is specified. Accuracy marks depend on the relevant method where indicated. Follow-through is awarded only where stated. AG indicates an answer given in the question and earns no marks."}</p>
      </section>
    </div>
  </ExamShell>;
}
