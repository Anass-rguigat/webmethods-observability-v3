package com.wm.agent.enrichment;

import com.wm.agent.parser.ParsedLogEntry;
import java.time.Instant;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
public class LogEnrichmentEngine {

  private final PerformanceClassifier performanceClassifier;
  private final ErrorClassifier errorClassifier;
  private final AnomalyDetector anomalyDetector;

  public LogEnrichmentEngine(
      PerformanceClassifier performanceClassifier,
      ErrorClassifier errorClassifier,
      AnomalyDetector anomalyDetector) {
    this.performanceClassifier = performanceClassifier;
    this.errorClassifier = errorClassifier;
    this.anomalyDetector = anomalyDetector;
  }

  public void enrich(ParsedLogEntry entry, String rawSourceType) {
    if (entry == null) {
      return;
    }
    entry.setServiceType(normalizeType(rawSourceType));
    entry.setHost(envOrDefault("WM_HOST", "unknown"));
    entry.setEnvironment(envOrDefault("WM_ENV", "dev"));
    entry.setIngestedAt(Instant.now());
    entry.setPerformanceCategory(performanceClassifier.classify(entry.getDurationMs()).name());
    entry.setErrorType(errorClassifier.classify(entry).name());
    entry.setImpactedService(detectImpactedService(entry));
    entry.setAnomalyFlag(anomalyDetector.isAnomaly(entry));
    entry.setServiceFamily(detectServiceFamily(entry.getServiceName()));
    entry.setSlowService(entry.getDurationMs() != null && entry.getDurationMs() > 1000);
    entry.setSeverityScore(severityScore(entry.getLevel()));
  }

  private static String detectServiceFamily(String serviceName) {
    if (serviceName == null) {
      return "GENERAL";
    }
    if (serviceName.contains("Order")) {
      return "ORDER_MANAGEMENT";
    }
    if (serviceName.contains("Payment")) {
      return "PAYMENT";
    }
    if (serviceName.contains("Customer")) {
      return "CRM";
    }
    if (serviceName.contains("Inventory")) {
      return "INVENTORY";
    }
    if (serviceName.contains("Notification")) {
      return "NOTIFICATIONS";
    }
    return "GENERAL";
  }

  private static String detectImpactedService(ParsedLogEntry entry) {
    String type = entry.getLogType() == null ? "" : entry.getLogType().toUpperCase(Locale.ROOT);
    if ("TC".equals(type)) {
      if ("MISS".equalsIgnoreCase(entry.getCacheResult())) {
        return "IS_CACHE_CONSUMERS";
      }
      return "TERRACOTTA_CLUSTER";
    }
    if ("UM".equals(type)) {
      if (entry.getQueueName() != null && !entry.getQueueName().isBlank()) {
        return "QUEUE_CONSUMER_" + entry.getQueueName();
      }
      return "UM_CONSUMER";
    }
    if ("IS".equals(type)) {
      return entry.getServiceName() == null ? "UNKNOWN" : entry.getServiceName();
    }
    return "UNKNOWN";
  }

  private static int severityScore(String level) {
    if (level == null) {
      return 0;
    }
    return switch (level.toUpperCase(Locale.ROOT)) {
      case "ERROR" -> 3;
      case "WARN" -> 2;
      case "INFO" -> 1;
      default -> 0;
    };
  }

  private static String normalizeType(String type) {
    if (type == null) {
      return "UNKNOWN";
    }
    String t = type.toUpperCase(Locale.ROOT);
    if (t.contains("IS")) {
      return "IS";
    }
    if (t.contains("UM")) {
      return "UM";
    }
    if (t.contains("TC")) {
      return "TC";
    }
    return "UNKNOWN";
  }

  private static String envOrDefault(String key, String fallback) {
    String val = System.getenv(key);
    if (val == null || val.isBlank()) {
      return fallback;
    }
    return val;
  }
}

