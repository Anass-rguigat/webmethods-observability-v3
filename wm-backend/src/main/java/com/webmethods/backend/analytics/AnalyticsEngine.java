package com.webmethods.backend.analytics;

import com.wm.backend.model.LogEvent;
import java.time.Instant;
import org.springframework.stereotype.Component;

@Component
public class AnalyticsEngine {

  private final TimeSeriesStore timeSeriesStore;
  private final ServiceStatsRegistry serviceStatsRegistry;

  public AnalyticsEngine(TimeSeriesStore timeSeriesStore, ServiceStatsRegistry serviceStatsRegistry) {
    this.timeSeriesStore = timeSeriesStore;
    this.serviceStatsRegistry = serviceStatsRegistry;
  }

  public void process(LogEvent entry) {
    if (entry == null) {
      return;
    }
    Instant ts = entry.getTimestamp() == null ? Instant.now() : entry.getTimestamp();
    String serviceType = normalize(entry.getServiceType() != null ? entry.getServiceType() : entry.getLogType(), "ALL");
    String serviceName = normalize(entry.getServiceName(), "ALL");
    String level = normalize(entry.getLevel(), "INFO").toUpperCase();

    timeSeriesStore.increment(serviceType, "logs_count", ts);
    timeSeriesStore.increment(serviceName, "logs_by_level_" + level, ts);
    if ("ERROR".equals(level)) {
      timeSeriesStore.increment(serviceName, "error_count", ts);
    }
    if (entry.getDurationMs() != null) {
      timeSeriesStore.record(serviceName, "latency", entry.getDurationMs(), ts);
    }
    serviceStatsRegistry.updateServiceStats(entry);
  }

  private static String normalize(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }
}

