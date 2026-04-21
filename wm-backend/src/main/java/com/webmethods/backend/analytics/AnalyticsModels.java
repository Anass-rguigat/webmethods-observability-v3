package com.webmethods.backend.analytics;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class AnalyticsModels {

  private AnalyticsModels() {}

  public record DataPoint(Instant time, double value) {}

  public record SummaryResponse(
      long totalLogsLast1h,
      long totalErrorsLast1h,
      double errorRateLast1h,
      long totalWarningsLast1h,
      double logsPerMinuteLast5m,
      long activeServices,
      String topErrorService,
      long criticalAlertsActive) {}

  public record ServiceStatsResponse(
      String serviceName,
      String serviceType,
      long totalInvocations,
      long totalErrors,
      double errorRate,
      double avgDurationMs,
      double maxDurationMs,
      Instant lastSeen,
      List<String> tags) {}

  public record TopErrorResponse(
      String errorMessage,
      long count,
      double percentage,
      Instant lastSeen,
      String affectedService) {}

  public record SlowServiceResponse(
      String serviceName,
      double avgDurationMs,
      double p95DurationMs,
      long callCount,
      double slowCallPct) {}

  public record AnomalyResponse(
      String service,
      String anomalyType,
      Instant detectedAt,
      double currentValue,
      double baselineValue,
      String severity,
      String description) {}

  public record DistributionResponse(
      Map<String, Long> byLevel,
      Map<String, Long> byServiceType,
      Map<String, Long> byPerformanceCategory,
      Map<String, Long> byErrorType) {}
}

