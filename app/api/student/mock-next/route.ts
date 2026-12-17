import { createSupabaseServerClient } from "@/lib/supabase/server";

const empty = { bank: false, practice: false, trial: false };

function response(data = empty, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

// This only chooses what to display. The existing bank and test gates still authorise access.
export async function GET(request: Request) {
  const exam = new URL(request.url).searchParams.get("exam");
  if (exam !== "tmua" && exam !== "esat") return response(empty, 400);

  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    const email = user?.email?.trim().toLowerCase();
    if (authError || !email) return response(empty, 401);

    const bank = exam + "-question-bank";
    const practice = exam === "tmua" ? "practice-tests" : "esat-practice-tests";
    const { data, error } = await client.from("student_access")
      .select("email,product,access_source,expires_at")
      .ilike("email", email)
      .in("product", [bank, practice])
      .eq("approved", true)
      .retry(false);
    if (error || !data) return response(empty, 503);
    const rows: { email: string; product: string; access_source: string | null; expires_at: string | null }[] = data;
    const active = rows.filter(row => row.email?.toLowerCase() === email &&
      (row.expires_at === null || Date.parse(row.expires_at) > Date.now()));
    const hasBank = active.some(row => row.product === bank);
    return response({
      bank: hasBank,
      practice: active.some(row => row.product === practice),
      trial: hasBank && active.every(row => row.access_source === exam + "_free_trial"),
    });
  } catch {
    return response(empty, 503);
  }
}
