import revisions from "./chemistry-audit.json";
import drawings from "./chemistry-drawings.json";
import type { IbQuestion } from "./question";
const medium = new Set(`s1-701 s1-702 s1-703 s1-704 s1-706 s1-711 s1-712 s1-715 s1-729 s2-701 s2-703 s2-705 s2-706 s2-707 s2-708 s2-710 s2-713 s2-716 s2-721 s2-732 s2-733 s3-701 s3-702 s3-706 s3-711 s3-714 s3-725 r1-701 r1-704 r1-705 r1-707 r1-709 r1-715 r1-722 r1-723 r2-707 r2-708 r2-709 r2-712 r2-713 r2-714 r2-715 r2-718 r3-703 r3-704 r3-706 r3-708 r3-711 r3-713 r3-714 r3-722 s3-060 r1-024 s2-069 r2-021 r2-030 r1-071`.split(" "));
const hard = new Set(`s1-884 s1-887 s1-890 s2-885 s3-881 r1-884 r2-886 r2-888 r2-889 r3-886 r3-890 r3-893 s1-435 s1-422 s2-436 s3-432 r1-419 r2-427 r3-411`.split(" "));
const structured = new Set(`s2-432 s3-425 r3-433 s1-413 r3-414 r1-413 r1-406 r2-418`.split(" "));
export function moderateChemistry(q:IbQuestion):IbQuestion{
 if(q.subject!=="chemistry")return q;
 const k=q.id.slice(8);
 const drawing=(drawings as Record<string,{markSchemeDiagramSvg:string;markSchemeDiagramCaption:string}>)[k];
 const stem=q.stem.replace(/\s*Give non-exact numerical answers to three significant figures; report pH values to three decimal places unless stated otherwise\./g,()=>/\bpH\b/.test(q.stem.split("Give non-exact")[0]+q.parts.map(p=>p.prompt).join(" "))?"\n\nUse three significant figures for calculated quantities and three decimal places for pH unless otherwise stated.":/calculate|determine.*(?:mass|amount|volume)|how many moles/i.test(q.parts.map(p=>p.prompt).join(" "))?"\n\nGive numerical results to three significant figures unless otherwise stated.":"");
 // Apply reviewed fields last, after the frozen legacy wording and diagram fixes.
 const edit = (revisions as Record<string, Partial<typeof q>>)[q.id];
 return {...q,...drawing,stem,questionType:structured.has(k)?"structured":q.questionType,difficulty:medium.has(k)?"medium":hard.has(k)?"hard":q.difficulty,...edit};
}
