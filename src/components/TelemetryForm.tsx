import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "../api";
import { STATUSES, type NewTelemetry } from "../types";
import { errorMessage } from "../useTelemetry";
import { validate, type FormErrors, type FormValues } from "../validation";
import { capitalise } from "../view";

interface Props {
  onAdd: (entry: NewTelemetry) => Promise<unknown>;
}

/** Keep the fields in the order they appear on screen: showErrors focuses the first invalid one. */
function emptyForm(): FormValues {
  return {
    satelliteId: "",
    timestamp: new Date().toISOString().slice(0, 19), // now, in UTC
    altitude: "",
    velocity: "",
    status: "healthy",
  };
}

export function TelemetryForm({ onAdd }: Props) {
  const [values, setValues] = useState(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  function focusField(name: string) {
    form.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
  }

  function showErrors(found: FormErrors) {
    setErrors(found);
    const first = (Object.keys(values) as (keyof FormValues)[]).find((name) => found[name]);
    if (first) focusField(first);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSubmitError(null);

    const result = validate(values);
    showErrors(result.errors ?? {});
    if (!result.entry) return;

    setSaving(true);
    try {
      await onAdd(result.entry);
      setValues(emptyForm());
      focusField("satelliteId");
    } catch (error) {
      // Keep what was typed, so it can be corrected or sent again.
      setSubmitError(errorMessage(error));
      if (error instanceof ApiError) showErrors(error.fields);
    } finally {
      setSaving(false);
    }
  }

  /** Props shared by every input. */
  const control = (name: keyof FormValues) => ({
    name,
    id: `add-${name}`,
    value: values[name],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [name]: event.target.value });
      setErrors({ ...errors, [name]: undefined });
    },
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `add-${name}-error` : undefined,
  });

  const field = (name: keyof FormValues, label: string, input: ReactNode) => (
    <div className="field">
      <label htmlFor={`add-${name}`}>{label}</label>
      {input}
      {errors[name] && (
        <p className="field-error" id={`add-${name}-error`}>
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    // noValidate: our own messages replace the browser's pop-ups.
    <form ref={form} className="entry-form" onSubmit={handleSubmit} noValidate>
      {field(
        "satelliteId",
        "Satellite ID",
        <input type="text" autoComplete="off" {...control("satelliteId")} />,
      )}
      {field(
        "timestamp",
        "Timestamp (UTC)",
        <input type="datetime-local" step="1" {...control("timestamp")} />,
      )}
      {field(
        "altitude",
        "Altitude (km)",
        <input type="number" inputMode="decimal" min="0" step="any" {...control("altitude")} />,
      )}
      {field(
        "velocity",
        "Velocity (km/s)",
        <input type="number" inputMode="decimal" min="0" step="any" {...control("velocity")} />,
      )}
      {field(
        "status",
        "Health status",
        <select {...control("status")}>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {capitalise(status)}
            </option>
          ))}
        </select>,
      )}
      {submitError && (
        <p className="message error" role="alert">
          {submitError}
        </p>
      )}
      <button type="submit" className="primary" disabled={saving}>
        {saving ? "Adding…" : "Add entry"}
      </button>
    </form>
  );
}
