package com.webmethods.backend.correlation;

import java.util.Comparator;
import org.springframework.stereotype.Component;

@Component
public class RootCauseAnalyzer {

  public String analyzeRootCause(CorrelationFlow flow) {
    if (flow == null || flow.getHops() == null || flow.getHops().isEmpty()) {
      return "Insufficient data";
    }

    CorrelationHop firstError =
        flow.getHops().stream()
            .filter(h -> "ERROR".equalsIgnoreCase(h.getLevel()))
            .findFirst()
            .orElse(null);
    if (firstError != null) {
      return safe(firstError.getService(), "UNKNOWN") + ": " + safe(firstError.getErrorMessage(), "Unknown error");
    }

    boolean hasWarnings =
        flow.getHops().stream().anyMatch(h -> "WARN".equalsIgnoreCase(h.getLevel()));
    if (hasWarnings) {
      CorrelationHop maxHop =
          flow.getHops().stream().max(Comparator.comparingLong(CorrelationHop::getDurationMs)).orElse(null);
      if (maxHop != null) {
        return "Performance degradation in " + safe(maxHop.getService(), "UNKNOWN");
      }
    }

    if ("SUCCESS".equals(flow.getOverallStatus()) && flow.getTotalDurationMs() > 5000L) {
      return "High end-to-end latency across " + flow.getHopCount() + " services";
    }

    long tcHops =
        flow.getHops().stream().filter(h -> "TC".equalsIgnoreCase(h.getServiceType())).count();
    long tcMisses =
        flow.getHops().stream()
            .filter(h -> "TC".equalsIgnoreCase(h.getServiceType()))
            .filter(
                h ->
                    "MISS".equalsIgnoreCase(h.getStatus())
                        || safe(h.getRawMessage(), "").toUpperCase().contains("MISS"))
            .count();
    if (tcHops > 0 && ((double) tcMisses / (double) tcHops) > 0.5d) {
      return "Cache miss storm - TC cache performance issue";
    }

    CorrelationHop dlqHop =
        flow.getHops().stream()
            .filter(h -> "UM".equalsIgnoreCase(h.getServiceType()))
            .filter(
                h ->
                    safe(h.getStatus(), "").toUpperCase().contains("DLQ")
                        || safe(h.getRawMessage(), "").toUpperCase().contains("DLQ")
                        || safe(h.getRawMessage(), "").toUpperCase().contains("DEAD_LETTER"))
            .findFirst()
            .orElse(null);
    if (dlqHop != null) {
      return "Message delivery failure - check queue " + safe(dlqHop.getService(), "UNKNOWN_QUEUE");
    }

    return "No obvious root cause detected";
  }

  private static String safe(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }
}

