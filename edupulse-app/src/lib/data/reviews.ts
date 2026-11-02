import { createClient } from "@/lib/supabase/server";

export interface UserReviewSummary {
  user_id: string;
  review_count: number;
  average_rating: number;
}

export interface SessionReviewRow {
  id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_name: string | null;
}

interface ReviewSummaryRpcRow {
  user_id: string;
  review_count: number | string;
  average_rating: number | string;
}

async function namesForUserIds(
  userIds: string[],
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  if (userIds.length === 0) return map;

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", userIds);

  for (const row of (data ?? []) as {
    id: string;
    display_name: string | null;
  }[]) {
    map.set(row.id, row.display_name);
  }
  return map;
}

export async function getUserReviewSummaries(
  userIds: string[],
): Promise<Map<string, UserReviewSummary>> {
  const uniqueIds = Array.from(new Set(userIds)).filter(Boolean);
  const map = new Map<string, UserReviewSummary>();
  if (uniqueIds.length === 0) return map;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_user_review_summaries", {
    p_user_ids: uniqueIds,
  });

  // Migration 015 may not be applied yet in an older environment. Treat the
  // missing aggregate as "no reviews" instead of breaking every profile page.
  if (error) return map;

  for (const row of (data ?? []) as ReviewSummaryRpcRow[]) {
    map.set(row.user_id, {
      user_id: row.user_id,
      review_count: Number(row.review_count),
      average_rating: Number(row.average_rating),
    });
  }
  return map;
}

export async function getUserReviewSummary(
  userId: string,
): Promise<UserReviewSummary | null> {
  const summaries = await getUserReviewSummaries([userId]);
  return summaries.get(userId) ?? null;
}

export async function listSessionReviews(
  sessionId: string,
): Promise<SessionReviewRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_session_reviews")
    .select("id, reviewer_id, reviewee_id, rating, comment, created_at")
    .eq("study_session_id", sessionId)
    .order("created_at", { ascending: false });

  if (error) return [];

  const rows = (data ?? []) as {
    id: string;
    reviewer_id: string;
    reviewee_id: string;
    rating: number;
    comment: string | null;
    created_at: string;
  }[];

  const nameMap = await namesForUserIds(rows.map((row) => row.reviewer_id));

  return rows.map((row) => ({
    ...row,
    reviewer_name: nameMap.get(row.reviewer_id) ?? null,
  }));
}

export async function listUserReviews(
  userId: string,
  limit = 5,
): Promise<SessionReviewRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_session_reviews")
    .select("id, reviewer_id, reviewee_id, rating, comment, created_at")
    .eq("reviewee_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) return [];

  const rows = (data ?? []) as {
    id: string;
    reviewer_id: string;
    reviewee_id: string;
    rating: number;
    comment: string | null;
    created_at: string;
  }[];

  const nameMap = await namesForUserIds(rows.map((row) => row.reviewer_id));

  return rows.map((row) => ({
    ...row,
    reviewer_name: nameMap.get(row.reviewer_id) ?? null,
  }));
}
