"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  partnerRequestSchema,
  partnerResponseSchema,
} from "@/lib/validation/partners";
import type { FormState } from "@/lib/forms/state";

const PARTNER_REQUEST_COLUMNS =
  "id, requester_id, recipient_id, status, learning_goal_id, message, preferred_mode, meeting_url, meeting_location, proposed_starts_at, proposed_duration_minutes, study_session_id, responded_at";

const LEGACY_PARTNER_REQUEST_COLUMNS =
  "id, requester_id, recipient_id, status, learning_goal_id, message, preferred_mode, meeting_url, meeting_location, responded_at";

interface PartnerRequestRow {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: string;
  learning_goal_id: string | null;
  message: string | null;
  preferred_mode: string;
  meeting_url: string | null;
  meeting_location: string | null;
  proposed_starts_at?: string | null;
  proposed_duration_minutes?: number | null;
  study_session_id?: string | null;
  responded_at?: string | null;
}

function isMissingColumnError(error: { code?: string; message?: string } | null) {
  return (
    error?.code === "42703" ||
    Boolean(error?.message?.includes("does not exist"))
  );
}

export async function sendPartnerRequest(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/discover");

  const parsed = partnerRequestSchema.safeParse({
    recipientId: formData.get("recipientId"),
    learningGoalId: formData.get("learningGoalId") ?? "",
    preferredMode: formData.get("preferredMode"),
    meetingUrl: formData.get("meetingUrl") ?? "",
    meetingLocation: formData.get("meetingLocation") ?? "",
    proposedStartsAt: formData.get("proposedStartsAt"),
    proposedDurationMinutes: formData.get("proposedDurationMinutes") ?? 60,
    message: formData.get("message") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali permintaanmu.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string>,
    };
  }

  const {
    recipientId,
    learningGoalId,
    preferredMode,
    meetingUrl,
    meetingLocation,
    proposedStartsAt,
    proposedDurationMinutes,
    message,
  } = parsed.data;

  if (recipientId === user.id) {
    return { status: "error", message: "Kamu tidak dapat mengirim permintaan ke diri sendiri." };
  }

  const supabase = await createClient();

  const { data: block } = await supabase
    .from("user_blocks")
    .select("blocked_user_id")
    .eq("blocker_id", user.id)
    .eq("blocked_user_id", recipientId)
    .maybeSingle();

  if (block) {
    return {
      status: "error",
      message: "Kamu telah memblokir pengguna ini. Buka blokir untuk mengirim permintaan.",
    };
  }

  const { data: existing } = await supabase
    .from("study_partner_requests")
    .select("id")
    .eq("status", "pending")
    .or(
      `and(requester_id.eq.${user.id},recipient_id.eq.${recipientId}),and(requester_id.eq.${recipientId},recipient_id.eq.${user.id})`,
    )
    .limit(1)
    .maybeSingle();

  if (existing) {
    return {
      status: "error",
      message: "Sudah ada permintaan yang menunggu jawaban dengan pengguna ini.",
    };
  }

  const payload = {
    requester_id: user.id,
    recipient_id: recipientId,
    learning_goal_id: learningGoalId || null,
    preferred_mode: preferredMode,
    meeting_url: meetingUrl || null,
    meeting_location: meetingLocation || null,
    proposed_starts_at: proposedStartsAt.toISOString(),
    proposed_duration_minutes: proposedDurationMinutes,
    message: message || null,
  };

  const { error } = await supabase.from("study_partner_requests").insert(payload);

  if (error) {
    // Environments that have not applied migration 016 yet cannot store the
    // proposed schedule. Keep the request usable instead of failing outright.
    if (isMissingColumnError(error)) {
      const legacy = await supabase.from("study_partner_requests").insert({
        requester_id: payload.requester_id,
        recipient_id: payload.recipient_id,
        learning_goal_id: payload.learning_goal_id,
        preferred_mode: payload.preferred_mode,
        meeting_url: payload.meeting_url,
        meeting_location: payload.meeting_location,
        message: payload.message,
      });

      if (!legacy.error) {
        revalidatePath("/requests");
        revalidatePath(`/discover/partners/${recipientId}`);
        return { status: "success", message: "Permintaan belajar terkirim." };
      }
    }

    return { status: "error", message: "Gagal mengirim permintaan. Coba lagi." };
  }

  revalidatePath("/requests");
  revalidatePath(`/discover/partners/${recipientId}`);
  return { status: "success", message: "Permintaan belajar terkirim." };
}

