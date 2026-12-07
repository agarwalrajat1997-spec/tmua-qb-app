-- Final post-release check: the floor-function area item belongs in Maths 2.
-- No answer, options or progress changes. Preserve the reviewed version first.
DO $$
DECLARE old_row public.esat_qb_questions; new_tags text[]; revised_source jsonb;
BEGIN
  SELECT * INTO old_row FROM public.esat_qb_questions WHERE qid='ESAT-P1-0753-B301C6E3' FOR UPDATE;
  IF old_row.content_version<>2 OR old_row.paper<>'ESAT Mathematics 1' THEN
    RAISE EXCEPTION 'Area classification changed since review; inspect before applying';
  END IF;
  INSERT INTO public._question_fix_backups(fix_key,table_name,qid,row_data)
  VALUES('esat-audit-2026-12-07-classification','esat_qb_questions',old_row.qid,to_jsonb(old_row));
  new_tags:=array_replace(old_row.tags,'ESAT Mathematics 1','ESAT Mathematics 2');
  revised_source:=coalesce(old_row.source_json,'{}')||jsonb_build_object('paper','ESAT Mathematics 2','tags',new_tags,
    'esat_math_classification',jsonb_build_object('proposed_paper','ESAT Mathematics 2','verification_pass',true,
    'requires_manual_review',false,'review_scope','module classification only','reviewed_at',now(),
    'classifier_version','esat-audit-2026-12-07','reason','Floor-function area between curves belongs in Mathematics 2.'));
  UPDATE public.esat_qb_questions SET paper='ESAT Mathematics 2',tags=new_tags,source_json=revised_source,
    raw_json=CASE WHEN jsonb_typeof(raw_json)='object' THEN raw_json||jsonb_build_object('paper','ESAT Mathematics 2','tags',new_tags,'source_json',revised_source) ELSE raw_json END,
    review_notes=coalesce(review_notes,'')||' Floor-function area between curves classified in Mathematics 2.'
  WHERE qid=old_row.qid;
  UPDATE public.esat_qb_questions SET review_status='targeted_review' WHERE qid=old_row.qid;
  INSERT INTO public.esat_question_reviews(qid,content_version,scope,outcome,evidence,reviewer,fix_key)
  SELECT qid,content_version,'module classification','passed','Floor-function area between curves belongs in Mathematics 2.','Codex targeted classification review','esat-audit-2026-12-07-classification'
  FROM public.esat_qb_questions WHERE qid=old_row.qid;
  INSERT INTO public.esat_question_reviews(qid,content_version,scope,outcome,evidence,reviewer,fix_key)
  SELECT qid,content_version,'full independent content review','needs_review','Module correction does not imply full independent content approval.','Legacy evidence inventory','esat-audit-2026-12-07-classification'
  FROM public.esat_qb_questions WHERE qid=old_row.qid;
END;
$$;
