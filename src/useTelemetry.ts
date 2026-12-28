import { useCallback, useEffect, useRef, useState } from "react";
import { addTelemetry, ApiError, deleteTelemetry, listTelemetry } from "./api";
import { logger } from "./logger";
import type { NewTelemetry, Telemetry } from "./types";

/** Holds the telemetry entries and keeps them in step with the API. */
export function useTelemetry() {
  // null until the first successful load, which is different from an empty list.
  const [entries, setEntries] = useState<Telemetry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const currentLoad = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    // Only the latest load may update the list, so a slow old response can't undo a change.
    currentLoad.current?.abort();
    const controller = new AbortController();
    currentLoad.current = controller;
    setLoading(true);
    try {
      const loaded = await listTelemetry(controller.signal);
      if (controller.signal.aborted) return;
      setEntries(loaded);
      setLoadError(null);
    } catch (error) {
      if (controller.signal.aborted) return;
      setLoadError(errorMessage(error));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
    return () => currentLoad.current?.abort();
  }, [reload]);

  // Both changes show at once, then reload to pick up anything other clients changed.
  const add = useCallback(
    async (entry: NewTelemetry) => {
      const created = await addTelemetry(entry);
      setEntries((current) => [created, ...(current ?? [])]);
      void reload();
      return created;
    },
    [reload],
  );

  const remove = useCallback(
    async (id: number) => {
      try {
        await deleteTelemetry(id);
      } catch (error) {
        // A 404 means someone else already deleted it, which is the result the user wanted.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
      setEntries((current) => current?.filter((entry) => entry.id !== id) ?? null);
      void reload();
    },
    [reload],
  );

  return { entries, loading, loadError, reload, add, remove };
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message; // already logged in api.ts
  // The user gets a general message, so the log is the only place that keeps the real cause.
  logger.error("Unexpected error", error);
  return "Something went wrong. Please try again.";
}
