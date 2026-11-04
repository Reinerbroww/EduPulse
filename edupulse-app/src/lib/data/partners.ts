import { createClient } from "@/lib/supabase/server";
import { listActiveTopics } from "@/lib/data/topics";
import { DEMO_NAME_PREFIX, isDemoModeEnabled } from "@/lib/demo/fixtures";

export interface ProfileSummary {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  education_level: string | null;
  bio: string | null;
}

export interface TaggedTopic {
  topic_id: string;
  name: string;
  interest_type: string;
  skill_level: string;
}

export interface MatchReason {
  kind: "topic" | "goal" | "availability" | "demo";
  label: string;
}

export interface MatchCandidate {
  profile: ProfileSummary;
  score: number;
  reasons: MatchReason[];
}

export interface PartnerGoal {
  id: string;
  title: string;
  topic_id: string | null;
  topicName: string | null;
  support_modes: string[];
  target_date: string | null;
}

export interface AvailabilityWindow {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface PartnerDetail {
  profile: ProfileSummary;
  topics: TaggedTopic[];
  goals: PartnerGoal[];
  availabilityDays: number[];
  availabilityWindows: AvailabilityWindow[];
  viewerAvailabilityWindows: AvailabilityWindow[];
  blockedByMe: boolean;
  request: {
    id: string;
    requester_id: string;
    recipient_id: string;
    status: string;
    message: string | null;
    preferred_mode: string;
    meeting_url: string | null;
    meeting_location: string | null;
    proposed_starts_at: string | null;
    proposed_duration_minutes: number | null;
    study_session_id: string | null;
    created_at: string;
  } | null;
  reasons: MatchReason[];
}

export interface PartnerRequestListItem {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: string;
  message: string | null;
  learning_goal_id: string | null;
  preferred_mode: string;
  meeting_url: string | null;
  meeting_location: string | null;
  proposed_starts_at: string | null;
  proposed_duration_minutes: number | null;
  study_session_id: string | null;
  created_at: string;
  updated_at: string;
  counterpart: ProfileSummary | null;
}

interface ViewerContext {
  userId: string;
  topicIds: Set<string>;
  goalTopicIds: Set<string>;
  days: Set<number>;
}

interface CandidateRaw {
  profile: ProfileSummary;
  topicIds: string[];
  goalTopicIds: string[];
  days: number[];
}

const PROFILE_COLUMNS =
  "id, display_name, avatar_url, education_level, bio";

async function getTopicNameMap(): Promise<Map<string, string>> {
  const topics = await listActiveTopics();
  return new Map(topics.map((t) => [t.id, t.name]));
}

export async function getBlockedUserIds(userId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_blocks")
    .select("blocked_user_id")
    .eq("blocker_id", userId);

  return new Set((data ?? []).map((r) => r.blocked_user_id as string));
}

export interface BlockedUser {
  blocked_user_id: string;
  display_name: string | null;
}

export async function listBlockedProfiles(
  userId: string,
): Promise<BlockedUser[]> {
  const supabase = await createClient();
  const { data: blocks } = await supabase
    .from("user_blocks")
    .select("blocked_user_id, created_at")
    .eq("blocker_id", userId)
    .order("created_at", { ascending: false });

  const blockedIds = (blocks ?? []).map((r) => r.blocked_user_id as string);
  if (blockedIds.length === 0) return [];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", blockedIds);

  const nameMap = new Map(
    ((profiles ?? []) as { id: string; display_name: string | null }[]).map(
      (p) => [p.id, p.display_name],
    ),
  );

  return blockedIds.map((id) => ({
    blocked_user_id: id,
    display_name: nameMap.get(id) ?? null,
  }));
}

function dayLabel(day: number): string {
  return (
    ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][day] ??
    "Hari"
  );
}

function buildReasons(
  viewer: ViewerContext,
  candidate: CandidateRaw,
  topicNames: Map<string, string>,
): MatchReason[] {
  const reasons: MatchReason[] = [];

  const sharedTopics = candidate.topicIds.filter((id) =>
    viewer.topicIds.has(id),
  );
  if (sharedTopics.length > 0) {
    const names = sharedTopics
      .map((id) => topicNames.get(id))
      .filter((n): n is string => Boolean(n));
    if (names.length > 0) {
      reasons.push({
        kind: "topic",
        label: `Minat topik sama: ${names.join(", ")}`,
      });
    }
  }

  const sharedGoals = candidate.goalTopicIds.filter((id) =>
    viewer.goalTopicIds.has(id),
  );
  if (sharedGoals.length > 0) {
    const names = sharedGoals
      .map((id) => topicNames.get(id))
      .filter((n): n is string => Boolean(n));
    if (names.length > 0) {
      reasons.push({
        kind: "goal",
        label: `Tujuan belajar searah: ${names.join(", ")}`,
      });
    }
  }

  const sharedDays = candidate.days.filter((d) => viewer.days.has(d));
  if (sharedDays.length > 0) {
    reasons.push({
      kind: "availability",
      label: `Waktu luang beririsan: ${sharedDays
        .map(dayLabel)
        .join(", ")}`,
    });
  }

  return reasons;
}

