import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  GraduationCap,
  Plus,
  Target,
} from "lucide-react";

import { PageHeader } from "@/components/app/page-header";
import { CalendarIcon } from "@/components/brand/icons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth/guards";
import { getCurrentUserContext } from "@/lib/data/profile";
import { getActiveGoalCount } from "@/lib/data/goals";
import {
  getMyPastSessions,
  getMyUpcomingSessions,
  type UpcomingSessionKind,
} from "@/lib/data/upcoming-sessions";
import {
  bookingStatusLabels,
  bookingStatusTones,
  educationLevelLabels,
  labelFor,
  sessionStatusLabels,
  sessionStatusTones,
} from "@/lib/status";

const QUICK_ACTIONS = [
  {
    href: "/goals/new",
    label: "Buat tujuan",
    hint: "Tetapkan target belajar baru",
    icon: Plus,
  },
  {
    href: "/discover",
    label: "Cari partner",
    hint: "Temukan teman belajar",
    icon: Compass,
  },
  {
    href: "/discover?tab=mentor",
    label: "Cari mentor",
    hint: "Booking sesi bimbingan",
    icon: GraduationCap,
  },
];

const SESSION_KIND_LABELS: Record<UpcomingSessionKind, string> = {
  mentoring: "Mentoring",
  group: "Kelompok",
  partner: "Partner",
};

const SESSION_KIND_TONES: Record<
  UpcomingSessionKind,
  "info" | "neutral" | "accent"
> = {
  mentoring: "info",
  group: "neutral",
  partner: "accent",
};

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string }>;
}) {
  const user = await requireUser("/dashboard");
  const sp = await searchParams;

  // Everything the dashboard needs loads in parallel.
  const [context, activeGoalCount, upcomingSessions, pastSessions] =
    await Promise.all([
    getCurrentUserContext(),
    getActiveGoalCount(user.id),
    getMyUpcomingSessions(user.id),
    getMyPastSessions(user.id),
  ]);

  const profile = context?.profile ?? null;
  const safety = context?.safety ?? null;
  const displayName = profile?.display_name ?? "Pelajar";
  const isMinor = safety?.age_band === "under_18";


  return (
    <div>
      <PageHeader
        title={`Halo, ${displayName}`}
        description="Ringkasan perjalanan belajarmu di EduPulse."
        actions={
          <Link
            href="/onboarding"
            className={buttonClasses("secondary", "sm", "no-underline")}
          >
            Edit profil belajar
          </Link>
        }
      />

      {sp.booking === "success" ? (
        <Alert tone="success" className="mb-6">
          Pengajuan sesi mentoring berhasil dikirim. Slot telah dialokasikan dan
          menunggu konfirmasi mentor.
        </Alert>
      ) : null}

      {!profile || !profile.onboarding_completed ? (
        <Alert tone="info" className="mb-6">
          Selesaikan onboarding untuk mengaktifkan pencarian partner, kelompok,
          dan mentor.{" "}
          <Link href="/onboarding" className="font-medium text-primary">
            Lanjutkan onboarding
          </Link>
        </Alert>
      ) : null}

      {isMinor ? (
        <Alert tone="warning" className="mb-6">
          Karena akunmu terdaftar di bawah 18 tahun, fitur mentoring belum
          tersedia. Kamu tetap dapat menggunakan partner dan kelompok belajar.
        </Alert>
      ) : null}

      <section aria-label="Aksi cepat" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/goals"
          className="group flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 no-underline shadow-soft transition-colors hover:border-primary/40"
        >
          <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
            <Target aria-hidden className="size-5" />
          </span>
          <span>
            <span className="block text-2xl font-semibold text-ink">
              {activeGoalCount}
            </span>
            <span className="text-sm text-muted">Tujuan aktif</span>
          </span>
        </Link>
        {QUICK_ACTIONS.map(({ href, label, hint, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 no-underline shadow-soft transition-colors hover:border-primary/40"
          >
            <span className="grid size-10 place-items-center rounded-full bg-neutral-soft text-ink transition-colors group-hover:bg-primary/10 group-hover:text-primary">
              <Icon aria-hidden className="size-5" />
            </span>
            <span>
              <span className="flex items-center gap-1 text-sm font-semibold text-ink">
                {label}
                <ArrowRight
                  aria-hidden
                  className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </span>
              <span className="text-xs text-muted">{hint}</span>
            </span>
          </Link>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>Sesi belajar mendatang</CardTitle>
              <Badge tone="info">{upcomingSessions.length} sesi</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {upcomingSessions.length === 0 ? (
                <EmptyState
                  icon={<CalendarIcon className="size-5" />}
                  title="Belum ada sesi"
                  description="Temukan partner, kelompok, atau mentor untuk mengisi jadwal belajarmu."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Link
                        href="/discover"
                        className={buttonClasses(
                          "primary",
                          "sm",
                          "no-underline",
                        )}
                      >
                        Jelajahi partner & kelompok
                      </Link>
                      <Link
                        href="/discover?tab=mentor"
                        className={buttonClasses(
                          "secondary",
                          "sm",
                          "no-underline",
                        )}
                      >
                        Cari mentor
                      </Link>
                    </div>
                  }
                />
              ) : (
                upcomingSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-border p-4"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={SESSION_KIND_TONES[session.kind]}>
                          {SESSION_KIND_LABELS[session.kind]}
                        </Badge>
                        <p className="text-sm font-medium">{session.title}</p>
                      </div>
                      <p className="text-xs text-muted">
                        {session.context ? `${session.context} · ` : ""}
                        {new Date(session.starts_at).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge
                        value={session.status}
                        labels={
                          session.kind === "mentoring"
                            ? bookingStatusLabels
                            : sessionStatusLabels
                        }
                        tones={
                          session.kind === "mentoring"
                            ? bookingStatusTones
                            : sessionStatusTones
                        }
                      />
                      <Link
                        href={session.href}
                        className={buttonClasses(
                          "secondary",
                          "sm",
                          "no-underline",
                        )}
                      >
                        Lihat sesi
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Profil belajar</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted">Nama</span>
              <span className="font-medium">{displayName}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Jenjang</span>
              <span className="font-medium">
                {labelFor(educationLevelLabels, profile?.education_level, "-")}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Zona waktu</span>
              <span className="font-medium">{profile?.timezone ?? "-"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Visibilitas</span>
              <span className="font-medium">
                {safety?.profile_visibility === "private"
                  ? "Privat"
                  : "Dapat ditemukan"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {pastSessions.length > 0 ? (
        <section className="mt-6">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Riwayat sesi selesai</CardTitle>
                <p className="text-sm text-muted">
                  Beri ulasan untuk memperkuat skor kepercayaan partner dan
                  mentor.
                </p>
              </div>
              <Badge tone="neutral">{pastSessions.length} sesi</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {pastSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border p-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={SESSION_KIND_TONES[session.kind]}>
                        {SESSION_KIND_LABELS[session.kind]}
                      </Badge>
                      <Link
                        href={session.href}
                        className="text-sm font-medium underline-offset-2 hover:underline"
                      >
                        {session.title}
                      </Link>
                    </div>
                    <p className="text-xs text-muted">
                      {session.context ? `${session.context} · ` : ""}
                      {new Date(session.ends_at).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      value={session.status}
                      labels={sessionStatusLabels}
                      tones={sessionStatusTones}
                    />
                    <Link
                      href={`${session.href}#review`}
                      className={buttonClasses(
                        session.hasReview ? "secondary" : "primary",
                        "sm",
                        "no-underline",
                      )}
                    >
                      {session.hasReview ? "Lihat ulasan" : "Beri ulasan"}
                    </Link>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
