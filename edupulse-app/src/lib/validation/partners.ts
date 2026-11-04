import { z } from "zod";

export const partnerRequestSchema = z
  .object({
    recipientId: z.string().uuid("Penerima tidak valid."),
    learningGoalId: z
      .string()
      .uuid("Tujuan belajar tidak valid.")
      .optional()
      .or(z.literal("")),
    preferredMode: z.enum(["online", "in_person"], {
      message: "Pilih mode pertemuan.",
    }),
    meetingUrl: z
      .string()
      .trim()
      .url("Tautan pertemuan harus berupa URL yang valid.")
      .optional()
      .or(z.literal("")),
    meetingLocation: z
      .string()
      .trim()
      .max(300, "Titik pertemuan maksimal 300 karakter.")
      .optional()
      .or(z.literal("")),
    proposedStartsAt: z.coerce.date({
      message: "Usulan waktu mulai tidak valid.",
    }),
    proposedDurationMinutes: z.coerce
      .number({ message: "Durasi sesi tidak valid." })
      .int("Durasi sesi tidak valid.")
      .min(15, "Durasi sesi minimal 15 menit.")
      .max(480, "Durasi sesi maksimal 480 menit."),
    message: z
      .string()
      .trim()
      .max(500, "Pesan maksimal 500 karakter.")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.proposedStartsAt.getTime() <= Date.now()) {
      ctx.addIssue({
        code: "custom",
        message: "Usulan waktu mulai harus di masa depan.",
        path: ["proposedStartsAt"],
      });
    }
    if (data.preferredMode === "online" && !data.meetingUrl) {
      ctx.addIssue({
        code: "custom",
        message: "Partner online wajib memiliki tautan pertemuan.",
        path: ["meetingUrl"],
      });
    }
    if (data.preferredMode === "in_person" && !data.meetingLocation) {
      ctx.addIssue({
        code: "custom",
        message: "Partner tatap muka wajib memiliki titik pertemuan.",
        path: ["meetingLocation"],
      });
    }
  });

export const partnerResponseSchema = z.object({
  requestId: z.string().uuid("Permintaan tidak valid."),
  action: z.enum(["accept", "reject", "cancel"]),
});

export const reportReasonSchema = z.enum([
  "harassment",
  "misleading_profile",
  "unsafe_behavior",
  "spam",
  "payment_issue",
  "other",
]);

export const reportSchema = z.object({
  reportedUserId: z.string().uuid("Pengguna tidak valid."),
  reasonCode: reportReasonSchema,
  details: z
    .string()
    .trim()
    .max(1000, "Detail maksimal 1000 karakter.")
    .optional()
    .or(z.literal("")),
  studyGroupId: z.string().uuid().optional().or(z.literal("")),
  studySessionId: z.string().uuid().optional().or(z.literal("")),
  mentorBookingId: z.string().uuid().optional().or(z.literal("")),
});

export const blockSchema = z.object({
  blockedUserId: z.string().uuid("Pengguna tidak valid."),
});
