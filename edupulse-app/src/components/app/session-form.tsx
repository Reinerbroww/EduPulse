"use client";

import { useActionState, useState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { SubmitButton } from "@/components/auth/submit-button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { createPartnerSession, createStudySession } from "@/lib/sessions/actions";
import { initialFormState } from "@/lib/forms/state";

import { ActionForm } from "@/components/ui/action-form";
export function SessionForm({
  groupId,
  partnerId,
}: {
  groupId?: string;
  partnerId?: string;
}) {
  const action = groupId
    ? createStudySession.bind(null, groupId)
    : createPartnerSession;
  const [state, formAction] = useActionState(action, initialFormState);
  const [deliveryMode, setDeliveryMode] = useState("online");

  return (
    <ActionForm action={formAction} state={state} className="flex flex-col gap-4" noValidate>
      <AuthFormMessage state={state} />
      {groupId ? (
        <input type="hidden" name="groupId" value={groupId} />
      ) : null}
      {partnerId ? (
        <input type="hidden" name="partnerId" value={partnerId} />
      ) : null}

      <Field id="title" label="Judul sesi" error={state.fieldErrors?.title}>
        <Input
          id="title"
          name="title"
          required
          maxLength={120}
          placeholder="Contoh: Latihan soal bab 3"
        />
      </Field>

      <Field
        id="objectives"
        label="Tujuan sesi (opsional)"
        error={state.fieldErrors?.objectives}
      >
        <Textarea
          id="objectives"
          name="objectives"
          maxLength={1000}
          placeholder="Apa yang ingin dicapai"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="startsAt"
          label="Mulai"
          error={state.fieldErrors?.startsAt}
        >
          <Input id="startsAt" name="startsAt" type="datetime-local" required />
        </Field>

        <Field id="endsAt" label="Selesai" error={state.fieldErrors?.endsAt}>
          <Input id="endsAt" name="endsAt" type="datetime-local" required />
        </Field>
      </div>

      <Field
        id="deliveryMode"
        label="Mode pertemuan"
        error={state.fieldErrors?.deliveryMode}
      >
        <Select
          id="deliveryMode"
          name="deliveryMode"
          value={deliveryMode}
          onChange={(event) => setDeliveryMode(event.target.value)}
        >
          <option value="online">Online</option>
          <option value="in_person">Tatap muka</option>
        </Select>
      </Field>

      {deliveryMode === "online" ? (
        <Field
          id="externalMeetingUrl"
          label="Tautan pertemuan online"
          error={state.fieldErrors?.externalMeetingUrl}
        >
          <Input
            id="externalMeetingUrl"
            name="externalMeetingUrl"
            type="url"
            required
            placeholder="https://meet.google.com/..."
          />
        </Field>
      ) : (
        <Field
          id="meetingLocation"
          label="Titik pertemuan"
          hint="Tulis tempat yang jelas dan aman, misalnya perpustakaan atau kafe."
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

      <div>
        <SubmitButton pendingLabel="Membuat…">Buat sesi</SubmitButton>
      </div>
    </ActionForm>
  );
}
