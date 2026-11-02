"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { sessionReviewSchema } from "@/lib/validation/reviews";
import type { FormState } from "@/lib/forms/state";

export async function submitSessionReview(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/sessions");
  const parsed = sessionReviewSchema.safeParse({
    sessionId: formData.get("sessionId"),
    revieweeId: formData.get("revieweeId"),
    rating: formData.get("rating"),
    comment: formData.get("comment") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali ulasanmu.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string>,
    };
  }

  const { sessionId, revieweeId, rating, comment } = parsed.data;

  if (revieweeId === user.id) {
    return { status: "error", message: "Kamu tidak dapat menilai dirimu sendiri." };
  }

  const supabase = await createClient();

  const { data: session } = await supabase
    .from("study_sessions")
    .select("id, status, ends_at")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) {
    return { status: "error", message: "Sesi tidak ditemukan." };
  }

  const hasEnded =
    session.status === "completed" ||
    new Date(session.ends_at).getTime() <= Date.now();

  if (!hasEnded) {
    return {
      status: "error",
      message: "Ulasan dapat dikirim setelah sesi selesai.",
    };
  }

  const { data: members } = await supabase
    .from("study_session_members")
    .select("user_id, status")
    .eq("session_id", sessionId)
    .in("user_id", [user.id, revieweeId]);

  const eligible = new Set(
    ((members ?? []) as { user_id: string; status: string }[])
      .filter((member) => ["confirmed", "attended"].includes(member.status))
      .map((member) => member.user_id),
  );

  if (!eligible.has(user.id) || !eligible.has(revieweeId)) {
    return {
      status: "error",
      message: "Kalian berdua harus terkonfirmasi sebagai peserta sesi.",
    };
  }

  const { error } = await supabase.from("study_session_reviews").upsert(
    {
      study_session_id: sessionId,
      reviewer_id: user.id,
      reviewee_id: revieweeId,
      rating,
      comment: comment || null,
    },
    { onConflict: "study_session_id,reviewer_id,reviewee_id" },
  );

  if (error) {
    return {
      status: "error",
      message: "Gagal menyimpan ulasan. Coba lagi.",
    };
  }

  revalidatePath(`/sessions/${sessionId}`);
  revalidatePath(`/discover/partners/${revieweeId}`);
  revalidatePath(`/discover/mentors/${revieweeId}`);
  revalidatePath("/profile");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Ulasan tersimpan. Terima kasih sudah berbagi pengalaman.",
  };
}
