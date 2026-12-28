import { STATUSES } from "../types";
import { capitalise, type Filters } from "../view";

interface Props {
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function TelemetryFilters({ filters, onChange }: Props) {
  const active = filters.satelliteId !== "" || filters.status !== "";
  return (
    <div className="filters" role="search" aria-label="Filter telemetry">
      <label className="field">
        <span>Filter by satellite ID</span>
        <input
          type="search"
          placeholder="e.g. SAT-001"
          autoComplete="off"
          value={filters.satelliteId}
          onChange={(event) => onChange({ ...filters, satelliteId: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Filter by health status</span>
        <select
          value={filters.status}
          onChange={(event) =>
            onChange({ ...filters, status: event.target.value as Filters["status"] })
          }
        >
          <option value="">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {capitalise(status)}
            </option>
          ))}
        </select>
      </label>
      {active && (
        <button type="button" onClick={() => onChange({ satelliteId: "", status: "" })}>
          Clear filters
        </button>
      )}
    </div>
  );
}
