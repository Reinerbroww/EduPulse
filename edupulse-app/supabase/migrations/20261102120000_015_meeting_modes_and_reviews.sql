-- Migration 015: Meeting modes, meeting points, and peer session reviews
--
-- Reviewer feedback asked for three things:
--   1. A meeting point (lokasi) for in-person mentor services.
--   2. Both online and offline meeting details for every learning format
--      (group sessions, partner sessions, and mentoring).
--   3. A rating/review system for sessions so learners can judge trust and
--      learning experience before studying with someone.
--
-- The app stores machine values (online / in_person) and renders Indonesian
-- labels in the UI, matching the existing status-label convention.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Mentor services: online link + in-person meeting point
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.mentor_services
  ADD COLUMN IF NOT EXISTS meeting_url text;

ALTER TABLE public.mentor_services
  ADD COLUMN IF NOT EXISTS meeting_location text;

-- NOT VALID lets existing services (created before this migration) stay as-is,
-- while every new or updated row must include the detail required by its mode.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'mentor_services_meeting_details_check'
      AND conrelid = 'public.mentor_services'::regclass
  ) THEN
    ALTER TABLE public.mentor_services
      ADD CONSTRAINT mentor_services_meeting_details_check
      CHECK (
        (
          delivery_mode = 'online_external'
          AND meeting_url IS NOT NULL
          AND btrim(meeting_url) <> ''
        )
        OR (
          delivery_mode = 'in_person'
          AND meeting_location IS NOT NULL
          AND btrim(meeting_location) <> ''
        )
      ) NOT VALID;
  END IF;
END
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Mentoring bookings: snapshot meeting details at booking time
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.mentor_bookings
  ADD COLUMN IF NOT EXISTS meeting_url_snapshot text;

ALTER TABLE public.mentor_bookings
  ADD COLUMN IF NOT EXISTS meeting_location_snapshot text;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Study sessions: online/offline mode + meeting point
--    Group sessions and partner sessions share this table.
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.study_sessions
  ADD COLUMN IF NOT EXISTS delivery_mode text NOT NULL DEFAULT 'online';

ALTER TABLE public.study_sessions
  ADD COLUMN IF NOT EXISTS meeting_location text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'study_sessions_delivery_mode_check'
      AND conrelid = 'public.study_sessions'::regclass
  ) THEN
    ALTER TABLE public.study_sessions
      ADD CONSTRAINT study_sessions_delivery_mode_check
      CHECK (delivery_mode IN ('online','in_person'));
  END IF;
END
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Partner requests: preferred mode + optional meeting details
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.study_partner_requests
  ADD COLUMN IF NOT EXISTS preferred_mode text NOT NULL DEFAULT 'online';

ALTER TABLE public.study_partner_requests
  ADD COLUMN IF NOT EXISTS meeting_url text;

ALTER TABLE public.study_partner_requests
  ADD COLUMN IF NOT EXISTS meeting_location text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'study_partner_requests_preferred_mode_check'
      AND conrelid = 'public.study_partner_requests'::regclass
  ) THEN
    ALTER TABLE public.study_partner_requests
      ADD CONSTRAINT study_partner_requests_preferred_mode_check
      CHECK (preferred_mode IN ('online','in_person'));
  END IF;
END
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Peer reviews for study sessions
--    One review per reviewer per session per participant. Mentor sessions keep
--    using mentor_feedback; this table covers partner and group sessions.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.study_session_reviews (
  id               uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  study_session_id uuid NOT NULL REFERENCES public.study_sessions(id) ON DELETE CASCADE,
  reviewer_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewee_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating           smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment          text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_self_session_review CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT one_review_per_session_pair UNIQUE (
    study_session_id, reviewer_id, reviewee_id
  )
);

CREATE INDEX IF NOT EXISTS study_session_reviews_reviewee_idx
  ON public.study_session_reviews (reviewee_id, created_at DESC);

CREATE INDEX IF NOT EXISTS study_session_reviews_session_idx
  ON public.study_session_reviews (study_session_id);

CREATE INDEX IF NOT EXISTS study_session_reviews_reviewer_idx
  ON public.study_session_reviews (reviewer_id);

DROP TRIGGER IF EXISTS study_session_reviews_updated_at
  ON public.study_session_reviews;
CREATE TRIGGER study_session_reviews_updated_at
  BEFORE UPDATE ON public.study_session_reviews
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.study_session_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY study_session_reviews_select ON public.study_session_reviews
  FOR SELECT TO authenticated
  USING (
    reviewer_id = auth.uid()
    OR reviewee_id = auth.uid()
    OR public.is_profile_discoverable(reviewee_id)
    OR public.is_moderator()
  );

