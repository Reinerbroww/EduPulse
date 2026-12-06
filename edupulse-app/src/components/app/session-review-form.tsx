"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { SubmitButton } from "@/components/auth/submit-button";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { submitSessionReview } from "@/lib/reviews/actions";
import { initialFormState } from "@/lib/forms/state";

import { ActionForm } from "@/components/ui/action-form";
const RATING_OPTIONS = [
  { value: "5", label: "5 — Sangat baik" },
  { value: "4", label: "4 — Baik" },
  { value: "3", label: "3 — Cukup" },
  { value: "2", label: "2 — Kurang" },
  { value: "1", label: "1 — Tidak baik" },
];

export function SessionReviewForm({
  sessionId,
  participants,
  initialReview,
}: {
  sessionId: string;
  participants: { id: string; name: string }[];
  initialReview?: {
    revieweeId: string;
    rating: number;
    comment: string | null;
  } | null;
}) {
  const [state, formAction] = useActionState(
    submitSessionReview,
    initialFormState,
  );

  if (participants.length === 0) return null;

  return (
    <ActionForm action={formAction} state={state} className="flex flex-col gap-4" noValidate>
      <AuthFormMessage state={state} />
      <input type="hidden" name="sessionId" value={sessionId} />

      <Field
        id="revieweeId"
        label="Peserta yang dinilai"
        error={state.fieldErrors?.revieweeId}
      >
        <Select
          id="revieweeId"
          name="revieweeId"
          required
          defaultValue={initialReview?.revieweeId}
        >
          {participants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id="rating"
        label="Penilaian pengalaman belajar"
        error={state.fieldErrors?.rating}
      >
        <Select
          id="rating"
          name="rating"
          defaultValue={String(initialReview?.rating ?? 5)}
        >
          {RATING_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id="comment"
        label="Komentar (opsional)"
        error={state.fieldErrors?.comment}
      >
        <Textarea
          id="comment"
          name="comment"
          maxLength={1000}
          defaultValue={initialReview?.comment ?? ""}
          placeholder="Apa yang membantu? Apa yang bisa ditingkatkan?"
        />
      </Field>

      <div>
        <SubmitButton pendingLabel="Menyimpan…">
          {initialReview ? "Perbarui ulasan" : "Simpan ulasan"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