function scoreReasons(reasons: MatchReason[]): number {
  return reasons.reduce((total, reason) => {
    if (reason.kind === "demo") return total;
    if (reason.kind === "topic") return total + 3;
    if (reason.kind === "goal") return total + 2;
    return total + 1;
  }, 0);
}

export async function listMatchCandidates(): Promise<MatchCandidate[]> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const [profilesRes, topicsRes, goalsRes, availRes, blocksRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(PROFILE_COLUMNS)
        .eq("onboarding_completed", true),
      supabase
        .from("profile_topics")
        .select("profile_id, topic_id, interest_type, skill_level"),
      supabase
        .from("learning_goals")
        .select("user_id, topic_id, title, status, visibility"),
      supabase
        .from("user_availability")
        .select("user_id, day_of_week, is_active"),
      supabase
        .from("user_blocks")
        .select("blocked_user_id")
        .eq("blocker_id", user.id),
    ]);

  const profiles = (profilesRes.data ?? []) as unknown as ProfileSummary[];
  const allTopics = (topicsRes.data ?? []) as {
    profile_id: string;
    topic_id: string;
  }[];
  const allGoals = (goalsRes.data ?? []) as {
    user_id: string;
    topic_id: string | null;
    status: string;
    visibility: string;
  }[];
  const allAvail = (availRes.data ?? []) as {
    user_id: string;
    day_of_week: number;
    is_active: boolean;
  }[];
  const blockedIds = new Set(
    (blocksRes.data ?? []).map((r) => r.blocked_user_id as string),
  );

  const viewer: ViewerContext = {
    userId: user.id,
    topicIds: new Set(
      allTopics.filter((r) => r.profile_id === user.id).map((r) => r.topic_id),
    ),
    goalTopicIds: new Set(
      allGoals
        .filter(
          (r) =>
            r.user_id === user.id &&
            r.status === "active" &&
            r.topic_id != null,
        )
        .map((r) => r.topic_id as string),
    ),
    days: new Set(
      allAvail
        .filter((r) => r.user_id === user.id && r.is_active)
        .map((r) => r.day_of_week),
    ),
  };

  const topicNames = await getTopicNameMap();
  const demoMode = isDemoModeEnabled();

  const candidates: MatchCandidate[] = [];

  for (const profile of profiles) {
    if (profile.id === user.id) continue;
    if (blockedIds.has(profile.id)) continue;

    const candidate: CandidateRaw = {
      profile,
      topicIds: allTopics
        .filter((r) => r.profile_id === profile.id)
        .map((r) => r.topic_id),
      goalTopicIds: allGoals
        .filter(
          (r) =>
            r.user_id === profile.id &&
            r.status === "active" &&
            r.visibility === "matchable" &&
            r.topic_id != null,
        )
        .map((r) => r.topic_id as string),
      days: allAvail
        .filter((r) => r.user_id === profile.id && r.is_active)
        .map((r) => r.day_of_week),
    };

    const reasons = buildReasons(viewer, candidate, topicNames);
    const isDemoProfile = profile.display_name?.startsWith(DEMO_NAME_PREFIX);

    if (reasons.length === 0 && !(demoMode && isDemoProfile)) continue;
    if (reasons.length === 0 && demoMode && isDemoProfile) {
      reasons.push({ kind: "demo", label: "Profil demo untuk dicoba" });
    }

    candidates.push({
      profile,
      reasons,
      score: scoreReasons(reasons),
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.profile.display_name ?? "").localeCompare(
      b.profile.display_name ?? "",
    );
  });

  return candidates.slice(0, 24);
}

