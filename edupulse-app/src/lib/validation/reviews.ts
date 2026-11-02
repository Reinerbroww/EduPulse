import { z } from "zod";

export const sessionReviewSchema = z.object({
  sessionId: z.string().uuid("Sesi tidak valid."),
  revieweeId: z.string().uuid("Peserta tidak valid."),
  rating: z.coerce
    .number()
    .int("Penilaian harus bilangan bulat.")
    .min(1, "Pilih penilaian 1 sampai 5.")
    .max(5, "Penilaian maksimal 5."),
  comment: z
    .string()
    .trim()
    .max(1000, "Komentar maksimal 1000 karakter.")
    .optional()
    .or(z.literal("")),
});
