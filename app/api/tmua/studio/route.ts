import { requireTmuaAccess, adminClient } from "../qb/_server";
import { z } from "zod/v3";
import { catalogue, canonicalQid, publicQuestion, questionGuide, resolveQuestion } from "@/lib/tmua-studio-server/catalogue";
import { isDevelopmentPreview, StudioError, studioJson } from "@/lib/tmua-studio-server/http";
import { accountAction, studioRequest, studioResponse } from "@/lib/tmua-studio-server/actions";
import { isConfigured, startReview } from "@/lib/tmua-studio-server/reviews";
import { ReviewRequest } from "@/lib/tmua-studio-server/contracts";
import { storedSolution } from "@/lib/tmua-studio-server/solution";
import { createPhoneUpload } from "@/lib/tmua-studio-server/phone-uploads";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=120;
const qidSchema=z.string().min(1).max(160);
const versionSchema=z.string().min(1).max(200);

async function handler(request:Request){
  // Both auth identity and current entitlement are checked for every action, including polling and cloud reads.
  const access=await requireTmuaAccess();
  if(!access.ok){access.response.headers.set("Cache-Control","private, no-store, max-age=0");return access.response;}
  const developmentPreview=isDevelopmentPreview(process.env);
  if(!developmentPreview&&(!("id" in access.user)||typeof access.user.id!=="string"||!access.user.email)) return studioJson({error:"Sign in to use Study Studio."},401);
  const user=developmentPreview?{id:"00000000-0000-4000-8000-000000000001",email:"local-preview@thrivingscholars.com"}:{id:(access.user as {id:string}).id,email:access.user.email!};
  const inputRequest=await studioRequest(request,user.id);
  const {url,body,action}=inputRequest;
  // Preview never obtains a service client and cannot send AI calls or write real notebooks.
  if(developmentPreview&&["notebook","review","review-status","phone-create","phone-status","phone-finish","phone-cancel"].includes(action))throw new StudioError(503,"Cloud notebooks, phone uploads and AI feedback need the live portal. Device uploads still work in this preview.","not_configured");
  const db=developmentPreview?null:adminClient();
  if(request.method==="GET"&&action==="catalogue") return studioJson({viewerId:user.id,count:catalogue.length,excluded:22,questions:catalogue,configured:!developmentPreview&&isConfigured()});
  if(db){
    const response=await accountAction(db,user,"tmua",inputRequest);
    if(response)return response;
  }

  const qid=qidSchema.parse(body.qid??url.searchParams.get("qid"));
  const rawVersion=body.contentVersion??url.searchParams.get("contentVersion");
  const version=rawVersion==null?undefined:versionSchema.parse(rawVersion);
  const question=resolveQuestion(qid,version);
  if(!question)throw new StudioError(404,"This exact audited question version is unavailable.");
  const bankId=canonicalQid(question.qid);
  if(db){
    const {data:live,error}=await db.from("tmua_qb_questions").select("qid").eq("qid",bankId).eq("is_active",true).maybeSingle().retry(false);
    if(error)throw new StudioError(503,"The question bank is temporarily unavailable.");
    if(!live)throw new StudioError(404,"This question is no longer available for TMUA practice.");
  }

  if(request.method==="POST"&&action==="phone-create") {
    if(!version)throw new StudioError(400,"The question version is required.");
    return studioJson(await createPhoneUpload(db!,user.id,body.padKey));
  }

  if(request.method==="GET"){
    if(action==="question")return studioJson({viewerId:user.id,question:publicQuestion(question),guide:questionGuide(question),configured:!developmentPreview&&isConfigured()});
    if(action==="guide")return studioJson({guide:questionGuide(question)});
    if(action==="solution")return studioJson({...storedSolution(question),qid:bankId,contentVersion:question.content_version});
  }
  if(request.method==="POST"&&(action==="answer"||action==="answers")){
    if(!version)throw new StudioError(400,"The question version is required.");
    const answer=z.string().min(1).max(40).parse(body.answer).trim();
    const options=question.options as {label:string}[];
    if(!options.some(o=>o.label===answer))throw new StudioError(400,"Choose one of this question's answers.");
    return studioJson({ok:true,qid:bankId,contentVersion:question.content_version,correct:answer===question.answer,answer:question.answer});
  }
  if(request.method==="POST"&&action==="review"){
    if(!version)throw new StudioError(400,"The question version is required.");
    const {action:_action,expectedUserId:_viewer,...raw}=body;
    const input=ReviewRequest.parse(raw);
    if(input.exam!=="tmua")throw new StudioError(400,"This Studio is for TMUA questions.");
    const result=await startReview(db!,user,input,question,bankId);
    return studioJson(result.body,result.httpStatus);
  }
  throw new StudioError(400,"Unknown Study Studio action.");
}
const respond=studioResponse(handler);
export const GET=respond;
export const POST=respond;
export const PUT=respond;
