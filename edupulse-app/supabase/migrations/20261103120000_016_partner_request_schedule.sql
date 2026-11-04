-- Migration 016: Partner requests carry a proposed schedule
--
-- Reviewer feedback: accepting a partner request should immediately create the
-- study session instead of sending the recipient through a second "create
-- session" form. A request already carries the goal, meeting mode and meeting
-- link/point; this migration adds the proposed time so acceptance can create
-- the session in one step.
--
-- `study_session_id` links an accepted request to the session it created. The
-- link is nullable so requests created before this migration (or requests
-- accepted without a proposed time) keep working through the manual flow.

ALTER TABLE public.study_partner_requests
  ADD COLUMN IF NOT EXISTS proposed_starts_at timestamptz;

ALTER TABLE public.study_partner_requests
  ADD COLUMN IF NOT EXISTS proposed_duration_minutes integer;

ALTER TABLE public.study_partner_requests
  ADD COLUMN IF NOT EXISTS study_session_id uuid
    REFERENCES public.study_sessions(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'study_partner_requests_duration_check'
      AND conrelid = 'public.study_partner_requests'::regclass
  ) THEN
    ALTER TABLE public.study_partner_requests
      ADD CONSTRAINT study_partner_requests_duration_check
      CHECK (
        proposed_duration_minutes IS NULL
        OR proposed_duration_minutes BETWEEN 15 AND 480
      ) NOT VALID;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS study_partner_requests_session_idx
  ON public.study_partner_requests (study_session_id)
  WHERE study_session_id IS NOT NULL;

-- Helpful for dashboards that show "accepted requests that still need a time".
CREATE INDEX IF NOT EXISTS study_partner_requests_proposed_starts_idx
  ON public.study_partner_requests (proposed_starts_at)
  WHERE proposed_starts_at IS NOT NULL;
