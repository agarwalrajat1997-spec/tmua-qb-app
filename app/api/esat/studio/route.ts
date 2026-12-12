import { z } from "zod/v3";
import { adminClient, ESAT_TABLE_CANDIDATES, normaliseQuestion, requireESATAccess } from "../qb/_server";
import { accountAction, studioRequest, studioResponse } from "@/lib/tmua-studio-server/actions";
import { ReviewRequest } from "@/lib/tmua-studio-server/contracts";
import { checkEsatPad, esatQuestion, esatReference } from "@/lib/tmua-studio-server/esat";
import { StudioError, studioJson } from "@/lib/tmua-studio-server/http";
import { createPhoneUpload } from "@/lib/tmua-studio-server/phone-uploads";
import { isConfigured, startReview } from "@/lib/tmua-studio-server/reviews";
import { storedSolution } from "@/lib/tmua-studio-server/solution";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

// The bank supplies canonical QIDs. Never resolve a display number, trust
// a browser-supplied answer or silently assess a different question version.
async function resolve(db: ReturnType<typeof adminClient>, qid: string, version: string) {
  for (const table of ESAT_TABLE_CANDIDATES) {
    const { data, error } = await db.from(table)
      .select("id,qid,paper,topic,subtopic,difficulty,prompt_html,options,answer,solution_html,page_assets,answer_verified,nice_tip_html,source_json,updated_at,content_version")
      .eq("qid", qid).eq("is_active", true).maybeSingle().retry(false);
    if (error && ["42P01", "PGRST205"].includes(error.code)) continue;
    if (error) break;
    if (!data) throw new StudioError(404, "This question is no longer available for ESAT practice.");
    return esatQuestion(normaliseQuestion(data), qid, version);
  }
  throw new StudioError(503, "The ESAT Question Bank is temporarily unavailable.");
}

const respond = studioResponse(async request => {
  const access = await requireESATAccess();
  if (!access.ok) return access.response;
  const user = { id: access.user.id, email: access.email };
  const input = await studioRequest(request, user.id);
  const db = adminClient();
  const response = await accountAction(db, user, "esat", input);
  if (response) return response;

  const { method, action, url, body } = input;
  const qid = z.string().min(1).max(155).parse(body.qid ?? url.searchParams.get("qid"));
  const version = z.string().min(1).max(200).parse(body.contentVersion ?? url.searchParams.get("contentVersion"));
  const detail = await resolve(db, qid, version);
  if (method === "GET" && action === "question")
    return studioJson({ viewerId: user.id, question: detail.question, configured: isConfigured() });
  if (method === "GET" && action === "solution")
    return studioJson({ ...storedSolution({ ...detail.question, ...detail }), contentVersion: version });
  if (method === "POST" && action === "phone-create") {
    checkEsatPad(body.padKey, user.id, detail.question);
    return studioJson(await createPhoneUpload(db, user.id, body.padKey));
  }
  if (method === "POST" && action === "review") {
    const { action: _action, expectedUserId: _viewer, ...raw } = body;
    const review = ReviewRequest.parse(raw);
    if (review.exam !== "esat" || review.contentVersion !== version)
      throw new StudioError(400, "This review requires a versioned ESAT question.");
    const result = await startReview(db, user, review, await esatReference(detail));
    return studioJson(result.body, result.httpStatus);
  }
  throw new StudioError(400, "Unknown ESAT Studio action.");
});

export const GET = respond;
export const POST = respond;
export const PUT = respond;
