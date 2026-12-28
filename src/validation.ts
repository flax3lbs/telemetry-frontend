import { STATUSES, type HealthStatus, type NewTelemetry } from "./types";

/** The form's raw values, all strings as they come from the inputs. */
export type FormValues = Record<keyof NewTelemetry, string>;
export type FormErrors = Partial<Record<keyof NewTelemetry, string>>;

type Result = { entry: NewTelemetry; errors: null } | { entry: null; errors: FormErrors };

const MAX_ID_LENGTH = 100;

/** Applies the same rules as the API, so mistakes show up before anything is sent. */
export function validate(values: FormValues): Result {
  const errors: FormErrors = {};

  const satelliteId = values.satelliteId.trim();
  if (!satelliteId) errors.satelliteId = "Enter a satellite ID.";
  else if (satelliteId.length > MAX_ID_LENGTH)
    errors.satelliteId = `Use ${MAX_ID_LENGTH} characters or fewer.`;

  // The input gives a time without an offset. The form labels it as UTC, so read it as UTC.
  const time = new Date(`${values.timestamp}Z`);
  if (Number.isNaN(time.getTime())) errors.timestamp = "Enter a date and time.";

  const altitude = positiveNumber(values.altitude);
  if (altitude === null) errors.altitude = "Enter a number greater than 0.";

  const velocity = positiveNumber(values.velocity);
  if (velocity === null) errors.velocity = "Enter a number greater than 0.";

  if (!isStatus(values.status)) errors.status = "Choose a health status.";

  if (Object.keys(errors).length > 0) return { entry: null, errors };
  return {
    entry: {
      satelliteId,
      timestamp: time.toISOString(),
      altitude: altitude!,
      velocity: velocity!,
      status: values.status as HealthStatus,
    },
    errors: null,
  };
}

function positiveNumber(text: string): number | null {
  const value = Number(text); // an empty string becomes 0, which is rejected too
  return Number.isFinite(value) && value > 0 ? value : null;
}

function isStatus(text: string): text is HealthStatus {
  return (STATUSES as readonly string[]).includes(text);
}
