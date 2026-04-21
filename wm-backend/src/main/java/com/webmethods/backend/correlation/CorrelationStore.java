package com.webmethods.backend.correlation;

import com.wm.backend.model.LogEvent;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class CorrelationStore {

  private final Map<String, CorrelationFlow> store = new ConcurrentHashMap<>();
  private final RootCauseAnalyzer rootCauseAnalyzer;

  public CorrelationStore(RootCauseAnalyzer rootCauseAnalyzer) {
    this.rootCauseAnalyzer = rootCauseAnalyzer;
  }

  public void addEntry(LogEvent entry) {
    if (entry == null || entry.getCorrelationId() == null || entry.getCorrelationId().isBlank()) {
      return;
    }
    String correlationId = entry.getCorrelationId();
    CorrelationFlow flow = store.computeIfAbsent(correlationId, this::newFlow);
    synchronized (flow) {
      flow.getHops().add(toHop(entry));
      flow.getHops().sort(Comparator.comparing(CorrelationHop::getTimestamp, Comparator.nullsLast(Comparator.naturalOrder())));
      flow.recomputeSummary();
      flow.setRootCause(rootCauseAnalyzer.analyzeRootCause(flow));
    }
  }

  public CorrelationFlow getById(String correlationId) {
    return store.get(correlationId);
  }

  public List<CorrelationFlow> search(
      Instant from, Instant to, String status, String service, Boolean hasErrors, int limit) {
    List<CorrelationFlow> results =
        store.values().stream()
            .filter(f -> from == null || (f.getStartTime() != null && !f.getStartTime().isBefore(from)))
            .filter(f -> to == null || (f.getStartTime() != null && !f.getStartTime().isAfter(to)))
            .filter(f -> status == null || status.isBlank() || status.equalsIgnoreCase(f.getOverallStatus()))
            .filter(
                f ->
                    service == null
                        || service.isBlank()
                        || f.getServiceChain().stream().anyMatch(s -> s.toLowerCase().contains(service.toLowerCase())))
            .filter(f -> hasErrors == null || f.isHasErrors() == hasErrors)
            .sorted(Comparator.comparing(CorrelationFlow::getStartTime, Comparator.nullsLast(Comparator.reverseOrder())))
            .limit(Math.max(1, limit))
            .toList();
    return new ArrayList<>(results);
  }

  public List<CorrelationFlow> failedFlows(int limit) {
    return store.values().stream()
        .filter(f -> "FAILED".equalsIgnoreCase(f.getOverallStatus()))
        .sorted(Comparator.comparing(CorrelationFlow::getStartTime, Comparator.nullsLast(Comparator.reverseOrder())))
        .limit(Math.max(1, limit))
        .toList();
  }

  public List<CorrelationFlow> allFlows() {
    return new ArrayList<>(store.values());
  }

  @Scheduled(fixedDelay = 600_000)
  public void evictOldFlows() {
    Instant threshold = Instant.now().minus(2, ChronoUnit.HOURS);
    store.entrySet().removeIf(e -> e.getValue().getEndTime() != null && e.getValue().getEndTime().isBefore(threshold));
  }

  private CorrelationFlow newFlow(String correlationId) {
    CorrelationFlow flow = new CorrelationFlow();
    flow.setCorrelationId(correlationId);
    flow.setOverallStatus("SUCCESS");
    return flow;
  }

  private static CorrelationHop toHop(LogEvent entry) {
    CorrelationHop hop = new CorrelationHop();
    String serviceType = safe(entry.getServiceType() != null ? entry.getServiceType() : entry.getLogType(), "UNKNOWN");
    String serviceName = safe(entry.getServiceName(), "unknown-service");
    hop.setService(serviceType + ":" + serviceName);
    hop.setServiceType(serviceType);
    hop.setTimestamp(entry.getTimestamp() == null ? Instant.now() : entry.getTimestamp());
    hop.setDurationMs(entry.getDurationMs() == null ? 0L : entry.getDurationMs());
    hop.setLevel(safe(entry.getLevel(), "INFO"));
    hop.setStatus(deriveStatus(entry));
    hop.setErrorMessage(entry.getErrorMessage());
    hop.setUsername(null);
    hop.setRawMessage(entry.getMessage());
    return hop;
  }

  private static String deriveStatus(LogEvent entry) {
    if ("ERROR".equalsIgnoreCase(entry.getLevel())) {
      return "FAILED";
    }
    String msg = safe(entry.getMessage(), "").toUpperCase();
    if (msg.contains("MISS")) {
      return "MISS";
    }
    if (msg.contains("HIT")) {
      return "HIT";
    }
    return "SUCCESS";
  }

  private static String safe(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }
}

