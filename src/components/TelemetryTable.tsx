import { useState } from "react";
import type { Telemetry } from "../types";
import { capitalise, formatNumber, formatTimestamp, type Sort, type SortKey } from "../view";

interface Props {
  entries: Telemetry[];
  sort: Sort;
  onSort: (sort: Sort) => void;
  onDelete: (entry: Telemetry) => Promise<void>;
}

const SORTABLE: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "satelliteId", label: "Satellite ID" },
  { key: "timestamp", label: "Timestamp (UTC)" },
  { key: "altitude", label: "Altitude (km)", numeric: true },
  { key: "velocity", label: "Velocity (km/s)", numeric: true },
];

/**
 * When space is short the stylesheet turns each row into a card. Changing `display` makes some
 * browsers drop the table semantics, so the roles are also written out here.
 */
export function TelemetryTable({ entries, sort, onSort, onDelete }: Props) {
  return (
    <table role="table" aria-label="Telemetry entries">
      <thead role="rowgroup">
        <tr role="row">
          {SORTABLE.map(({ key, label, numeric }) => {
            const active = sort.key === key;
            return (
              <th
                key={key}
                role="columnheader"
                scope="col"
                className={numeric ? "numeric" : undefined}
                aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
              >
                <button
                  type="button"
                  className="sort"
                  // A new column starts with the newest or highest value, except IDs, which start at A.
                  onClick={() =>
                    onSort({ key, descending: active ? !sort.descending : key !== "satelliteId" })
                  }
                >
                  {label}
                  <span aria-hidden="true">{active ? (sort.descending ? "↓" : "↑") : "↕"}</span>
                </button>
              </th>
            );
          })}
          <th role="columnheader" scope="col">
            Health status
          </th>
          <th role="columnheader" scope="col">
            <span className="visually-hidden">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {entries.map((entry) => (
          <Row key={entry.id} entry={entry} onDelete={onDelete} />
        ))}
      </tbody>
    </table>
  );
}

function Row({ entry, onDelete }: { entry: Telemetry; onDelete: Props["onDelete"] }) {
  const [step, setStep] = useState<"idle" | "confirming" | "deleting">("idle");
  const [cancelled, setCancelled] = useState(false);

  async function confirm() {
    setStep("deleting");
    try {
      await onDelete(entry); // the row disappears when this succeeds
    } catch {
      setStep("idle"); // the page shows the error
    }
  }

  return (
    <tr role="row">
      <td role="cell" className="satellite">
        {entry.satelliteId}
      </td>
      <td role="cell" data-label="Timestamp (UTC)">
        <time dateTime={entry.timestamp}>{formatTimestamp(entry.timestamp)}</time>
      </td>
      <td role="cell" data-label="Altitude (km)" className="numeric">
        {formatNumber(entry.altitude)}
      </td>
      <td role="cell" data-label="Velocity (km/s)" className="numeric">
        {formatNumber(entry.velocity)}
      </td>
      <td role="cell" data-label="Health status">
        <span className={`status ${entry.status}`}>{capitalise(entry.status)}</span>
      </td>
      <td role="cell" className="actions">
        {step === "idle" ? (
          <button
            type="button"
            autoFocus={cancelled} // gives keyboard focus back after Cancel
            aria-label={`Delete ${entry.satelliteId}, ${formatTimestamp(entry.timestamp)}`}
            onClick={() => setStep("confirming")}
          >
            Delete
          </button>
        ) : (
          <>
            <button
              type="button"
              className="danger"
              autoFocus
              disabled={step === "deleting"}
              onClick={confirm}
            >
              {step === "deleting" ? "Deleting…" : "Confirm"}
            </button>
            <button
              type="button"
              disabled={step === "deleting"}
              onClick={() => {
                setCancelled(true);
                setStep("idle");
              }}
            >
              Cancel
            </button>
          </>
        )}
      </td>
    </tr>
  );
}
