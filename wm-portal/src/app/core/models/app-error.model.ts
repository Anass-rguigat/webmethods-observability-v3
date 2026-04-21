/** Normalized API / HTTP failure for UI and logging. */
export interface AppError {
  status: number;
  message: string;
  code?: string;
  details?: unknown;
}
