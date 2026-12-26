import { track } from "@vercel/analytics";

/**
 * Attribute values accepted by Vercel Web Analytics custom events
 * (strings, numbers, and booleans only — no objects or arrays).
 */
type EventAttributes = Record<string, string | number | boolean>;

/**
 * Fire-and-forget custom event for Vercel Web Analytics.
 *
 * No-op outside production builds — the same gate as `<Analytics />` in
 * `layout.tsx` — so local dev never queues events for a script that is
 * not mounted. Aggregate signals only: never pass user identifiers, repo
 * names, or free-form values (transparency-first; attributes exist for
 * funnels, not forensics).
 */
export function trackEvent(name: string, attributes?: EventAttributes): void {
  if (process.env.NODE_ENV !== "production") {
    return;
  }
  track(name, attributes);
}
