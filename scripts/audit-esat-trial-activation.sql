-- Read-only ESAT trial audit, run as an authorised database operator.
-- Rolling three months, UTC. Group by start month. Only count activity
-- inside each trial. A send marker does not prove receipt or a guide send.
-- An existing account may have confirmed its address before this trial.
-- A current progress snapshot is mutable and cannot reconstruct every attempt.
WITH trials AS (
  SELECT t.started_at, t.expires_at, t.started_email_sent_at,
         u.id AS user_id, u.email_confirmed_at
  FROM public.esat_free_trials AS t
  LEFT JOIN auth.users AS u
    ON lower(u.email) = lower(t.email) AND u.deleted_at IS NULL
  WHERE t.started_at >= now() - interval '3 months' AND t.started_at <= now()
), activity AS (
  SELECT t.*,
         EXISTS (
           SELECT 1 FROM public.tmua_qb_attempt_events AS e
           WHERE e.user_id = t.user_id AND e.product = 'esat-question-bank'
             AND e.history_quality = 'observed' AND e.status IN ('correct','wrong')
             AND e.attempted_at >= t.started_at AND e.attempted_at < t.expires_at
         ) AS answered,
         EXISTS (
           SELECT 1 FROM public.qb_progress AS p
           WHERE p.user_id = t.user_id AND p.product = 'esat-question-bank'
             AND p.status IN ('correct','wrong')
             AND p.updated_at >= t.started_at AND p.updated_at < t.expires_at
         ) AS graded_snapshot
  FROM trials AS t
)
SELECT date_trunc('month', started_at AT TIME ZONE 'UTC')::date AS cohort,
       count(*) AS trials,
       count(started_email_sent_at) AS sign_in_send_markers,
       count(*) FILTER (WHERE email_confirmed_at < started_at) AS already_confirmed,
       count(*) FILTER (WHERE email_confirmed_at >= started_at
                        AND email_confirmed_at < expires_at) AS confirmed_in_trial,
       count(*) FILTER (WHERE answered) AS observed_answer_in_trial,
       count(*) FILTER (WHERE graded_snapshot AND NOT answered) AS snapshot_only,
       count(*) FILTER (WHERE expires_at > now()) AS window_still_open
FROM activity GROUP BY 1 ORDER BY 1;

-- A current-format answer submission should have a matching observed event.
-- No submission ID often means legacy state or a progress-only update.
-- Neither snapshot count measures the total number of answers submitted.
WITH graded AS (
  SELECT p.*, p.submission_id LIKE 'esat-qid-v1|%' AS current_format
  FROM public.qb_progress AS p
  WHERE p.product = 'esat-question-bank' AND p.status IN ('correct','wrong')
    AND p.updated_at >= now() - interval '3 months' AND p.updated_at <= now()
)
SELECT date_trunc('month', p.updated_at AT TIME ZONE 'UTC')::date AS updated_month,
       count(*) AS graded_snapshots,
       count(*) FILTER (WHERE p.submission_id IS NULL) AS without_submission_id,
       count(*) FILTER (WHERE p.current_format) AS current_format_submissions,
       count(*) FILTER (WHERE p.current_format AND NOT EXISTS (
         SELECT 1 FROM public.tmua_qb_attempt_events AS e
         WHERE e.product = p.product AND e.user_id = p.user_id
           AND e.question_id = p.question_id AND e.submission_id = p.submission_id
           AND e.history_quality = 'observed'
       )) AS current_format_missing_event
FROM graded AS p GROUP BY 1 ORDER BY 1;
