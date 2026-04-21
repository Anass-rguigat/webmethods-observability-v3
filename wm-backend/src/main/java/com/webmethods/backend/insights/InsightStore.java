package com.webmethods.backend.insights;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.stereotype.Component;

@Component
public class InsightStore {

  private final CopyOnWriteArrayList<Insight> insights = new CopyOnWriteArrayList<>();

  public void replaceAll(List<Insight> fresh) {
    insights.clear();
    if (fresh != null) {
      insights.addAll(fresh);
    }
  }

  public List<Insight> getAll() {
    return insights.stream().sorted(Comparator.comparingInt(i -> severityRank(i.getSeverity()))).toList();
  }

  public List<Insight> getFiltered(Insight.Severity severity, Insight.InsightType type) {
    return insights.stream()
        .filter(i -> severity == null || i.getSeverity() == severity)
        .filter(i -> type == null || i.getType() == type)
        .sorted(Comparator.comparingInt(i -> severityRank(i.getSeverity())))
        .toList();
  }

  public long countBySeverity(Insight.Severity severity) {
    return insights.stream().filter(i -> i.getSeverity() == severity).count();
  }

  private static int severityRank(Insight.Severity severity) {
    if (severity == null) {
      return Integer.MAX_VALUE;
    }
    return switch (severity) {
      case CRITICAL -> 0;
      case HIGH -> 1;
      case MEDIUM -> 2;
      case LOW -> 3;
      case INFO -> 4;
    };
  }
}

