package com.webmethods.backend.insights;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/insights")
public class InsightController {

  private final InsightStore insightStore;
  private final InsightScheduler insightScheduler;

  public InsightController(InsightStore insightStore, InsightScheduler insightScheduler) {
    this.insightStore = insightStore;
    this.insightScheduler = insightScheduler;
  }

  @GetMapping
  public List<Insight> list(
      @RequestParam(required = false) String severity, @RequestParam(required = false) String type) {
    Insight.Severity sev = parseSeverity(severity);
    Insight.InsightType insightType = parseType(type);
    if (insightStore.getAll().isEmpty()) {
      insightScheduler.runInsightGeneration();
    }
    return insightStore.getFiltered(sev, insightType);
  }

  @GetMapping("/count")
  public Map<String, Long> count() {
    if (insightStore.getAll().isEmpty()) {
      insightScheduler.runInsightGeneration();
    }
    long total = insightStore.getAll().size();
    return Map.of(
        "total", total,
        "critical", insightStore.countBySeverity(Insight.Severity.CRITICAL),
        "high", insightStore.countBySeverity(Insight.Severity.HIGH),
        "medium", insightStore.countBySeverity(Insight.Severity.MEDIUM),
        "low", insightStore.countBySeverity(Insight.Severity.LOW));
  }

  private static Insight.Severity parseSeverity(String value) {
    if (value == null || value.isBlank()) {
      return null;
    }
    try {
      return Insight.Severity.valueOf(value.toUpperCase());
    } catch (IllegalArgumentException e) {
      return null;
    }
  }

  private static Insight.InsightType parseType(String value) {
    if (value == null || value.isBlank()) {
      return null;
    }
    try {
      return Insight.InsightType.valueOf(value.toUpperCase());
    } catch (IllegalArgumentException e) {
      return null;
    }
  }
}

