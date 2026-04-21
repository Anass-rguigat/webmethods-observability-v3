/** Prometheus HTTP API envelope (instant & range). */
export interface PrometheusQueryResponse<T = unknown> {
  status: string;
  data: {
    resultType?: string;
    result: T;
  };
}