export async function getPartnerDetail(
  partnerId: string,
): Promise<PartnerDetail | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", partnerId)
    .maybeSingle();

  if (!profile) return null;
  const partner = profile as unknown as ProfileSummary;

  const topicNames = await getTopicNameMap();

  const findRequest = (columns: string) =>
    supabase
      .from("study_partner_requests")
      .select(columns)
      .or(
        `and(requester_id.eq.${user.id},recipient_id.eq.${partnerId}),and(requester_id.eq.${partnerId},recipient_id.eq.${user.id})`,
      )
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

  const [
    topicsRes,
    goalsRes,
    availRes,
    viewerAvailRes,
    blockRes,
    requestRes,
    viewerRes,
  ] = await Promise.all([
      supabase
        .from("profile_topics")
        .select("profile_id, topic_id, interest_type, skill_level")
        .eq("profile_id", partnerId),
      supabase
        .from("learning_goals")
        .select("id, title, topic_id, support_modes, target_date, status, visibility")
        .eq("user_id", partnerId)
        .eq("status", "active")
        .eq("visibility", "matchable")
        .order("created_at", { ascending: false }),
      supabase
        .from("user_availability")
        .select("day_of_week, start_time, end_time")
        .eq("user_id", partnerId)
        .eq("is_active", true)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("user_availability")
        .select("day_of_week, start_time, end_time")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("user_blocks")
        .select("blocked_user_id")
        .eq("blocker_id", user.id)
        .eq("blocked_user_id", partnerId)
        .maybeSingle(),
      findRequest(
        "id, requester_id, recipient_id, status, message, preferred_mode, meeting_url, meeting_location, proposed_starts_at, proposed_duration_minutes, study_session_id, created_at",
      ),
      supabase
        .from("profile_topics")
        .select("topic_id")
        .eq("profile_id", user.id),
    ]);

  const topics = (topicsRes.data ?? []) as {
    topic_id: string;
    interest_type: string;
    skill_level: string;
  }[];

  const goals = (goalsRes.data ?? []) as {
    id: string;
    title: string;
    topic_id: string | null;
    support_modes: string[];
    target_date: string | null;
  }[];

  let requestRow = requestRes.data as PartnerDetail["request"];
  if (requestRes.error && isMissingColumnError(requestRes.error)) {
    const legacyRequest = await findRequest(
      "id, requester_id, recipient_id, status, message, preferred_mode, meeting_url, meeting_location, created_at",
    );
    requestRow = (legacyRequest.data as unknown as PartnerDetail["request"]) ?? null;
  }

  const availabilityWindows = (availRes.data ?? []) as AvailabilityWindow[];
  const viewerAvailabilityWindows = (viewerAvailRes.data ??
    []) as AvailabilityWindow[];
  const availabilityDays = availabilityWindows.map((r) => r.day_of_week);

  const viewerTopics = new Set(
    (viewerRes.data ?? []).map((r) => r.topic_id as string),
  );

  const candidate: CandidateRaw = {
    profile: partner,
    topicIds: topics.map((t) => t.topic_id),
    goalTopicIds: goals
      .filter((g) => g.topic_id != null)
      .map((g) => g.topic_id as string),
    days: availabilityDays,
  };

  const reasons = buildReasons(
    {
      userId: user.id,
      topicIds: viewerTopics,
      goalTopicIds: new Set(),
      days: new Set(),
    },
    candidate,
    topicNames,
  );

  return {
    profile: partner,
    topics: topics.map((t) => ({
      topic_id: t.topic_id,
      name: topicNames.get(t.topic_id) ?? "Topik",
      interest_type: t.interest_type,
      skill_level: t.skill_level,
    })),
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title,
      topic_id: g.topic_id,
      topicName: g.topic_id ? topicNames.get(g.topic_id) ?? null : null,
      support_modes: g.support_modes,
      target_date: g.target_date,
    })),
    availabilityDays,
    availabilityWindows,
    viewerAvailabilityWindows,
    blockedByMe: Boolean(blockRes.data),
    request: requestRow ?? null,
    reasons,
  };
}

const PARTNER_REQUEST_LIST_COLUMNS =
  "id, requester_id, recipient_id, status, message, learning_goal_id, preferred_mode, meeting_url, meeting_location, proposed_starts_at, proposed_duration_minutes, study_session_id, created_at, updated_at";

const LEGACY_PARTNER_REQUEST_LIST_COLUMNS =
  "id, requester_id, recipient_id, status, message, learning_goal_id, preferred_mode, meeting_url, meeting_location, created_at, updated_at";

function isMissingColumnError(error: { code?: string; message?: string } | null) {
  return (
    error?.code === "42703" ||
    Boolean(error?.message?.includes("does not exist"))
  );
}

export async function listMyPartnerRequests(): Promise<{
  incoming: PartnerRequestListItem[];
  outgoing: PartnerRequestListItem[];
}> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { incoming: [], outgoing: [] };

  const query = (field: "recipient_id" | "requester_id", columns: string) =>
    supabase
      .from("study_partner_requests")
      .select(columns)
      .eq(field, user.id)
      .order("created_at", { ascending: false });

  const fetch = async (field: "recipient_id" | "requester_id") => {
    let result = await query(field, PARTNER_REQUEST_LIST_COLUMNS);
    if (result.error && isMissingColumnError(result.error)) {
      result = await query(field, LEGACY_PARTNER_REQUEST_LIST_COLUMNS);
    }
    return (result.data ?? []) as unknown as PartnerRequestListItem[];
  };

  const [incomingRows, outgoingRows] = await Promise.all([
    fetch("recipient_id"),
    fetch("requester_id"),
  ]);

  const rows = [...incomingRows, ...outgoingRows];

  const counterpartIds = new Set<string>();
  for (const row of rows) {
    counterpartIds.add(
      row.requester_id === user.id ? row.recipient_id : row.requester_id,
    );
  }

  const profileMap = new Map<string, ProfileSummary>();
  if (counterpartIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .in("id", Array.from(counterpartIds));
    for (const p of (profiles ?? []) as unknown as ProfileSummary[]) {
      profileMap.set(p.id, p);
    }
  }

  const attach = (list: PartnerRequestListItem[]) =>
    list.map((row) => ({
      ...row,
      proposed_starts_at: row.proposed_starts_at ?? null,
      proposed_duration_minutes: row.proposed_duration_minutes ?? null,
      study_session_id: row.study_session_id ?? null,
      counterpart:
        profileMap.get(
          row.requester_id === user.id ? row.recipient_id : row.requester_id,
        ) ?? null,
    }));

  return {
    incoming: attach(incomingRows),
    outgoing: attach(outgoingRows),
  };
}