-- Only confirmed/attended participants may review another confirmed/attended
-- participant, and only after the session has ended (or was marked completed).
CREATE POLICY study_session_reviews_insert ON public.study_session_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid()
    AND reviewer_id <> reviewee_id
    AND EXISTS (
      SELECT 1
      FROM public.study_sessions s
      JOIN public.study_session_members reviewer
        ON reviewer.session_id = s.id
       AND reviewer.user_id = auth.uid()
      JOIN public.study_session_members reviewee
        ON reviewee.session_id = s.id
       AND reviewee.user_id = study_session_reviews.reviewee_id
      WHERE s.id = study_session_reviews.study_session_id
        AND reviewer.status IN ('confirmed','attended')
        AND reviewee.status IN ('confirmed','attended')
        AND (s.status = 'completed' OR s.ends_at <= now())
    )
  );

CREATE POLICY study_session_reviews_update ON public.study_session_reviews
  FOR UPDATE TO authenticated
  USING (reviewer_id = auth.uid())
  WITH CHECK (reviewer_id = auth.uid());

CREATE POLICY study_session_reviews_delete ON public.study_session_reviews
  FOR DELETE TO authenticated
  USING (reviewer_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Public trust summary
--    Aggregates peer reviews and mentor feedback without exposing private
--    mentor feedback rows to other learners.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_review_summaries(p_user_ids uuid[])
RETURNS TABLE (
  user_id uuid,
  review_count bigint,
  average_rating numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ratings AS (
    SELECT reviewee_id AS user_id, rating::numeric AS rating
    FROM public.study_session_reviews
    WHERE reviewee_id = ANY(p_user_ids)
    UNION ALL
    SELECT mentor_id AS user_id, rating::numeric AS rating
    FROM public.mentor_feedback
    WHERE mentor_id = ANY(p_user_ids)
  )
  SELECT
    ids.user_id,
    COUNT(r.rating) AS review_count,
    COALESCE(ROUND(AVG(r.rating), 2), 0) AS average_rating
  FROM unnest(p_user_ids) AS ids(user_id)
  LEFT JOIN ratings r ON r.user_id = ids.user_id
  GROUP BY ids.user_id;
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_review_summaries(uuid[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_review_summaries(uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_user_review_summaries(uuid[]) TO authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Atomic booking RPC now snapshots meeting details too
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_booking_with_slot_reservation(
  p_mentor_id uuid,
  p_service_id uuid,
  p_availability_slot_id uuid,
  p_learning_goal_id uuid DEFAULT NULL,
  p_learner_objective text DEFAULT NULL,
  p_notes text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_learner_id uuid := auth.uid();
  v_slot record;
  v_service record;
  v_booking_id uuid;
  v_error text;
BEGIN
  IF v_learner_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_authenticated');
  END IF;

  IF NOT public.can_use_mentoring(v_learner_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'mentoring_not_allowed_for_age');
  END IF;

  IF NOT public.is_verified_mentor(p_mentor_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'mentor_not_verified');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_blocks b
    WHERE (b.blocker_id = v_learner_id AND b.blocked_user_id = p_mentor_id)
       OR (b.blocker_id = p_mentor_id AND b.blocked_user_id = v_learner_id)
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'blocked');
  END IF;

  SELECT * INTO v_slot FROM public.mentor_availability_slots
    WHERE id = p_availability_slot_id AND mentor_id = p_mentor_id AND status = 'available'
    FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'slot_unavailable');
  END IF;

  SELECT * INTO v_service FROM public.mentor_services
    WHERE id = p_service_id AND mentor_id = p_mentor_id AND is_active;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'service_not_valid');
  END IF;

  IF v_service.price_type = 'paid' THEN
    RETURN jsonb_build_object('success', false, 'error', 'paid_booking_not_enabled');
  END IF;

  UPDATE public.mentor_availability_slots
    SET status = 'reserved', updated_at = now()
    WHERE id = v_slot.id;

  INSERT INTO public.mentor_bookings (
    learner_id, mentor_id, service_id, availability_slot_id, learning_goal_id,
    service_title_snapshot, starts_at, ends_at,
    price_type_snapshot, price_amount_snapshot, currency_snapshot,
    meeting_url_snapshot, meeting_location_snapshot,
    learner_objective, status
  ) VALUES (
    v_learner_id, p_mentor_id, p_service_id, p_availability_slot_id, p_learning_goal_id,
    v_service.title, v_slot.starts_at, v_slot.ends_at,
    v_service.price_type, v_service.price_amount, v_service.currency,
    v_service.meeting_url, v_service.meeting_location,
    COALESCE(p_learner_objective, ''), 'pending'
  ) RETURNING id INTO v_booking_id;

  RETURN jsonb_build_object('success', true, 'booking_id', v_booking_id);
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
  RETURN jsonb_build_object('success', false, 'error', 'unexpected', 'detail', v_error);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_booking_with_slot_reservation FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_booking_with_slot_reservation FROM anon;
GRANT EXECUTE ON FUNCTION public.create_booking_with_slot_reservation TO authenticated;
