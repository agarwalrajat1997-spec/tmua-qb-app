-- Mathematical variables are case-sensitive: mu/M and Mu/m are distinct.
CREATE OR REPLACE FUNCTION public.esat_validate_and_version_question() RETURNS trigger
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
    SELECT count(DISTINCT upper(btrim(o->>'label'))), count(DISTINCT regexp_replace(btrim(o->>'html'), '\s+', '', 'g'))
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
