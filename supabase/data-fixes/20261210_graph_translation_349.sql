-- Restore the reference image and its descriptions in the two copies of question 349.
-- The ESAT version trigger archives the old revision. Both import snapshots are backed up here.
DO $fix$
DECLARE
  esat public.esat_qb_questions;
  tmua public.tmua_qb_questions;
  original jsonb;
  bank_table text;
  patch jsonb := $copy${
  "prompt_html": "<p>The diagram shows the graph of \\(f(x)=2x+5\\).</p><p><img src=\"https://assets.thrivingscholars.com/images/tmua/6123d3d2-974e-476c-b39a-dc595a8e8862.png\" alt=\"Straight line crossing the y-axis at 5 and the x-axis at −2.5.\"></p><p>Which graph represents \\(g(x)=2(x-1)+5\\)?</p>",
  "page_assets": [
    "https://assets.thrivingscholars.com/images/tmua/6123d3d2-974e-476c-b39a-dc595a8e8862.png"
  ],
  "options": [
    {
      "html": "<p><img src=\"https://assets.thrivingscholars.com/images/tmua/b7d8771b-d0bf-4e5d-896d-2b02e9278c46.png\" alt=\"Straight line crossing the y-axis at 3 and the x-axis at −1.5.\"></p>",
      "label": "A",
      "assets": null
    },
    {
      "html": "<p><img src=\"https://assets.thrivingscholars.com/images/tmua/3741b232-4456-4e69-a7a7-6688e1231bc2.png\" alt=\"Straight line crossing the y-axis at 7 and the x-axis at −3.5.\"></p>",
      "label": "B",
      "assets": null
    },
    {
      "html": "<p><img src=\"https://assets.thrivingscholars.com/images/tmua/c8fb1aa1-d007-4e95-9314-077a4f0aa0e9.png\" alt=\"Straight line crossing the y-axis at 1 and the x-axis at −0.5.\"></p>",
      "label": "C",
      "assets": null
    },
    {
      "html": "<p><img src=\"https://assets.thrivingscholars.com/images/tmua/2c5c5adc-49ea-4e47-84ca-9298370a8f14.png\" alt=\"Straight line crossing the y-axis at 2 and the x-axis at −1.\"></p>",
      "label": "D",
      "assets": null
    }
  ],
  "solution_html": "<p>Since \\(g(x)=f(x-1)\\), the graph of \\(f\\) moves one unit to the right. Its x-intercept moves from \\((-2.5,0)\\) to \\((-1.5,0)\\).</p><p>Expanding gives \\(g(x)=2x+3\\), so the gradient is \\(2\\) and the y-intercept is \\((0,3)\\). Graph A has these intercepts.</p>",
  "nice_tip_html": "<p>Track where one axis crossing of the original line moves when you replace x with x − 1.</p>"
}$copy$::jsonb;
BEGIN
  SELECT * INTO STRICT esat FROM public.esat_qb_questions
    WHERE qid = 'ESAT-P1-0349-2C3B1A11' FOR UPDATE;
  SELECT * INTO STRICT tmua FROM public.tmua_qb_questions
    WHERE qid = 'TMUA-P1-0349-2C3B1A11' FOR UPDATE;

  FOREACH original IN ARRAY ARRAY[to_jsonb(esat), to_jsonb(tmua)] LOOP
    IF original->>'answer' IS DISTINCT FROM 'A'
       OR original #> '{source_json,question_assets}' IS DISTINCT FROM patch->'page_assets' THEN
      RAISE EXCEPTION 'Source image or key changed for %', original->>'qid';
    END IF;
    IF original @> patch THEN
      IF NOT (original->'source_json' @> patch)
         OR (original ? 'raw_json' AND NOT (original->'raw_json' @> patch
                                            AND original #> '{raw_json,source_json}' @> patch)) THEN
        RAISE EXCEPTION 'Inspect partially corrected source for %', original->>'qid';
      END IF;
      CONTINUE;
    END IF;
    IF md5(original->>'prompt_html') IS DISTINCT FROM 'ee2b4e6ce4dd00123b89215fc40f654e'
       OR md5(original->>'solution_html') IS DISTINCT FROM 'dbadfc36cf56bb5d541a09f324a47923'
       OR md5((original->'options')::text) IS DISTINCT FROM '28e805040c95b7330d5d4e26df045f46'
       OR original->'page_assets' IS DISTINCT FROM '["graph"]'::jsonb
       OR coalesce(original->>'nice_tip_html', '') <> '' THEN
      RAISE EXCEPTION 'Question % changed since the diagrams were reviewed', original->>'qid';
    END IF;
    bank_table := CASE WHEN original->>'qid' = esat.qid THEN 'esat_qb_questions' ELSE 'tmua_qb_questions' END;
    INSERT INTO public._question_fix_backups(fix_key, table_name, qid, row_data)
      VALUES ('20261210-graph-translation-349', bank_table, original->>'qid', original);
  END LOOP;

  UPDATE public.esat_qb_questions
    SET prompt_html = patch->>'prompt_html', page_assets = patch->'page_assets', options = patch->'options',
        solution_html = patch->>'solution_html', nice_tip_html = patch->>'nice_tip_html',
        source_json = source_json || patch,
        raw_json = raw_json || patch || jsonb_build_object('source_json', (raw_json->'source_json') || patch)
    WHERE id = esat.id AND prompt_html IS DISTINCT FROM patch->>'prompt_html';
  UPDATE public.tmua_qb_questions
    SET prompt_html = patch->>'prompt_html', page_assets = patch->'page_assets', options = patch->'options',
        solution_html = patch->>'solution_html', nice_tip_html = patch->>'nice_tip_html',
        source_json = source_json || patch, updated_at = now()
    WHERE qid = tmua.qid AND prompt_html IS DISTINCT FROM patch->>'prompt_html';
END;
$fix$;
