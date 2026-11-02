export function hasSessionEnded(status: string, endsAt: string) {
  return status === "completed" || new Date(endsAt).getTime() <= Date.now();
}
