import { createClient } from "@/lib/supabase/server";

export type UpcomingSessionKind = "mentoring" | "group" | "partner";

export interface UpcomingSessionItem {
  id: string;
  kind: UpcomingSessionKind;
  title: string;
  context: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  href: string;
}

export interface PastSessionItem extends UpcomingSessionItem {
  hasReview: boolean;
}

interface BookingRow {
  id: string;
  learner_id: string;
  mentor_id: string;
  service_title_snapshot: string;
  starts_at: string;
  ends_at: string;
  status: string;
}

interface SessionRow {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  group_id: string | null;
  created_by: string;
  // Embedded via the study_sessions.group_id foreign key.
  study_groups: { name: string } | null;
}

// Group names come back embedded in the same request, saving a round trip.
const SESSION_COLUMNS =
  "id, title, starts_at, ends_at, status, group_id, created_by, study_groups(name)";

function groupNameOf(session: SessionRow): string {
  return session.study_groups?.name ?? "Kelompok belajar";
}

export async function getMyUpcomingSessions(
  userId: string,
): Promise<UpcomingSessionItem[]> {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const [bookingsRes, sessionsRes] = await Promise.all([
    supabase
      .from("mentor_bookings")
      .select(
        "id, learner_id, mentor_id, service_title_snapshot, starts_at, ends_at, status",
      )
      .or(`learner_id.eq.${userId},mentor_id.eq.${userId}`)
      .gte("starts_at", now)
      .in("status", ["pending", "confirmed"])
      .order("starts_at"),
    supabase
      .from("study_sessions")
      .select(SESSION_COLUMNS)
      .gte("starts_at", now)
      .in("status", ["planned", "in_progress"])
      .order("starts_at"),
  ]);

  if (bookingsRes.error) throw bookingsRes.error;
  if (sessionsRes.error) throw sessionsRes.error;

  const bookings = (bookingsRes.data ?? []) as unknown as BookingRow[];
  const sessions = (sessionsRes.data ?? []) as unknown as SessionRow[];

  const counterpartIds = Array.from(
    new Set(
      bookings.map((booking) =>
        booking.mentor_id === userId ? booking.learner_id : booking.mentor_id,
      ),
    ),
  );

  const nameMap = new Map<string, string | null>();
  if (counterpartIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", counterpartIds);
    for (const profile of (profiles ?? []) as {
      id: string;
      display_name: string | null;
    }[]) {
      nameMap.set(profile.id, profile.display_name);
    }
  }

  const bookingItems: UpcomingSessionItem[] = bookings.map((booking) => {
    const isMentor = booking.mentor_id === userId;
    const counterpartId = isMentor ? booking.learner_id : booking.mentor_id;
    const counterpartName = nameMap.get(counterpartId) ?? "Pengguna";
    return {
      id: `booking:${booking.id}`,
      kind: "mentoring",
      title: booking.service_title_snapshot,
      context: isMentor
        ? `Pembelajar: ${counterpartName}`
        : `Dengan ${counterpartName}`,
      starts_at: booking.starts_at,
      ends_at: booking.ends_at,
      status: booking.status,
      href: `/bookings/${booking.id}`,
    };
  });

  const sessionItems: UpcomingSessionItem[] = sessions.map((session) => ({
    id: `session:${session.id}`,
    kind: session.group_id ? "group" : "partner",
    title: session.title,
    context: session.group_id ? groupNameOf(session) : "Sesi belajar partner",
    starts_at: session.starts_at,
    ends_at: session.ends_at,
    status: session.status,
    href: `/sessions/${session.id}`,
  }));

  return [...bookingItems, ...sessionItems].sort(
    (a, b) =>
      new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );
}

/**
 * Sessions the user actually took part in that have already ended. The
 * dashboard shows these in a history card so completed sessions (and their
 * review form) are discoverable instead of only being reachable by URL.
 */
export async function getMyPastSessions(
  userId: string,
): Promise<PastSessionItem[]> {
  const supabase = await createClient();
  const now = new Date().toISOString();

  // One round trip instead of four: the membership filter is an inner join on
  // study_session_members and the group name is embedded. The user's reviews
  // load in parallel.
  const [sessionsRes, reviewsRes] = await Promise.all([
    supabase
      .from("study_sessions")
      .select(`${SESSION_COLUMNS}, study_session_members!inner(user_id)`)
      .eq("study_session_members.user_id", userId)
      .lt("ends_at", now)
      .order("starts_at", { ascending: false })
      .limit(8),
    supabase
      .from("study_session_reviews")
      .select("study_session_id")
      .eq("reviewer_id", userId),
  ]);

  if (sessionsRes.error) throw sessionsRes.error;

  const sessions = (sessionsRes.data ?? []) as unknown as SessionRow[];
  if (sessions.length === 0) return [];

  const reviewedSessionIds = new Set(
    (reviewsRes.data ?? []).map((row) => row.study_session_id as string),
  );

  return sessions.map((session) => ({
    id: `session:${session.id}`,
    kind: session.group_id ? "group" : "partner",
    title: session.title,
    context: session.group_id ? groupNameOf(session) : "Sesi belajar partner",
    starts_at: session.starts_at,
    ends_at: session.ends_at,
    status: session.status,
    href: `/sessions/${session.id}`,
    hasReview: reviewedSessionIds.has(session.id),
  }));
}
