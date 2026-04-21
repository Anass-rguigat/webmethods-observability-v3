package com.webmethods.backend.correlation;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/correlation")
public class CorrelationController {

  private final CorrelationStore correlationStore;

  public CorrelationController(CorrelationStore correlationStore) {
    this.correlationStore = correlationStore;
  }

  @GetMapping("/{correlationId}")
  public ResponseEntity<CorrelationFlow> getFlow(@PathVariable String correlationId) {
    CorrelationFlow flow = correlationStore.getById(correlationId);
    if (flow == null) {
      return ResponseEntity.notFound().build();
    }
    return ResponseEntity.ok(flow);
  }

  @GetMapping("/search")
  public List<CorrelationFlow> search(
      @RequestParam(required = false) String from,
      @RequestParam(required = false) String to,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String service,
      @RequestParam(required = false) Boolean hasErrors,
      @RequestParam(defaultValue = "50") int limit) {
    Instant fromTs = from == null || from.isBlank() ? null : Instant.parse(from);
    Instant toTs = to == null || to.isBlank() ? null : Instant.parse(to);
    return correlationStore.search(fromTs, toTs, status, service, hasErrors, limit);
  }

  @GetMapping("/stats")
  public Map<String, Object> stats(@RequestParam(defaultValue = "60") int minutes) {
    Instant threshold = Instant.now().minus(minutes, ChronoUnit.MINUTES);
    List<CorrelationFlow> flows =
        correlationStore.allFlows().stream()
            .filter(f -> f.getStartTime() != null && !f.getStartTime().isBefore(threshold))
            .toList();

    long total = flows.size();
    long success = flows.stream().filter(f -> "SUCCESS".equalsIgnoreCase(f.getOverallStatus())).count();
    long failed = flows.stream().filter(f -> "FAILED".equalsIgnoreCase(f.getOverallStatus())).count();
    long degraded = flows.stream().filter(f -> "DEGRADED".equalsIgnoreCase(f.getOverallStatus())).count();
    double avgHops = flows.stream().mapToInt(CorrelationFlow::getHopCount).average().orElse(0.0d);
    double avgDuration = flows.stream().mapToLong(CorrelationFlow::getTotalDurationMs).average().orElse(0.0d);
    double failureRate = total == 0 ? 0.0d : ((double) failed * 100.0d / (double) total);

    List<Map<String, Object>> topFailurePoints =
        flows.stream()
            .filter(f -> f.getFailurePoint() != null && !f.getFailurePoint().isBlank())
            .collect(
                java.util.stream.Collectors.groupingBy(
                    CorrelationFlow::getFailurePoint, java.util.stream.Collectors.counting()))
            .entrySet()
            .stream()
            .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
            .limit(10)
            .map(
                e -> {
                  Map<String, Object> row = new HashMap<>();
                  row.put("service", e.getKey());
                  row.put("failureCount", e.getValue());
                  return row;
                })
            .toList();

    return Map.of(
        "totalFlows", total,
        "successFlows", success,
        "failedFlows", failed,
        "degradedFlows", degraded,
        "avgHopsPerFlow", avgHops,
        "avgDurationMs", avgDuration,
        "failureRate", failureRate,
        "topFailurePoints", topFailurePoints);
  }

  @GetMapping("/failures")
  public List<CorrelationFlow> failures(@RequestParam(defaultValue = "20") int limit) {
    return correlationStore.failedFlows(limit);
  }
}

