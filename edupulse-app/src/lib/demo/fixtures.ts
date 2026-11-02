/**
 * Demo mode.
 *
 * Demo content is seeded into the database with `npm run seed-demo` (see
 * docs/demo-mode.md), so it behaves like real data: profiles can be browsed,
 * goals can be completed, and sessions can be reviewed. There are no static
 * mock cards rendered by the UI.
 *
 * Demo mode is off unless explicitly enabled with `NEXT_PUBLIC_DEMO_MODE=true`.
 */

export const DEMO_NAME_PREFIX = "Demo — ";

/**
 * Demo mode is opt-in. It is intended for development, staging, and demos —
 * never enabled automatically, so real deployments keep showing real data only.
 */
export function isDemoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}
