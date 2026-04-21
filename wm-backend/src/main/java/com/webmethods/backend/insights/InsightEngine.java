package com.webmethods.backend.insights;

import com.webmethods.backend.analytics.ServiceStatsRegistry;
import com.webmethods.backend.correlation.CorrelationFlow;
import com.webmethods.backend.correlation.CorrelationStore;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class InsightEngine {

  private final ServiceStatsRegistry serviceStatsRegistry;
  private final CorrelationStore correlationStore;

  public InsightEngine(ServiceStatsRegistry serviceStatsRegistry, CorrelationStore correlationStore) {
    this.serviceStatsRegistry = serviceStatsRegistry;
    this.correlationStore = correlationStore;
  }

  public List<Insight> generateInsights() {
    List<Insight> insights = new ArrayList<>();
    insights.addAll(analyzeErrorRates());
    insights.addAll(analyzeSlowServices());
    insights.addAll(analyzeErrorConcentration());
    insights.addAll(analyzeCascadeFailures());
    insights.addAll(analyzeDeadLetters());
    insights.addAll(analyzeCacheMisses());
    return insights;
  }

  private List<Insight> analyzeErrorRates() {
    List<Insight> out = new ArrayList<>();
    for (ServiceStatsRegistry.ServiceStats s : serviceStatsRegistry.allServiceStats()) {
      double errorRate = s.errorRate();
      if (errorRate > 0.5d) {
        out.add(
            insight(
                Insight.InsightType.HIGH_ERROR_RATE,
                Insight.Severity.CRITICAL,
                "50%+ Error Rate on " + s.serviceName(),
                s.serviceName()
                    + " is failing "
                    + roundPct(errorRate)
                    + "% of requests. Total errors: "
                    + s.totalErrors()
                    + ".",
                "Check service logs immediately. Possible causes: downstream failure, invalid input, or resource exhaustion.",
                s.serviceName(),
                errorRate,
                0.5d,
                Map.of("totalErrors", s.totalErrors(), "totalInvocations", s.totalInvocations())));
      } else if (errorRate > 0.2d) {
        out.add(
            insight(
                Insight.InsightType.HIGH_ERROR_RATE,
                Insight.Severity.HIGH,
                "High Error Rate on " + s.serviceName(),
                s.serviceName()
                    + " is failing "
                    + roundPct(errorRate)
                    + "% of requests. Total errors: "
                    + s.totalErrors()
                    + ".",
                "Investigate recent deployments and dependency failures for this service.",
                s.serviceName(),
                errorRate,
                0.2d,
                Map.of("totalErrors", s.totalErrors(), "totalInvocations", s.totalInvocations())));
      }
    }
    return out;
  }

  private List<Insight> analyzeSlowServices() {
    List<Insight> out = new ArrayList<>();
    for (ServiceStatsRegistry.ServiceStats s : serviceStatsRegistry.allServiceStats()) {
      double avgDuration = s.avgDuration();
      if (avgDuration > 1000.0d) {
        Insight.Severity severity =
            avgDuration > 3000.0d
                ? Insight.Severity.CRITICAL
                : avgDuration > 2000.0d ? Insight.Severity.HIGH : Insight.Severity.MEDIUM;
        out.add(
            insight(
                Insight.InsightType.SLOW_SERVICE,
                severity,
                "Service " + s.serviceName() + " is slow (" + Math.round(avgDuration) + "ms avg)",
                "Average response time is "
                    + Math.round(avgDuration)
                    + "ms which is "
                    + round1(avgDuration / 200.0d)
                    + "x above the 200ms target. Slowest call: "
                    + Math.round(s.maxDuration())
                    + "ms.",
                "Review thread pool size, database query plans, and downstream service health.",
                s.serviceName(),
                avgDuration,
                1000.0d,
                Map.of("avgDurationMs", avgDuration, "maxDurationMs", s.maxDuration())));
      }
    }
    return out;
  }

  private List<Insight> analyzeErrorConcentration() {
    List<ServiceStatsRegistry.ErrorAggregate> top = serviceStatsRegistry.topErrors(1);
    long totalErrors = serviceStatsRegistry.totalErrorEvents();
    if (top.isEmpty() || totalErrors == 0L) {
      return List.of();
    }

    ServiceStatsRegistry.ErrorAggregate err = top.get(0);
    double pct = (double) err.count() * 100.0d / (double) totalErrors;
    if (pct <= 70.0d) {
      return List.of();
    }

    Insight i =
        insight(
            Insight.InsightType.TOP_ERROR_CONCENTRATION,
            Insight.Severity.HIGH,
            "70%+ of errors are the same type",
            "The error ["
                + err.errorMessage()
                + "] accounts for "
                + round1(pct)
                + "% of all errors on service "
                + err.affectedService()
                + ". This indicates a systematic issue.",
            "Fix this single error and you eliminate " + round1(pct) + "% of all failures.",
            err.affectedService(),
            pct,
            70.0d,
            Map.of("errorMessage", err.errorMessage(), "count", err.count(), "totalErrors", totalErrors));
    return List.of(i);
  }

  private List<Insight> analyzeCascadeFailures() {
    Instant threshold = Instant.now().minus(5, ChronoUnit.MINUTES);
    Map<String, List<CorrelationFlow>> byFailurePoint =
        correlationStore.allFlows().stream()
            .filter(f -> f.getStartTime() != null && !f.getStartTime().isBefore(threshold))
            .filter(f -> "FAILED".equalsIgnoreCase(f.getOverallStatus()))
            .filter(f -> f.getFailurePoint() != null && !f.getFailurePoint().isBlank())
            .collect(Collectors.groupingBy(CorrelationFlow::getFailurePoint));

    List<Insight> out = new ArrayList<>();
    for (Map.Entry<String, List<CorrelationFlow>> e : byFailurePoint.entrySet()) {
      if (e.getValue().size() > 3) {
        String affected =
            e.getValue().stream()
                .flatMap(f -> f.getServiceChain().stream())
                .distinct()
                .limit(5)
                .collect(Collectors.joining(", "));
        out.add(
            insight(
                Insight.InsightType.CASCADE_FAILURE,
                Insight.Severity.CRITICAL,
                "Cascade failure detected at " + e.getKey(),
                "In the last 5 minutes, "
                    + e.getValue().size()
                    + " request flows failed at the same point: "
                    + e.getKey()
                    + ". This is causing downstream failures in: "
                    + affected
                    + ".",
                "Isolate " + e.getKey() + " immediately. Check circuit breakers and timeouts.",
                e.getKey(),
                e.getValue().size(),
                3.0d,
                Map.of("failedCount", e.getValue().size(), "affectedServices", affected)));
      }
    }
    return out;
  }

  private List<Insight> analyzeDeadLetters() {
    List<Insight> out = new ArrayList<>();
    for (ServiceStatsRegistry.ServiceStats s : serviceStatsRegistry.allServiceStats()) {
      if (!"UM".equalsIgnoreCase(s.serviceType())) {
        continue;
      }
      long dlqCount =
          s.tags().stream().anyMatch(t -> t.toLowerCase().contains("dead")) ? s.totalErrors() : 0L;
      if (dlqCount > 0) {
        out.add(
            insight(
                Insight.InsightType.DEAD_LETTER_ACCUMULATION,
                Insight.Severity.HIGH,
                "Dead letter queue growing on " + s.serviceName(),
                "Queue "
                    + s.serviceName()
                    + " has "
                    + dlqCount
                    + " unprocessed messages. Messages are being rejected after max retries.",
                "Investigate consumer errors. Check if consumer service is healthy.",
                s.serviceName(),
                dlqCount,
                1.0d,
                Map.of("queueName", s.serviceName(), "deadLetterCount", dlqCount)));
      }
    }
    return out;
  }

  private List<Insight> analyzeCacheMisses() {
    Instant threshold = Instant.now().minus(5, ChronoUnit.MINUTES);
    List<CorrelationFlow> tcFlows =
        correlationStore.allFlows().stream()
            .filter(f -> f.getStartTime() != null && !f.getStartTime().isBefore(threshold))
            .filter(
                f ->
                    f.getHops().stream()
                        .anyMatch(h -> "TC".equalsIgnoreCase(h.getServiceType())))
            .toList();
    if (tcFlows.isEmpty()) {
      return List.of();
    }
    long totalTcHops =
        tcFlows.stream()
            .flatMap(f -> f.getHops().stream())
            .filter(h -> "TC".equalsIgnoreCase(h.getServiceType()))
            .count();
    long misses =
        tcFlows.stream()
            .flatMap(f -> f.getHops().stream())
            .filter(h -> "TC".equalsIgnoreCase(h.getServiceType()))
            .filter(
                h ->
                    "MISS".equalsIgnoreCase(h.getStatus())
                        || safe(h.getRawMessage()).toUpperCase().contains("MISS"))
            .count();
    if (totalTcHops == 0) {
      return List.of();
    }
    double missRate = (double) misses * 100.0d / (double) totalTcHops;
    if (missRate <= 40.0d) {
      return List.of();
    }
    double latencyImpact = Math.min(2500.0d, missRate * 8.0d);
    Insight i =
        insight(
            Insight.InsightType.CACHE_MISS_STORM,
            Insight.Severity.HIGH,
            "High cache miss rate: " + round1(missRate) + "%",
            "Terracotta cache hit rate dropped to "
                + round1(100.0d - missRate)
                + "%. This means "
                + misses
                + " requests are hitting the database directly, increasing latency by ~"
                + round1(latencyImpact)
                + "ms per request.",
            "Check if cache was recently evicted or if data set size increased. Consider increasing cache capacity.",
            "TC",
            missRate,
            40.0d,
            Map.of("misses", misses, "totalTcHops", totalTcHops));
    return List.of(i);
  }

  private static Insight insight(
      Insight.InsightType type,
      Insight.Severity severity,
      String title,
      String description,
      String recommendation,
      String affectedService,
      double metricValue,
      double threshold,
      Map<String, Object> metadata) {
    Insight i = new Insight();
    i.setId(UUID.randomUUID().toString());
    i.setType(type);
    i.setSeverity(severity);
    i.setTitle(title);
    i.setDescription(description);
    i.setRecommendation(recommendation);
    i.setAffectedService(affectedService);
    i.setMetricValue(metricValue);
    i.setThreshold(threshold);
    i.setDetectedAt(Instant.now());
    i.setResolved(false);
    i.setMetadata(new HashMap<>(metadata));
    return i;
  }

  private static double roundPct(double v) {
    return Math.round(v * 1000.0d) / 10.0d;
  }

  private static double round1(double v) {
    return Math.round(v * 10.0d) / 10.0d;
  }

  private static String safe(String value) {
    return value == null ? "" : value;
  }
}

