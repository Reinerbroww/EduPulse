"use client";

import { useActionState, useState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { SubmitButton } from "@/components/auth/submit-button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { sendPartnerRequest } from "@/lib/partners/actions";
import { initialFormState } from "@/lib/forms/state";
import { dayOfWeekLabels } from "@/lib/status";

import { ActionForm } from "@/components/ui/action-form";
export interface AvailabilityWindow {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

function hhmm(value: string) {
  return value.slice(0, 5);
}

function dayLabel(day: number) {
  return dayOfWeekLabels[String(day)] ?? `Hari ${day}`;
}

function availabilityText(windows: AvailabilityWindow[]) {
  return windows
    .map(
      (window) =>
        `${dayLabel(window.day_of_week)} ${hhmm(window.start_time)}–${hhmm(
          window.end_time,
        )}`,
    )
    .join(", ");
}

function isWithinAvailability(
  startsAt: string,
  durationMinutes: number,
  windows: AvailabilityWindow[],
) {
  const chosen = new Date(startsAt);
  if (Number.isNaN(chosen.getTime())) return true;

  const day = chosen.getDay();
  const startMinutes = chosen.getHours() * 60 + chosen.getMinutes();
  const endMinutes = startMinutes + durationMinutes;

  return windows.some((window) => {
    if (window.day_of_week !== day) return false;
    const [startHour, startMinute] = window.start_time.split(":").map(Number);
    const [endHour, endMinute] = window.end_time.split(":").map(Number);
    return (
      startMinutes >= startHour * 60 + startMinute &&
      endMinutes <= endHour * 60 + endMinute
    );
  });
}

export function PartnerRequestForm({
  recipientId,
  goals,
  recipientAvailability = [],
  viewerAvailability = [],
}: {
  recipientId: string;
  goals: { id: string; title: string }[];
  recipientAvailability?: AvailabilityWindow[];
  viewerAvailability?: AvailabilityWindow[];
}) {
  const [state, formAction] = useActionState(
    sendPartnerRequest,
    initialFormState,
  );
  const [preferredMode, setPreferredMode] = useState("online");
  const [proposedStartsAt, setProposedStartsAt] = useState("");
  const [proposedDuration, setProposedDuration] = useState(60);

  const sent = state.status === "success";

  const recipientDays = new Set(
    recipientAvailability.map((window) => window.day_of_week),
  );
  const viewerDays = new Set(
    viewerAvailability.map((window) => window.day_of_week),
  );
  const sharedDays = [...recipientDays].filter((day) => viewerDays.has(day));
  const outsideAvailability =
    proposedStartsAt.length > 0 &&
    recipientAvailability.length > 0 &&
    !isWithinAvailability(proposedStartsAt, proposedDuration, recipientAvailability);

  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  const minDateTime = now.toISOString().slice(0, 16);

  return (
    <ActionForm action={formAction} state={state} className="flex flex-col gap-4" noValidate>
      <AuthFormMessage state={state} />
      <input type="hidden" name="recipientId" value={recipientId} />

      {!sent && (
        <>
          {goals.length > 0 && (
            <Field
              id="learningGoalId"
              label="Kaitkan dengan tujuan (opsional)"
              hint="Permintaan akan mereferensikan tujuan belajar ini."
            >
              <Select
                id="learningGoalId"
                name="learningGoalId"
                defaultValue=""
              >
                <option value="">Tidak dikaitkan</option>
                {goals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.title}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field
            id="preferredMode"
            label="Mode belajar yang diinginkan"
            error={state.fieldErrors?.preferredMode}
          >
            <Select
              id="preferredMode"
              name="preferredMode"
              value={preferredMode}
              onChange={(event) => setPreferredMode(event.target.value)}
            >
              <option value="online">Online</option>
              <option value="in_person">Tatap muka</option>
            </Select>
          </Field>

          {preferredMode === "online" ? (
            <Field
              id="meetingUrl"
              label="Tautan pertemuan online"
              error={state.fieldErrors?.meetingUrl}
            >
              <Input
                id="meetingUrl"
                name="meetingUrl"
                type="url"
                required
                placeholder="https://meet.google.com/..."
              />
            </Field>
          ) : (
            <Field
              id="meetingLocation"
              label="Titik pertemuan"
              hint="Pilih tempat yang jelas dan aman untuk belajar bersama."
              error={state.fieldErrors?.meetingLocation}
            >
              <Input
                id="meetingLocation"
                name="meetingLocation"
                required
                maxLength={300}
                placeholder="Contoh: Perpustakaan kota, lantai 2"
              />
            </Field>
          )}

          {recipientAvailability.length > 0 ||
          viewerAvailability.length > 0 ? (
            <div className="flex flex-col gap-1 rounded-[var(--radius-card)] bg-neutral-soft p-3 text-xs text-muted">
              <p className="font-medium text-ink">Waktu luang kalian</p>
              <p>
                Partner:{" "}
                {recipientAvailability.length > 0
                  ? availabilityText(recipientAvailability)
                  : "belum mengisi waktu luang"}
              </p>
              {viewerAvailability.length > 0 && (
                <p>Kamu: {availabilityText(viewerAvailability)}</p>
              )}
              <p>
                Hari yang sama:{" "}
                {sharedDays.length > 0
                  ? sharedDays.map(dayLabel).join(", ")
                  : "belum ada hari yang sama"}
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="proposedStartsAt"
              label="Usulan waktu mulai"
              hint="Sesi otomatis dibuat setelah partner menerima."
              error={state.fieldErrors?.proposedStartsAt}
            >
              <Input
                id="proposedStartsAt"
                name="proposedStartsAt"
                type="datetime-local"
                min={minDateTime}
                value={proposedStartsAt}
                onChange={(event) => setProposedStartsAt(event.target.value)}
                required
              />
            </Field>

            <Field
              id="proposedDurationMinutes"
              label="Durasi sesi"
              error={state.fieldErrors?.proposedDurationMinutes}
            >
              <Select
                id="proposedDurationMinutes"
                name="proposedDurationMinutes"
                value={proposedDuration}
                onChange={(event) =>
                  setProposedDuration(Number(event.target.value))
                }
              >
                <option value="30">30 menit</option>
                <option value="45">45 menit</option>
                <option value="60">60 menit</option>
                <option value="90">90 menit</option>
                <option value="120">120 menit</option>
              </Select>
            </Field>
          </div>

          {outsideAvailability ? (
            <p className="rounded-[var(--radius-card)] bg-neutral-soft p-3 text-xs text-muted">
              Waktu yang kamu pilih di luar waktu luang partner. Kamu tetap bisa
              mengirim permintaan, tapi partner mungkin menolak atau meminta
              jadwal lain.
            </p>
          ) : null}

          <Field
            id="message"
            label="Pesan (opsional)"
            error={state.fieldErrors?.message}
          >
            <Textarea
              id="message"
              name="message"
              maxLength={500}
              placeholder="Ceritakan singkat apa yang ingin kamu pelajari bersama."
            />
          </Field>

          <p className="rounded-[var(--radius-card)] bg-neutral-soft p-3 text-xs text-muted">
            Setelah diterima, jadwal ini langsung menjadi sesi belajar bersama.
            Kalian berdua akan melihatnya di dashboard tanpa perlu membuat sesi
            baru.
          </p>

          <div>
            <SubmitButton pendingLabel="Mengirim…">
              Kirim permintaan belajar
            </SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}
