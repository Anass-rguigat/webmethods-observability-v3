package com.webmethods.backend.analytics;

import com.wm.backend.model.LogEvent;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;
import org.springframework.stereotype.Component;

@Component
public class ServiceStatsRegistry {

  private final Map<String, ServiceStats> statsByService = new ConcurrentHashMap<>();
  private final Map<String, ErrorAggregate> errorsByFingerprint = new ConcurrentHashMap<>();
  private final Map<String, LongAdder> byLevel = new ConcurrentHashMap<>();
  private final Map<String, LongAdder> byServiceType = new ConcurrentHashMap<>();
  private final Map<String, LongAdder> byPerformanceCategory = new ConcurrentHashMap<>();
  private final Map<String, LongAdder> byErrorType = new ConcurrentHashMap<>();

  public void updateServiceStats(LogEvent entry) {
    String serviceName = normalize(entry.getServiceName(), "ALL");
    String serviceType = normalize(entry.getServiceType() != null ? entry.getServiceType() : entry.getLogType(), "ALL");
    ServiceStats stats = statsByService.computeIfAbsent(serviceName, k -> new ServiceStats(serviceName, serviceType));
    stats.update(entry);

    incrementMap(byLevel, normalize(entry.getLevel(), "UNKNOWN"));
    incrementMap(byServiceType, serviceType);
    incrementMap(byPerformanceCategory, normalize(entry.getPerformanceCategory(), "NORMAL"));
    incrementMap(byErrorType, normalize(entry.getErrorType(), "NONE"));

    if ("ERROR".equalsIgnoreCase(entry.getLevel())) {
      String fp = normalize(entry.getFingerprint(), serviceName + ":unknown");
      errorsByFingerprint.compute(fp, (k, existing) -> {
        if (existing == null) {
          return new ErrorAggregate(
              normalize(entry.getErrorMessage(), "UNKNOWN_ERROR"),
              1L,
              Instant.now(),
              serviceName);
        }
        existing.count++;
        existing.lastSeen = Instant.now();
        return existing;
      });
    }
  }

  public List<ServiceStats> allServiceStats() {
    return new ArrayList<>(statsByService.values());
  }

  public long activeServicesCount(Instant threshold) {
    return statsByService.values().stream().filter(s -> s.lastSeen != null && !s.lastSeen.isBefore(threshold)).count();
  }

  public String topErrorService() {
    return statsByService.values().stream()
        .max((a, b) -> Long.compare(a.totalErrors, b.totalErrors))
        .map(s -> s.serviceName)
        .orElse("NONE");
  }

  public List<ErrorAggregate> topErrors(int limit) {
    return errorsByFingerprint.values().stream()
        .sorted((a, b) -> Long.compare(b.count, a.count))
        .limit(limit)
        .toList();
  }

  public long totalErrorEvents() {
    return errorsByFingerprint.values().stream().mapToLong(a -> a.count).sum();
  }

  public Map<String, Long> levelDistribution() {
    return snapshot(byLevel);
  }

  public Map<String, Long> serviceTypeDistribution() {
    return snapshot(byServiceType);
  }

  public Map<String, Long> performanceDistribution() {
    return snapshot(byPerformanceCategory);
  }

  public Map<String, Long> errorTypeDistribution() {
    return snapshot(byErrorType);
  }

  private static void incrementMap(Map<String, LongAdder> map, String key) {
    map.computeIfAbsent(key, k -> new LongAdder()).increment();
  }

  private static Map<String, Long> snapshot(Map<String, LongAdder> map) {
    Map<String, Long> out = new HashMap<>();
    map.forEach((k, v) -> out.put(k, v.longValue()));
    return out;
  }

  private static String normalize(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }

  public static final class ServiceStats {
    private final String serviceName;
    private final String serviceType;
    private long totalInvocations;
    private long totalErrors;
    private long totalWarnings;
    private double sumDuration;
    private long countWithDuration;
    private double maxDuration;
    private final Map<String, Long> errorCounts = new ConcurrentHashMap<>();
    private final Deque<Double> durationSamples = new ArrayDeque<>();
    private Instant lastSeen;
    private Instant firstSeen;

    private ServiceStats(String serviceName, String serviceType) {
      this.serviceName = serviceName;
      this.serviceType = serviceType;
    }

    private synchronized void update(LogEvent entry) {
      totalInvocations++;
      Instant now = Instant.now();
      if (firstSeen == null) {
        firstSeen = now;
      }
      lastSeen = now;

      if ("ERROR".equalsIgnoreCase(entry.getLevel())) {
        totalErrors++;
        String key = normalize(entry.getErrorMessage(), "UNKNOWN_ERROR");
        errorCounts.put(key, errorCounts.getOrDefault(key, 0L) + 1L);
      } else if ("WARN".equalsIgnoreCase(entry.getLevel())) {
        totalWarnings++;
      }

      if (entry.getDurationMs() != null) {
        double d = entry.getDurationMs();
        sumDuration += d;
        countWithDuration++;
        maxDuration = Math.max(maxDuration, d);
        durationSamples.addLast(d);
        while (durationSamples.size() > 5000) {
          durationSamples.pollFirst();
        }
      }
    }

    public synchronized double errorRate() {
      if (totalInvocations == 0) {
        return 0.0d;
      }
      return (double) totalErrors / (double) totalInvocations;
    }

    public synchronized double avgDuration() {
      if (countWithDuration == 0) {
        return 0.0d;
      }
      return sumDuration / (double) countWithDuration;
    }

    public synchronized double p95Duration() {
      if (durationSamples.isEmpty()) {
        return 0.0d;
      }
      List<Double> sorted = new ArrayList<>(durationSamples);
      sorted.sort(Double::compareTo);
      int idx = (int) Math.ceil(sorted.size() * 0.95d) - 1;
      idx = Math.max(0, Math.min(idx, sorted.size() - 1));
      return sorted.get(idx);
    }

    public synchronized double slowCallPct(double thresholdMs) {
      if (durationSamples.isEmpty()) {
        return 0.0d;
      }
      long slow = durationSamples.stream().filter(v -> v > thresholdMs).count();
      return (double) slow / (double) durationSamples.size();
    }

    public String serviceName() {
      return serviceName;
    }

    public String serviceType() {
      return serviceType;
    }

    public synchronized long totalInvocations() {
      return totalInvocations;
    }

    public synchronized long totalErrors() {
      return totalErrors;
    }

    public synchronized long totalWarnings() {
      return totalWarnings;
    }

    public synchronized double maxDuration() {
      return maxDuration;
    }

    public synchronized Instant lastSeen() {
      return lastSeen;
    }

    public synchronized List<String> tags() {
      List<String> tags = new ArrayList<>();
      if (errorRate() > 0.2d) {
        tags.add("high-error-rate");
      }
      if (avgDuration() > 1000.0d) {
        tags.add("slow");
      }
      if (lastSeen != null && lastSeen.isAfter(Instant.now().minus(5, ChronoUnit.MINUTES))) {
        tags.add("active");
      }
      return tags;
    }
  }

  public static final class ErrorAggregate {
    private final String errorMessage;
    private long count;
    private Instant lastSeen;
    private final String affectedService;

    private ErrorAggregate(String errorMessage, long count, Instant lastSeen, String affectedService) {
      this.errorMessage = errorMessage;
      this.count = count;
      this.lastSeen = lastSeen;
      this.affectedService = affectedService;
    }

    public String errorMessage() {
      return errorMessage;
    }

    public long count() {
      return count;
    }

    public Instant lastSeen() {
      return lastSeen;
    }

    public String affectedService() {
      return affectedService;
    }
  }
}

