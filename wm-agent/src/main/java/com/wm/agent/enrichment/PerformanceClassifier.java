package com.wm.agent.enrichment;

import org.springframework.stereotype.Component;

@Component
public class PerformanceClassifier {

  public enum PerformanceCategory {
    FAST,
    NORMAL,
    SLOW,
    VERY_SLOW,
    CRITICAL
  }

  public PerformanceCategory classify(Long durationMs) {
    if (durationMs == null) {
      return PerformanceCategory.NORMAL;
    }
    if (durationMs < 200) {
      return PerformanceCategory.FAST;
    }
    if (durationMs < 500) {
      return PerformanceCategory.NORMAL;
    }
    if (durationMs < 1000) {
      return PerformanceCategory.SLOW;
    }
    if (durationMs < 3000) {
      return PerformanceCategory.VERY_SLOW;
    }
    return PerformanceCategory.CRITICAL;
  }
}

