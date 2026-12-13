import { z } from "zod/v3";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingSession } from "@/lib/auth/service-recovery";

export const dynamic = "force-dynamic";
const examSchema = z.enum(["tmua", "esat"]);
const writeSchema = z.object({ exam: examSchema, expectedUserId: z.string().uuid() }).strict();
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

  // Use the student's RLS session. A tour has its own namespace, independent of
  // answers, notebooks, test attempts and prediction inputs.
  const product = "portal-tour";
  const key = exam + "-v1";
  const identity = { user_id: user.id, product };
  if (input) {
    // Claim the first presentation once. Closing or leaving the tab before
    // the last step must never cause this introduction to run again.
    const saved = await db.from("user_progress").upsert({
      ...identity, key, email: user.email.toLowerCase(), data: { seen: true }, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,product,key", ignoreDuplicates: true }).select("key").retry(false);
    if (saved.error) return unavailable();
    return reply({ viewerId: user.id, show: !!saved.data?.length });
  }

  const saved = await db.from("user_progress").select("key")
    .match(identity).eq("key", key).maybeSingle().retry(false);
  if (saved.error) return unavailable();
  if (saved.data) return reply({ viewerId: user.id, seen: true });

  // Don't force an introductory tour on students already practising this exam.
  const attempts = db.from("practice_test_attempts").select("id").eq("user_id", user.id);
  const [bank, tests] = await Promise.all([
    db.from("qb_progress").select("id").eq("user_id", user.id).eq("product", exam + "-question-bank").limit(1).retry(false),
    (exam === "esat" ? attempts.like("test_id", "esat-%") :
      attempts.or("test_id.like.tmua-*,test_id.like.full-*,test_id.like.p1-mock-*,test_id.like.p2-mock-*")).limit(1).retry(false),
  ]);
  if (bank.error || tests.error) return unavailable();
  return reply({ viewerId: user.id, seen: !!(bank.data?.length || tests.data?.length) });
}

async function respond(request: Request) {
  try { return await handle(request); } catch { return unavailable(); }
}
export const GET = respond;
export const PUT = respond;
