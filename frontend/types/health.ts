export type DependencyStatus = "ok" | "error";

export interface HealthResponse {
  status: "ok" | "degraded";
  db: DependencyStatus;
  redis: DependencyStatus;
}
