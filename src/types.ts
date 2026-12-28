/** Statuses the API accepts. The brief only names "healthy" and "critical". */
export const STATUSES = ["healthy", "warning", "critical"] as const;
export type HealthStatus = (typeof STATUSES)[number];

export interface NewTelemetry {
  satelliteId: string;
  /** ISO 8601, in UTC. */
  timestamp: string;
  /** Kilometres. */
  altitude: number;
  /** Kilometres per second. */
  velocity: number;
  status: HealthStatus;
}

export interface Telemetry extends NewTelemetry {
  id: number;
}
