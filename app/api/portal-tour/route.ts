import { studyAccess, tourReceipt, tourStatus } from "@/lib/server/portal-tour";
import { z } from "zod/v3";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingSession } from "@/lib/auth/service-recovery";

export const dynamic = "force-dynamic";
const examSchema = z.enum(["tmua", "esat"]);
const writeSchema = z.object({ exam: examSchema, expectedUserId: z.string().uuid(), action: z.literal("skip") }).strict();
const reply = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
});
const unavailable = () => reply({ error: "Tour progress is temporarily unavailable." }, 503);

function sameOrigin(request: Request) {
  try {
    const origin = new URL(request.headers.get("origin") || "");
    return ["http:", "https:"].includes(origin.protocol) &&
      origin.origin === request.headers.get("origin") &&
      origin.host === (request.headers.get("host") || new URL(request.url).host) &&
      request.headers.get("sec-fetch-site") !== "cross-site";
  } catch { return false; }
}

async function handle(request: Request) {
  const writing = request.method === "PUT";
  if (writing && !sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  const input = writing ? writeSchema.safeParse(await request.json().catch(() => null)).data : undefined;
  const exam = writing ? input?.exam : examSchema.safeParse(new URL(request.url).searchParams.get("exam")).data;
  if (!exam) return reply({ error: "Invalid tour request." }, 400);

  const db = await createSupabaseServerClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error && !isMissingSession(error)) return unavailable();
  if (!user?.email) return reply({ error: "Sign in to the portal." }, 401);
  if (input && user.id !== input.expectedUserId) return reply({ error: "Account changed." }, 409);

  const viewer = { id: user.id, email: user.email.toLowerCase() };
  if (!input) {
    const status = await tourStatus(db, exam, viewer);
    return reply({ viewerId: viewer.id, ...status });
  }

  if (!(await studyAccess(db, exam, viewer.email)).length) return reply({ error: "Access expired." }, 403);
  // Store the explicit dismissal once. Merely rendering a tour, refreshing or
  // closing a tab does not consume the introduction. Duplicate saves are safe.
  const saved = await db.from("user_progress").upsert({
    ...tourReceipt(exam, viewer.id), email: viewer.email,
    data: { completed: true, action: input.action }, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,product,key" }).select("data").single().retry(false);
  if (saved.error || saved.data?.data?.completed !== true) return unavailable();
  return reply({ viewerId: viewer.id, completed: true, required: false });
}

async function respond(request: Request) {
  try { return await handle(request); } catch { return unavailable(); }
}
export const GET = respond;
export const PUT = respond;
