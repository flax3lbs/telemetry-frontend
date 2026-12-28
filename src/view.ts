/** Filtering, sorting and formatting of the loaded entries. */

import type { HealthStatus, Telemetry } from "./types";

export interface Filters {
  satelliteId: string;
  status: HealthStatus | "";
}

export type SortKey = "satelliteId" | "timestamp" | "altitude" | "velocity";
export interface Sort {
  key: SortKey;
  descending: boolean;
}

export function filterEntries(entries: Telemetry[], filters: Filters): Telemetry[] {
  const text = filters.satelliteId.trim().toLowerCase();
  return entries.filter(
    (entry) =>
      entry.satelliteId.toLowerCase().includes(text) &&
      (filters.status === "" || entry.status === filters.status),
  );
}

export function sortEntries(entries: Telemetry[], { key, descending }: Sort): Telemetry[] {
  const direction = descending ? -1 : 1;
  // Equal values fall back to newest entry first, so the order never jumps around.
  return entries.toSorted((a, b) => direction * compare(a, b, key) || b.id - a.id);
}

function compare(a: Telemetry, b: Telemetry, key: SortKey): number {
  if (key === "satelliteId") {
    // numeric: SAT-9 comes before SAT-10
    return a.satelliteId.localeCompare(b.satelliteId, "en", { numeric: true });
  }
  if (key === "timestamp") return Date.parse(a.timestamp) - Date.parse(b.timestamp);
  return a[key] - b[key];
}

/** Example: 2026-01-31 12:00:00 (always UTC). */
export function formatTimestamp(timestamp: string): string {
  return new Date(timestamp).toISOString().slice(0, 19).replace("T", " ");
}

const numberFormat = new Intl.NumberFormat("en", { maximumSignificantDigits: 10 });
export const formatNumber = (value: number) => numberFormat.format(value);

export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
