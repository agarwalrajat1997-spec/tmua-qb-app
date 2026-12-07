-- ESAT content is served only by the entitlement-checked server API.
DROP POLICY IF EXISTS "Public read active ESAT QB questions" ON public.esat_qb_questions;
REVOKE ALL ON public.esat_qb_questions FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.esat_qb_public_list_page(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public."ESAT_qb_public_list_page"(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.esat_qb_questions TO service_role;
GRANT EXECUTE ON FUNCTION public.esat_qb_public_list_page(integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public."ESAT_qb_public_list_page"(integer, integer) TO service_role;

ALTER TABLE public.esat_qb_questions
  ADD COLUMN IF NOT EXISTS content_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'needs_review'
    CHECK (review_status IN ('needs_review','targeted_review','approved','retired')),
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS attempts_invalid_before timestamptz;

CREATE TABLE public.esat_question_versions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id uuid NOT NULL REFERENCES public.esat_qb_questions(id),
  qid text NOT NULL,
  content_version integer NOT NULL,
  snapshot jsonb NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, content_version)
);
CREATE TABLE public.esat_question_aliases (
  alias text PRIMARY KEY,
  canonical_qid text NOT NULL REFERENCES public.esat_qb_questions(qid),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (alias <> canonical_qid)
);
CREATE TABLE public.esat_question_reviews (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  qid text NOT NULL REFERENCES public.esat_qb_questions(qid),
  content_version integer NOT NULL,
  scope text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('passed','needs_review','retired')),
  evidence text NOT NULL,
  reviewer text NOT NULL,
  fix_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(qid, content_version, scope, fix_key)
);

-- All historical verification flags remain visible as legacy evidence. They do
-- not imply a fresh full-content review. New/changed active content must satisfy
-- structural checks; a content edit also invalidates its prior review approval.
CREATE FUNCTION public.esat_validate_and_version_question() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE changed boolean := true; labels integer; bodies integer; option_count integer;
BEGIN
  IF TG_OP='UPDATE' THEN
    changed := (to_jsonb(NEW) - ARRAY['updated_at','review_status','review_notes','answer_verified','checker_flags','content_version','attempts_invalid_before'])
      IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['updated_at','review_status','review_notes','answer_verified','checker_flags','content_version','attempts_invalid_before']);
    IF changed THEN
      INSERT INTO public.esat_question_versions(question_id,qid,content_version,snapshot)
      VALUES(OLD.id,OLD.qid,OLD.content_version,to_jsonb(OLD));
      NEW.content_version := OLD.content_version + 1;
      NEW.review_status := CASE WHEN NEW.is_active IS FALSE THEN 'retired' ELSE 'needs_review' END;
    ELSE
      NEW.content_version := OLD.content_version;
    END IF;
  ELSE
    NEW.content_version := 1;
    NEW.review_status := CASE WHEN NEW.is_active IS FALSE THEN 'retired' ELSE 'needs_review' END;
  END IF;
  IF changed AND NEW.is_active THEN
    IF nullif(btrim(NEW.prompt_html),'') IS NULL OR nullif(btrim(NEW.solution_html),'') IS NULL THEN
      RAISE EXCEPTION 'ESAT active content requires a prompt and a solution';
    END IF;
    IF jsonb_typeof(NEW.options) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'ESAT options must be an array';
    END IF;
    option_count := jsonb_array_length(NEW.options);
    SELECT count(DISTINCT upper(btrim(o->>'label'))), count(DISTINCT regexp_replace(lower(btrim(o->>'html')), '\s+', '', 'g'))
      INTO labels, bodies FROM jsonb_array_elements(NEW.options) o;
    IF option_count < 2 OR option_count > 12 OR labels <> option_count OR bodies <> option_count
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.options) o WHERE nullif(btrim(o->>'label'),'') IS NULL OR nullif(btrim(o->>'html'),'') IS NULL)
      OR (SELECT count(*) FROM jsonb_array_elements(NEW.options) o WHERE upper(btrim(o->>'label'))=upper(btrim(NEW.answer))) <> 1 THEN
      RAISE EXCEPTION 'ESAT requires distinct labelled options and exactly one valid answer key';
    END IF;
    IF NEW.prompt_html ~* '<svg\M' OR NEW.options::text ~* '<svg\M' THEN
      RAISE EXCEPTION 'ESAT diagrams must use reviewed image assets, not inline SVG';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.esat_validate_and_version_question() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER esat_question_version_guard BEFORE INSERT OR UPDATE ON public.esat_qb_questions
  FOR EACH ROW EXECUTE FUNCTION public.esat_validate_and_version_question();

