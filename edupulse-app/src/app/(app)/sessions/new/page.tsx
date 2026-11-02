import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/page-header";
import { SessionForm } from "@/components/app/session-form";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/guards";
import { getPartnerDetail } from "@/lib/data/partners";

export const metadata: Metadata = { title: "Sesi partner baru" };

export default async function NewPartnerSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ partnerId?: string }>;
}) {
  const user = await requireUser("/sessions/new");
  const sp = await searchParams;
  const partnerId = typeof sp.partnerId === "string" ? sp.partnerId : "";

  if (!partnerId || partnerId === user.id) {
    return (
      <EmptyState
        title="Partner tidak valid"
        description="Buka sesi ini dari permintaan belajar yang sudah diterima."
      />
    );
  }

  const detail = await getPartnerDetail(partnerId);
  if (!detail || detail.request?.status !== "accepted") {
    return (
      <EmptyState
        title="Belum bisa membuat sesi"
        description="Sesi partner hanya dapat dibuat setelah permintaan belajar diterima."
        action={
          <Link
            href="/requests"
            className={buttonClasses("primary", "md", "no-underline")}
          >
            Buka permintaan belajar
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader
        title="Buat sesi partner"
        description={`Belajar bersama ${detail.profile.display_name ?? "partner"}`}
      />
      <Card>
        <CardHeader>
          <CardTitle>Detail sesi</CardTitle>
        </CardHeader>
        <CardContent>
          <SessionForm partnerId={partnerId} />
        </CardContent>
      </Card>
      <Link
        href="/requests"
        className={buttonClasses("ghost", "sm", "no-underline self-start")}
      >
        ← Kembali ke permintaan
      </Link>
    </div>
  );
}
