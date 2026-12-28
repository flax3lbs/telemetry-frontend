import { useMemo, useRef, useState } from "react";
import { TelemetryFilters } from "./components/TelemetryFilters";
import { TelemetryForm } from "./components/TelemetryForm";
import { TelemetryTable } from "./components/TelemetryTable";
import { ThemeToggle } from "./components/ThemeToggle";
import { IS_DEMO } from "./demo";
import type { NewTelemetry, Telemetry } from "./types";
import { errorMessage, useTelemetry } from "./useTelemetry";
import { filterEntries, sortEntries, type Filters, type Sort, type SortKey } from "./view";

export function App() {
  const { entries, loading, loadError, reload, add, remove } = useTelemetry();
  const [filters, setFilters] = useState<Filters>({ satelliteId: "", status: "" });
  const [sort, setSort] = useState<Sort>({ key: "timestamp", descending: true });
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Only matters on narrow screens. Wide screens always show the form.
  const [formOpen, setFormOpen] = useState(false);
  const listHeading = useRef<HTMLHeadingElement>(null);

  const visible = useMemo(
    () => sortEntries(filterEntries(entries ?? [], filters), sort),
    [entries, filters, sort],
  );

  function clearMessages() {
    setNotice(null);
    setDeleteError(null);
  }

  function handleRefresh() {
    clearMessages();
    void reload();
  }

  async function handleAdd(entry: NewTelemetry) {
    clearMessages();
    const created = await add(entry);
    const hidden = filterEntries([created], filters).length === 0;
    setNotice(
      `Added ${created.satelliteId}.${hidden ? " Your filters are hiding it from the list." : ""}`,
    );
  }

  async function handleDelete(entry: Telemetry) {
    clearMessages();
    try {
      await remove(entry.id);
    } catch (error) {
      setDeleteError(`${entry.satelliteId} was not deleted. ${errorMessage(error)}`);
      throw error;
    }
    setNotice(`Deleted ${entry.satelliteId}.`);
    // The focused button is gone with its row, so give keyboard users a place to continue from.
    listHeading.current?.focus();
  }

  return (
    <>
      <header>
        <h1>Satellite telemetry</h1>
        <ThemeToggle />
        <button
          type="button"
          className="form-toggle"
          aria-expanded={formOpen}
          aria-controls="add-panel"
          onClick={() => setFormOpen(!formOpen)}
        >
          {formOpen ? "Close form" : "Add entry"}
        </button>
      </header>
      {IS_DEMO && (
        <p className="demo-note">
          Demo with sample data. Your changes stay in this browser and reset when you reload.
        </p>
      )}

      <main>
        <section
          id="add-panel"
          className={formOpen ? "panel add-panel open" : "panel add-panel"}
          aria-labelledby="add-heading"
        >
          <h2 id="add-heading">Add entry</h2>
          <TelemetryForm onAdd={handleAdd} />
        </section>

        <section className="panel list-panel" aria-labelledby="list-heading">
          <div className="list-header">
            <h2 id="list-heading" ref={listHeading} tabIndex={-1}>
              Entries
            </h2>
            {entries && (
              <p className="count">
                {visible.length === entries.length
                  ? `${entries.length} total`
                  : `${visible.length} of ${entries.length}`}
              </p>
            )}
            <button type="button" disabled={loading} onClick={handleRefresh}>
              {loading ? "Loading…" : "Refresh"}
            </button>
          </div>

          <TelemetryFilters filters={filters} onChange={setFilters} />
          <SortSelect sort={sort} onSort={setSort} />

          {/* Always present, because screen readers only announce changes inside an existing region. */}
          <div role="status">{notice && <p className="message success">{notice}</p>}</div>
          {deleteError && (
            <p className="message error" role="alert">
              {deleteError}
            </p>
          )}
          {loadError && (
            <div className="message error" role="alert">
              <p>
                {loadError}
                {entries && " The list may be out of date."}
              </p>
              <button type="button" disabled={loading} onClick={handleRefresh}>
                Try again
              </button>
            </div>
          )}

          {entries === null && loading && !loadError && (
            <div className="empty">
              <span className="spinner" aria-hidden="true" />
              <p>Loading telemetry…</p>
            </div>
          )}
          {entries?.length === 0 && (
            <p className="empty">No telemetry yet. Add an entry and it will appear here.</p>
          )}
          {entries && entries.length > 0 && visible.length === 0 && (
            <p className="empty">No entries match your filters.</p>
          )}
          {visible.length > 0 && (
            <TelemetryTable
              entries={visible}
              sort={sort}
              onSort={setSort}
              onDelete={handleDelete}
            />
          )}
        </section>
      </main>
    </>
  );
}

/** Replaces the sortable column headings in the card layout, where the headings are hidden. */
function SortSelect({ sort, onSort }: { sort: Sort; onSort: (sort: Sort) => void }) {
  return (
    <label className="field sort-select">
      <span>Sort by</span>
      <select
        value={`${sort.key} ${sort.descending ? "desc" : "asc"}`}
        onChange={(event) => {
          const [key, order] = event.target.value.split(" ");
          onSort({ key: key as SortKey, descending: order === "desc" });
        }}
      >
        <option value="timestamp desc">Newest first</option>
        <option value="timestamp asc">Oldest first</option>
        <option value="altitude desc">Highest altitude</option>
        <option value="altitude asc">Lowest altitude</option>
        <option value="velocity desc">Highest velocity</option>
        <option value="velocity asc">Lowest velocity</option>
        <option value="satelliteId asc">Satellite ID, A to Z</option>
        <option value="satelliteId desc">Satellite ID, Z to A</option>
      </select>
    </label>
  );
}
