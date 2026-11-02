import { Badge } from "@/components/ui/badge";
import type { SessionReviewRow, UserReviewSummary } from "@/lib/data/reviews";

export function ReviewRatingBadge({
  summary,
}: {
  summary: UserReviewSummary | null | undefined;
}) {
  if (!summary || summary.review_count === 0) return null;

  return (
    <Badge tone="info">
      {summary.average_rating.toFixed(1)}/5 · {summary.review_count} ulasan
    </Badge>
  );
}

export function ReviewSummaryLine({
  summary,
}: {
  summary: UserReviewSummary | null;
}) {
  if (!summary || summary.review_count === 0) {
    return <p className="text-sm text-muted">Belum ada ulasan.</p>;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge tone="info">
        Rating {summary.average_rating.toFixed(1)}/5
      </Badge>
      <span className="text-sm text-muted">
        dari {summary.review_count} ulasan sesi dan mentoring
      </span>
    </div>
  );
}

export function ReviewList({
  reviews,
  emptyText = "Belum ada ulasan.",
}: {
  reviews: SessionReviewRow[];
  emptyText?: string;
}) {
  if (reviews.length === 0) {
    return <p className="text-sm text-muted">{emptyText}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {reviews.map((review) => (
        <div
          key={review.id}
          className="rounded-[var(--radius-card)] border border-border p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {review.reviewer_name ?? "Pengguna"}
            </span>
            <Badge tone="info">Rating {review.rating}/5</Badge>
          </div>
          {review.comment ? (
            <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
              {review.comment}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-muted">
            {new Date(review.created_at).toLocaleDateString("id-ID", {
              dateStyle: "medium",
            })}
          </p>
        </div>
      ))}
    </div>
  );
}
