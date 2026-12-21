import "server-only";
import { supabaseServer } from "@/utils/supabase/server";
import { supabaseAdmin } from "@/src/lib/supabaseAdmin";
import { isMissingSession, withServiceTimeout } from "@/lib/auth/service-recovery";
import type { Bank, Summary } from "./model";
import type { Row } from "@/lib/myp/catalog";

// The browser never receives a service key, queries a table directly or supplies its identity.
export async function membership() {
  try {
    const client = await supabaseServer();
    const { data: { user }, error } = await client.auth.getUser();
    if (error && !isMissingSession(error)) return { state:"offline" } as const;
    if (!user?.email || !user.email_confirmed_at || user.is_anonymous)
      return { state:"signin" } as const;
    const db = supabaseAdmin();
    const email = user.email.trim().toLowerCase();
    const result = await withServiceTimeout(db.from("myp_access")
      .select("active,expires_at").eq("email",email).maybeSingle());
    if (result.error) return {state:"offline"} as const;
    const grant = result.data;
    if (!grant?.active || (grant.expires_at && !(Date.parse(grant.expires_at) > Date.now())))
      return {state:"waiting",email} as const;
    return {state:"ok",db,email,userId:user.id} as const;
  } catch { return { state:"offline" } as const; }
}

type Member = Extract<Awaited<ReturnType<typeof membership>>, {state:"ok"}>;

// Keyset pagination avoids a silent cut-off when the bank exceeds the Data API row limit.
async function pages<T>(load:(after:string)=>PromiseLike<{data:T[]|null;error:unknown}>, key:(item:T)=>string) {
  const rows:T[] = [];
  let cursor = "";
  for (;;) {
    const {data,error} = await withServiceTimeout(load(cursor));
    if (error || !data) throw new Error("Unable to read MYP data");
    if (!data.length) return rows;
    rows.push(...data);
    cursor = key(data[data.length-1]);
    if (data.length < 500) return rows;
  }
}

export async function loadBank({db,email,userId}:Member):Promise<Bank> {
  const [pref, objectives, questions, results, saved] = await Promise.all([
    withServiceTimeout(db.from("myp_profiles").select("year,course").eq("user_id", userId).maybeSingle()),
    withServiceTimeout(db.from("myp_objectives").select("id,unit_name,topic,objective").order("sort_order")),
    pages<Summary>(after=>db.from("myp_questions")
      .select("id,objective_id,title,level,criterion,marks").eq("status","published")
      .gt("id",after).order("id").limit(500),q=>q.id),
    pages<{question_id:string;score:number}>(after=>db.from("myp_latest_scores")
      .select("question_id,score").eq("user_id",userId)
      .gt("question_id",after).order("question_id").limit(500),r=>r.question_id),
    withServiceTimeout(db.from("myp_saved_objectives").select("objective_id").eq("user_id",userId))
  ]);
  if (saved.error || pref.error || objectives.error || !objectives.data?.length) throw new Error("MYP data unavailable");
  const live = new Set(questions.map(q=>q.id));
  return {email, saved:(saved.data??[]).map(r=>r.objective_id), profile:pref.data, objectives:objectives.data as Row[], questions,
    scores:Object.fromEntries(results.filter(r=>live.has(r.question_id)).map(r=>[r.question_id,r.score]))};
}
