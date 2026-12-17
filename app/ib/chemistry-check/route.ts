import {requireIbUser} from "@/lib/ib/auth";
import {getIbQuestion} from "@/lib/ib/content";
import {hintsFor} from "@/lib/ib/chemistry-practice";
import hints from "@/lib/ib/chemistry-hints.json";
export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request) {
  const body=await request.json().catch(()=>null);
  if(!body||typeof body.id!=="string"||!/^ib-chem-[sr][123]-\d{3}$/.test(body.id)||!["sl","hl"].includes(body.course))return reply({},400);
  const {id,course,choice,hint}=body;
  await requireIbUser("/ib/questions/"+id+"?course="+course);
  const q=await getIbQuestion(id,course);
  if(!q||q.subject!=="chemistry")return reply({},404);
  if(hint===1||hint===2){
    const general=hintsFor(q);
    const specific=(hints as Record<string,string>)[id.slice(8)];
    return reply({hint:hint===1?general[0]:specific||general[1]});
  }
  if(q.questionType!=="multiple-choice"||typeof choice!=="string"||!["A","B","C","D"].includes(choice))return reply({},400);
  const why=q.markScheme[0].steps[0].text.replace(/^(?:\*\*|Option )?[A-D]\.(?:\*\*)?\s*/,"");
  return reply({correct:choice===q.correctOption,answer:q.correctOption,why});
}