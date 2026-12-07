ALTER TABLE public.esat_question_reports
  ADD COLUMN notification_status text NOT NULL DEFAULT 'pending' CHECK(notification_status IN ('pending','sending','sent','failed')),
  ADD COLUMN notification_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN notification_started_at timestamptz,
  ADD COLUMN notified_at timestamptz;

CREATE FUNCTION public.esat_claim_report_notification(p_id uuid, p_retry boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE report public.esat_question_reports;
BEGIN
  UPDATE public.esat_question_reports SET notification_status='sending',
    notification_attempts=notification_attempts+1,notification_started_at=now()
  WHERE id=p_id AND (notification_status='pending' OR (p_retry AND
    (notification_status='failed' OR (notification_status='sending' AND notification_started_at < now()-interval '10 minutes'))))
  RETURNING * INTO report;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN to_jsonb(report);
END;
$$;
REVOKE ALL ON FUNCTION public.esat_claim_report_notification(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.esat_claim_report_notification(uuid,boolean) TO service_role;