CREATE TABLE public.esat_question_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  user_id uuid NOT NULL,
  user_email text NOT NULL,
  qid text NOT NULL REFERENCES public.esat_qb_questions(qid),
  content_version integer NOT NULL,
  question_snapshot jsonb NOT NULL,
  report_text text NOT NULL CHECK(length(report_text) BETWEEN 5 AND 4000),
  context jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','dismissed')),
  owner_email text,
  resolution text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  UNIQUE(user_id,request_id)
);
CREATE INDEX esat_reports_status_created ON public.esat_question_reports(status,created_at DESC);
CREATE INDEX esat_reports_user_created ON public.esat_question_reports(user_id,created_at DESC);
CREATE TABLE public.esat_question_report_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report_id uuid NOT NULL REFERENCES public.esat_question_reports(id),
  actor_email text NOT NULL,
  previous_status text NOT NULL,
  status text NOT NULL,
  owner_email text,
  resolution text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Called only by the service-role API after verifying the student's entitlement.
-- Serialize per-user inserts so the rate limit remains effective under races.
CREATE FUNCTION public.esat_submit_question_report(p_user_id uuid,p_user_email text,p_qid text,p_request_id uuid,p_report_text text,p_context jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE existing public.esat_question_reports; question public.esat_qb_questions; report public.esat_question_reports; snapshot jsonb; displayed_version integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  SELECT * INTO existing FROM public.esat_question_reports WHERE user_id=p_user_id AND request_id=p_request_id;
  IF FOUND THEN
    IF existing.qid<>p_qid OR existing.report_text<>btrim(p_report_text) THEN
      RAISE EXCEPTION 'Request identifier already used' USING ERRCODE='22023';
    END IF;
    RETURN jsonb_build_object('report_id',existing.id,'created_at',existing.created_at);
  END IF;
  IF (SELECT count(*) FROM public.esat_question_reports WHERE user_id=p_user_id AND created_at>now()-interval '1 hour')>=20 THEN
    RAISE EXCEPTION 'Report rate limit reached' USING ERRCODE='P0429';
  END IF;
  SELECT * INTO question FROM public.esat_qb_questions WHERE qid=p_qid AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active question not found' USING ERRCODE='P0404'; END IF;
  displayed_version := coalesce((p_context->>'displayed_content_version')::integer,question.content_version);
  snapshot := to_jsonb(question);
  IF displayed_version <> question.content_version THEN
    SELECT v.snapshot INTO snapshot FROM public.esat_question_versions v WHERE v.question_id=question.id AND v.content_version=displayed_version;
    IF snapshot IS NULL THEN RAISE EXCEPTION 'Question version not found' USING ERRCODE='22023'; END IF;
  END IF;
  INSERT INTO public.esat_question_reports(request_id,user_id,user_email,qid,content_version,question_snapshot,report_text,context)
  VALUES(p_request_id,p_user_id,p_user_email,p_qid,displayed_version,
    snapshot - ARRAY['source_json','raw_json','review_notes','checker_flags'],btrim(p_report_text),coalesce(p_context,'{}')) RETURNING * INTO report;
  RETURN jsonb_build_object('report_id',report.id,'created_at',report.created_at);
END;
$$;
REVOKE ALL ON FUNCTION public.esat_submit_question_report(uuid,text,text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.esat_submit_question_report(uuid,text,text,uuid,text,jsonb) TO service_role;

CREATE FUNCTION public.esat_update_question_report(p_id uuid,p_expected_updated_at timestamptz,p_actor_email text,p_status text,p_owner_email text,p_resolution text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous public.esat_question_reports;
BEGIN
  SELECT * INTO previous FROM public.esat_question_reports WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR previous.updated_at<>p_expected_updated_at THEN RETURN false; END IF;
  IF p_status IN ('resolved','dismissed') AND length(btrim(p_resolution))<5 THEN
    RAISE EXCEPTION 'A resolution note is required' USING ERRCODE='22023';
  END IF;
  UPDATE public.esat_question_reports SET status=p_status,owner_email=nullif(btrim(p_owner_email),''),resolution=p_resolution,updated_at=now(),resolved_at=CASE WHEN p_status IN ('resolved','dismissed') THEN now() ELSE NULL END WHERE id=p_id;
  INSERT INTO public.esat_question_report_events(report_id,actor_email,previous_status,status,owner_email,resolution)
    VALUES(p_id,p_actor_email,previous.status,p_status,nullif(btrim(p_owner_email),''),p_resolution);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.esat_update_question_report(uuid,timestamptz,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.esat_update_question_report(uuid,timestamptz,text,text,text,text) TO service_role;

ALTER TABLE public.esat_question_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esat_question_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esat_question_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esat_question_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esat_question_report_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.esat_question_versions,public.esat_question_aliases,public.esat_question_reviews,public.esat_question_reports,public.esat_question_report_events FROM anon,authenticated;
GRANT ALL ON public.esat_question_versions,public.esat_question_aliases,public.esat_question_reviews,public.esat_question_reports,public.esat_question_report_events TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.esat_question_versions_id_seq,public.esat_question_reviews_id_seq,public.esat_question_report_events_id_seq TO service_role;
