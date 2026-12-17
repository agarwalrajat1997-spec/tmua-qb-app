import type { SupabaseClient } from "@supabase/supabase-js";
import type { Programme } from "../../app/_components/tour/steps";

// Existing paid enrolments with prior answers keep their normal entry.
// A trial or a new registration needs a dismissal even if a question has
// already been viewed. Use the enrolment date, not mutable activity dates.
const rollout = "2026-12-17T18:45:00Z";
type Viewer = { id: string; email: string };
const products = (exam: Programme) => [
  exam + "-question-bank", exam === "tmua" ? "practice-tests" : "esat-practice-tests",
];

export function tourReceipt(exam: Programme, id: string) {
  // The old v1 “seen” flag was written on opening, even for skipped tours.
  return { user_id: id, product: "portal-tour", key: exam + "-v2" };
}

export async function studyAccess(db: SupabaseClient, exam: Programme, email: string): Promise<{ access_source: string | null; created_at: string }[]> {
  const { data, error } = await db.from("student_access")
    .select("product,access_source,created_at").ilike("email", email).eq("approved", true)
    .in("product", products(exam)).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .retry(false);
  if (error) throw error;
  return data || [];
}

export async function tourStatus(db: SupabaseClient, exam: Programme, viewer: Viewer) {
  const saved = await db.from("user_progress").select("data").match(tourReceipt(exam, viewer.id))
    .maybeSingle().retry(false);
  if (saved.error) throw saved.error;
  if (saved.data?.data?.completed === true) return { completed: true, required: false };

  const access = await studyAccess(db, exam, viewer.email);
  if (!access.length) throw new Error("Study access unavailable");
  if (access.some(row => row.access_source === exam + "_free_trial") ||
      access.every(row => Date.parse(row.created_at) >= Date.parse(rollout))) {
    return { completed: false, required: true };
  }

  const attempts = db.from("practice_test_attempts").select("id").eq("user_id", viewer.id);
  const [bank, tests] = await Promise.all([
    db.from("qb_progress").select("id").eq("user_id", viewer.id).eq("product", exam + "-question-bank")
      .in("status", ["correct", "wrong", "answered", "attempted"])
      .limit(1).retry(false),
    (exam === "esat" ? attempts.like("test_id", "esat-%") :
      attempts.or("test_id.like.tmua-*,test_id.like.full-*,test_id.like.p1-mock-*,test_id.like.p2-mock-*"))
      .limit(1).retry(false),
  ]);
  if (bank.error || tests.error) throw bank.error || tests.error;
  return { completed: false, required: !(bank.data?.length || tests.data?.length) };
}
