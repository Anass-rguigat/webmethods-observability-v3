package com.webmethods.backend.correlation;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import lombok.Data;

@Data
public class CorrelationFlow {
  private String correlationId;
  private List<CorrelationHop> hops = new ArrayList<>();
  private Instant startTime;
  private Instant endTime;
  private long totalDurationMs;
  private boolean hasErrors;
  private String failurePoint;
  private String failureReason;
  private String overallStatus;
  private List<String> serviceChain = new ArrayList<>();
  private String rootCause;
  private int hopCount;
  private long slowestHopMs;
  private String slowestHopService;

  public void recomputeSummary() {
    if (hops.isEmpty()) {
      return;
    }

    startTime = hops.get(0).getTimestamp();
    endTime = hops.get(hops.size() - 1).getTimestamp();
    if (startTime != null && endTime != null) {
      totalDurationMs = Math.max(0L, endTime.toEpochMilli() - startTime.toEpochMilli());
    }
    hopCount = hops.size();

    hasErrors = false;
    failurePoint = null;
    failureReason = null;
    slowestHopMs = 0L;
    slowestHopService = null;
    boolean hasWarn = false;
    LinkedHashSet<String> chain = new LinkedHashSet<>();

    for (CorrelationHop hop : hops) {
      String service = safe(hop.getService(), "UNKNOWN");
      chain.add(service);

      if (hop.getDurationMs() > slowestHopMs) {
        slowestHopMs = hop.getDurationMs();
        slowestHopService = service;
      }

      if ("WARN".equalsIgnoreCase(hop.getLevel())) {
        hasWarn = true;
      }

      if (!hasErrors && "ERROR".equalsIgnoreCase(hop.getLevel())) {
        hasErrors = true;
        failurePoint = service;
        failureReason = hop.getErrorMessage();
      }
    }

    serviceChain = new ArrayList<>(chain);
    if (hasErrors) {
      overallStatus = "FAILED";
    } else if (hasWarn || totalDurationMs > 3000L) {
      overallStatus = "DEGRADED";
    } else {
      overallStatus = "SUCCESS";
    }
  }

  private static String safe(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }
}

