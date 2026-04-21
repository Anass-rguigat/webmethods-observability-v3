package com.webmethods.backend.analytics;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

  private final TimeSeriesStore timeSeriesStore;
  private final ServiceStatsRegistry serviceStatsRegistry;

  public AnalyticsController(TimeSeriesStore timeSeriesStore, ServiceStatsRegistry serviceStatsRegistry) {
    this.timeSeriesStore = timeSeriesStore;
    this.serviceStatsRegistry = serviceStatsRegistry;
  }

  @GetMapping("/summary")
  public AnalyticsModels.SummaryResponse summary() {
    Instant now = Instant.now();
    Instant from1h = now.minus(1, ChronoUnit.HOURS);
    long totalLogs = timeSeriesStore.sumAllServices("logs_count", from1h, now);
    long totalErrors = timeSeriesStore.sumAllServices("error_count", from1h, now);
    long totalWarnings = sumLevel("WARN", from1h, now);
    double errorRate = totalLogs == 0 ? 0.0d : (double) totalErrors * 100.0d / (double) totalLogs;
    double logsPerMinuteLast5m =
        timeSeriesStore.sumAllServices("logs_count", now.minus(5, ChronoUnit.MINUTES), now) / 5.0d;
    long activeServices = serviceStatsRegistry.activeServicesCount(now.minus(5, ChronoUnit.MINUTES));
    String topErrorService = serviceStatsRegistry.topErrorService();
    long criticalAlertsActive = serviceStatsRegistry.allServiceStats().stream().filter(s -> s.errorRate() > 0.2d).count();
    return new AnalyticsModels.SummaryResponse(
        totalLogs,
        totalErrors,
        errorRate,
        totalWarnings,
        logsPerMinuteLast5m,
        activeServices,
        topErrorService,
        criticalAlertsActive);
  }

  @GetMapping("/timeseries")
  public List<AnalyticsModels.DataPoint> timeseries(
      @RequestParam String metric,
      @RequestParam String from,
      @RequestParam String to,
      @RequestParam(defaultValue = "ALL") String service) {
    return timeSeriesStore.getTimeSeries(service, metric, Instant.parse(from), Instant.parse(to));
  }

  @GetMapping("/services")
  public List<AnalyticsModels.ServiceStatsResponse> services() {
    return serviceStatsRegistry.allServiceStats().stream()
        .map(
            s ->
                new AnalyticsModels.ServiceStatsResponse(
                    s.serviceName(),
                    s.serviceType(),
                    s.totalInvocations(),
                    s.totalErrors(),
                    s.errorRate() * 100.0d,
                    s.avgDuration(),
                    s.maxDuration(),
                    s.lastSeen(),
                    s.tags()))
        .sorted(Comparator.comparingDouble(AnalyticsModels.ServiceStatsResponse::errorRate).reversed())
        .toList();
  }

  @GetMapping("/errors/top")
  public List<AnalyticsModels.TopErrorResponse> topErrors(
      @RequestParam(defaultValue = "10") int limit, @RequestParam(defaultValue = "60") int minutes) {
    long total = Math.max(1L, serviceStatsRegistry.totalErrorEvents());
    Instant threshold = Instant.now().minus(minutes, ChronoUnit.MINUTES);
    return serviceStatsRegistry.topErrors(limit).stream()
        .filter(e -> e.lastSeen() != null && !e.lastSeen().isBefore(threshold))
        .map(
            e ->
                new AnalyticsModels.TopErrorResponse(
                    e.errorMessage(),
                    e.count(),
                    (double) e.count() * 100.0d / (double) total,
                    e.lastSeen(),
                    e.affectedService()))
        .toList();
  }

  @GetMapping("/services/slow")
  public List<AnalyticsModels.SlowServiceResponse> slowServices(
      @RequestParam(defaultValue = "1000") double threshold,
      @RequestParam(defaultValue = "10") int limit) {
    return serviceStatsRegistry.allServiceStats().stream()
        .filter(s -> s.avgDuration() > threshold)
        .sorted(Comparator.comparingDouble(ServiceStatsRegistry.ServiceStats::avgDuration).reversed())
        .limit(limit)
        .map(
            s ->
                new AnalyticsModels.SlowServiceResponse(
                    s.serviceName(),
                    s.avgDuration(),
                    s.p95Duration(),
                    s.totalInvocations(),
                    s.slowCallPct(threshold) * 100.0d))
        .toList();
  }

  @GetMapping("/anomalies")
  public List<AnalyticsModels.AnomalyResponse> anomalies(@RequestParam(defaultValue = "60") int minutes) {
    Instant now = Instant.now();
    Instant from = now.minus(minutes, ChronoUnit.MINUTES);
    List<AnalyticsModels.AnomalyResponse> out = new ArrayList<>();
    for (ServiceStatsRegistry.ServiceStats s : serviceStatsRegistry.allServiceStats()) {
      long logsLastMinutes = timeSeriesStore.sum(s.serviceName(), "logs_by_level_INFO", from, now)
          + timeSeriesStore.sum(s.serviceName(), "logs_by_level_WARN", from, now)
          + timeSeriesStore.sum(s.serviceName(), "logs_by_level_ERROR", from, now)
          + timeSeriesStore.sum(s.serviceName(), "logs_by_level_DEBUG", from, now);

      long prevHourCount =
          timeSeriesStore.sum(s.serviceName(), "logs_by_level_INFO", now.minus(2, ChronoUnit.HOURS), now.minus(1, ChronoUnit.HOURS))
              + timeSeriesStore.sum(s.serviceName(), "logs_by_level_WARN", now.minus(2, ChronoUnit.HOURS), now.minus(1, ChronoUnit.HOURS))
              + timeSeriesStore.sum(s.serviceName(), "logs_by_level_ERROR", now.minus(2, ChronoUnit.HOURS), now.minus(1, ChronoUnit.HOURS))
              + timeSeriesStore.sum(s.serviceName(), "logs_by_level_DEBUG", now.minus(2, ChronoUnit.HOURS), now.minus(1, ChronoUnit.HOURS));

      double currentPerMinute = minutes == 0 ? 0.0d : (double) logsLastMinutes / (double) minutes;
      double baselinePerMinute = prevHourCount / 60.0d;
      if (baselinePerMinute > 0 && currentPerMinute > baselinePerMinute * 3.0d) {
        out.add(
            new AnalyticsModels.AnomalyResponse(
                s.serviceName(),
                "SPIKE",
                now,
                currentPerMinute,
                baselinePerMinute,
                severity(currentPerMinute / baselinePerMinute),
                "Log volume spike detected"));
      }

      double last5Errors = timeSeriesStore.sum(s.serviceName(), "error_count", now.minus(5, ChronoUnit.MINUTES), now);
      double last5Calls = timeSeriesStore.sum(s.serviceName(), "logs_by_level_INFO", now.minus(5, ChronoUnit.MINUTES), now)
          + timeSeriesStore.sum(s.serviceName(), "logs_by_level_WARN", now.minus(5, ChronoUnit.MINUTES), now)
          + timeSeriesStore.sum(s.serviceName(), "logs_by_level_ERROR", now.minus(5, ChronoUnit.MINUTES), now)
          + timeSeriesStore.sum(s.serviceName(), "logs_by_level_DEBUG", now.minus(5, ChronoUnit.MINUTES), now);
      double last5ErrorRate = last5Calls == 0 ? 0.0d : last5Errors / last5Calls;
      if (last5ErrorRate > 0.2d) {
        out.add(
            new AnalyticsModels.AnomalyResponse(
                s.serviceName(),
                "HIGH_ERROR_RATE",
                now,
                last5ErrorRate * 100.0d,
                20.0d,
                severity(last5ErrorRate / 0.2d),
                "Error rate above threshold"));
      }

      double currentAvg = s.avgDuration();
      List<AnalyticsModels.DataPoint> prevLatency =
          timeSeriesStore.getTimeSeries(
              s.serviceName(), "latency", now.minus(2, ChronoUnit.HOURS), now.minus(1, ChronoUnit.HOURS));
      double prevAvg = prevLatency.stream().mapToDouble(AnalyticsModels.DataPoint::value).average().orElse(0.0d);
      if (prevAvg > 0 && currentAvg > prevAvg * 2.0d) {
        out.add(
            new AnalyticsModels.AnomalyResponse(
                s.serviceName(),
                "SLOW_RESPONSE",
                now,
                currentAvg,
                prevAvg,
                severity(currentAvg / prevAvg),
                "Response time regression"));
      }
    }
    return out;
  }

  @GetMapping("/distribution")
  public AnalyticsModels.DistributionResponse distribution() {
    return new AnalyticsModels.DistributionResponse(
        serviceStatsRegistry.levelDistribution(),
        serviceStatsRegistry.serviceTypeDistribution(),
        serviceStatsRegistry.performanceDistribution(),
        serviceStatsRegistry.errorTypeDistribution());
  }

  private long sumLevel(String level, Instant from, Instant to) {
    return serviceStatsRegistry.allServiceStats().stream()
        .mapToLong(s -> timeSeriesStore.sum(s.serviceName(), "logs_by_level_" + level, from, to))
        .sum();
  }

  private static String severity(double ratio) {
    if (ratio >= 4.0d) {
      return "CRITICAL";
    }
    if (ratio >= 3.0d) {
      return "HIGH";
    }
    if (ratio >= 2.0d) {
      return "MEDIUM";
    }
    return "LOW";
  }
}