async function createSessionFromAcceptedRequest(
  supabase: Awaited<ReturnType<typeof createClient>>,
  request: PartnerRequestRow,
  acceptingUserId: string,
): Promise<string | null> {
  if (!request.proposed_starts_at) return null;

  const startsAt = new Date(request.proposed_starts_at);
  if (Number.isNaN(startsAt.getTime())) return null;

  const duration = request.proposed_duration_minutes ?? 60;
  const endsAt = new Date(startsAt.getTime() + duration * 60_000);

  const counterpartId =
    request.requester_id === acceptingUserId
      ? request.recipient_id
      : request.requester_id;

  let title = "Sesi belajar bersama";
  if (request.learning_goal_id) {
    const { data: goal } = await supabase
      .from("learning_goals")
      .select("title")
      .eq("id", request.learning_goal_id)
      .maybeSingle();
    if (goal?.title) title = goal.title as string;
  }

  if (title === "Sesi belajar bersama") {
    const { data: requester } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", request.requester_id)
      .maybeSingle();
    if (requester?.display_name) {
      title = `Sesi belajar bersama ${requester.display_name}`;
    }
  }

  const { data: session, error } = await supabase
    .from("study_sessions")
    .insert({
      created_by: acceptingUserId,
      group_id: null,
      learning_goal_id: request.learning_goal_id,
      title: title.slice(0, 120),
      objectives: request.message,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      delivery_mode: request.preferred_mode,
      external_meeting_url:
        request.preferred_mode === "online" ? request.meeting_url : null,
      meeting_location:
        request.preferred_mode === "in_person" ? request.meeting_location : null,
    })
    .select("id")
    .single();

  if (error || !session) return null;

  const respondedAt = new Date().toISOString();

  await supabase.from("study_session_members").insert({
    session_id: session.id,
    user_id: acceptingUserId,
    role: "organizer",
    status: "confirmed",
    responded_at: respondedAt,
  });

  await supabase.from("study_session_members").insert({
    session_id: session.id,
    user_id: counterpartId,
    role: "participant",
    status: "confirmed",
    responded_at: respondedAt,
  });

  return session.id as string;
}

export async function respondPartnerRequest(formData: FormData): Promise<void> {
  const user = await requireUser("/requests");

  const parsed = partnerResponseSchema.safeParse({
    requestId: formData.get("requestId"),
    action: formData.get("action"),
  });

  if (!parsed.success) return;

  const { requestId, action } = parsed.data;

  const supabase = await createClient();

  let supportsSchedule = true;
  let request: PartnerRequestRow | null = null;

  const withSchedule = await supabase
    .from("study_partner_requests")
    .select(PARTNER_REQUEST_COLUMNS)
    .eq("id", requestId)
    .maybeSingle();

  if (withSchedule.error) {
    if (!isMissingColumnError(withSchedule.error)) return;
    supportsSchedule = false;
    const legacy = await supabase
      .from("study_partner_requests")
      .select(LEGACY_PARTNER_REQUEST_COLUMNS)
      .eq("id", requestId)
      .maybeSingle();
    request = (legacy.data as unknown as PartnerRequestRow) ?? null;
  } else {
    request = (withSchedule.data as unknown as PartnerRequestRow) ?? null;
  }

  if (!request || request.status !== "pending") return;

  let nextStatus: string;
  if (action === "cancel") {
    if (request.requester_id !== user.id) return;
    nextStatus = "cancelled";
  } else {
    if (request.recipient_id !== user.id) return;
    nextStatus = action === "accept" ? "accepted" : "rejected";
  }

  const { data: updated, error } = await supabase
    .from("study_partner_requests")
    .update({ status: nextStatus, responded_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error || !updated) return;

  if (
    action === "accept" &&
    supportsSchedule &&
    !request.study_session_id &&
    request.proposed_starts_at
  ) {
    const sessionId = await createSessionFromAcceptedRequest(
      supabase,
      request,
      user.id,
    );

    if (sessionId) {
      await supabase
        .from("study_partner_requests")
        .update({ study_session_id: sessionId })
        .eq("id", requestId);

      revalidatePath(`/sessions/${sessionId}`);
    }
  }

  const counterpartId =
    request.requester_id === user.id
      ? request.recipient_id
      : request.requester_id;

  revalidatePath("/requests");
  revalidatePath("/dashboard");
  revalidatePath(`/discover/partners/${counterpartId}`);
}
