package com.webmethods.backend.insights;

import java.time.Instant;
import java.util.Map;
import lombok.Data;

@Data
public class Insight {
  private String id;
  private InsightType type;
  private Severity severity;
  private String title;
  private String description;
  private String recommendation;
  private String affectedService;
  private double metricValue;
  private double threshold;
  private Instant detectedAt;
  private boolean resolved;
  private Map<String, Object> metadata;

  public enum InsightType {
    ERROR_SPIKE,
    HIGH_ERROR_RATE,
    SLOW_SERVICE,
    SLOW_SERVICE_IMPROVED,
    TOP_ERROR_CONCENTRATION,
    CASCADE_FAILURE,
    DEAD_LETTER_ACCUMULATION,
    CACHE_MISS_STORM,
    THREAD_POOL_SATURATION,
    ANOMALY_DETECTED,
    SERVICE_DOWN
  }

  public enum Severity {
    CRITICAL,
    HIGH,
    MEDIUM,
    LOW,
    INFO
  }
}

