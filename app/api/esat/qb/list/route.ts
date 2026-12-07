import {
  ESAT_TABLE_CANDIDATES,
  adminClient,
  normaliseQuestion,
  requireESATAccess,
} from "../_server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ESAT_META_COLUMNS = [
  "id",
  "qid",
  "display_order",
  "paper_question_number",
  "kind",
  "paper",
  "topic",
  "subtopic",
  "difficulty",
  "tags",
  "is_active",
  "content_version",
  "attempts_invalid_before",
].join(",");

const PAGE_SIZE = 1000;
const MAX_ROWS = 5000;

function noStoreJson(payload: any, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "Pragma": "no-cache",
      "Expires": "0",
      ...(status === 503 ? { "Retry-After": "30" } : {}),
    },
  });
}

async function loadAllActiveRows(supabase: any, table: string) {
  const allRows: any[] = [];

  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from(table)
      .select(ESAT_META_COLUMNS)
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("qid", { ascending: true })
      .range(from, to)
      .retry(false);

    if (error) {
      return { rows: null, error };
    }

    const batch = data || [];
    allRows.push(...batch);

    if (batch.length < PAGE_SIZE) break;
  }

  return { rows: allRows, error: null };
}

export async function GET() {
  const access = await requireESATAccess();
  if (!access.ok) return access.response;

  const supabase = adminClient();
  let lastError: any = null;

  for (const table of ESAT_TABLE_CANDIDATES) {
    const { rows, error } = await loadAllActiveRows(supabase, table);

    if (error) {
      lastError = error;
      if (!["42P01", "PGRST205"].includes(String(error.code))) {
        return noStoreJson({ ok: false, error: "Question service temporarily unavailable. Please retry." }, 503);
      }
      continue;
    }

    const { data: aliasRows, error: aliasError } = await supabase.from('esat_question_aliases').select('alias,canonical_qid').retry(false);
    if (aliasError) return noStoreJson({ ok: false, error: 'Question identities temporarily unavailable.' }, 503);
    const aliases = new Map<string, string[]>();
    for (const row of aliasRows || []) aliases.set(row.canonical_qid, [...(aliases.get(row.canonical_qid) || []), row.alias]);
    const questions = (rows || []).map((row: any, index: number) => {
      const q = normaliseQuestion(row, index);

      return {
        qid: q.qid,
        id: q.id,
        display_order: index + 1,
        original_index: index + 1,
        db_display_order: q.display_order,
        paper_question_number: q.paper_question_number,
        paper: q.paper,
        topic: q.topic,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        tags: q.tags ?? [],
        kind: q.kind ?? "question",
        aliases: aliases.get(q.qid) || [],
        content_version: row.content_version,
        attempts_invalid_before: row.attempts_invalid_before,
      };
    });

    return noStoreJson({
      ok: true,
      table,
      total: questions.length,
      user_id: access.user.id,
      questions,
      items: questions,
    });
  }

  console.error("ESAT question catalogue unavailable", lastError);
  return noStoreJson({ ok: false, error: "Question service temporarily unavailable. Please retry." }, 503);
}
