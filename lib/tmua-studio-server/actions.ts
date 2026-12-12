import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v3";
import { assertOrigin, assertViewer, readBody, StudioError, studioJson } from "./http";
import { loadNotebook, saveNotebook } from "./notebooks";
import { finishPhoneUpload, readPhoneUpload } from "./phone-uploads";
import { reviewStatus } from "./reviews";
import { TutorError } from "./tutor";
import type { Exam } from "./types";

type User = { id: string; email: string };

export async function studioRequest(request: Request, userId: string) {
  const url = new URL(request.url);
  let body: Record<string, unknown> = {};
  if (request.method !== "GET") {
    assertOrigin(request);
    body = await readBody(request);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new StudioError(400, "Invalid request.");
    assertViewer(body.expectedUserId, userId);
  } else if (url.searchParams.has("expectedUserId")) {
    assertViewer(url.searchParams.get("expectedUserId"), userId);
  }
  const action = String(body.action ?? url.searchParams.get("action") ?? "");
  return { action, body, url, method: request.method };
}

// Only called after the route has checked the current exam entitlement.
// Creating a QR and submitting work also require a live, versioned question.
export async function accountAction(
  db: SupabaseClient, user: User, exam: Exam,
  { action, body, url, method }: Awaited<ReturnType<typeof studioRequest>>,
) {
  const id = url.searchParams.get("id");
  if (action === "notebook") {
    if (method === "GET") return studioJson(await loadNotebook(db, user.id, url.searchParams.get("key"), exam));
    if (method === "PUT") {
      const { action: _action, expectedUserId: _viewer, ...input } = body;
      return studioJson(await saveNotebook(db, user, input, exam));
    }
  }
  if (method === "GET" && action === "review-status") return studioJson(await reviewStatus(db, user, id, exam));
  if (method === "GET" && action === "phone-status") return studioJson(await readPhoneUpload(db, user.id, id));
  if (method === "POST" && (action === "phone-finish" || action === "phone-cancel"))
    return studioJson(await finishPhoneUpload(db, user.id, body.id, action === "phone-cancel"));
}

export function studioResponse(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof StudioError || error instanceof TutorError)
        return studioJson({ error: error.message, ...(error.code ? { code: error.code } : {}),
          ...(error.code === "NOTEBOOK_CONFLICT" ? { conflict: true } : {}) }, error.status);
      if (error instanceof z.ZodError)
        return studioJson({ error: "The request format was invalid. Your saved working is unchanged." }, 400);
      console.error("Studio service unavailable", error instanceof Error ? error.name : "Unknown error");
      return studioJson({ error: "Study Studio is temporarily unavailable. Your device copy is safe; please retry." }, 503);
    }
  };
}
