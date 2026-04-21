package com.wm.backend.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.wm.backend.model.AlertEvent;
import com.wm.backend.repository.AlertHistoryRepository;
import com.wm.backend.service.AlertmanagerClient;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class AlertHistoryController {

  private final AlertHistoryRepository alertHistoryRepository;
  private final AlertmanagerClient alertmanagerClient;

  /** FIRING / PENDING alerts from Alertmanager (JSON array of alert objects). */
  @GetMapping("/api/alerts/active")
  public JsonNode activeFromAlertmanager() {
    return alertmanagerClient.fetchActiveAlerts();
  }

  /**
   * Aggregated stats for the Alert Center. {@code avgResolutionMs} is reserved (0) until
   * end-to-end resolution timestamps are correlated.
   */
  @GetMapping("/api/alerts/stats")
  public Map<String, Object> stats() {
    Instant since24h = Instant.now().minus(24, ChronoUnit.HOURS);
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("total", alertHistoryRepository.countByReceivedAtGreaterThanEqual(since24h));
    out.put(
        "critical",
        alertHistoryRepository.countBySeverityIgnoreCaseAndReceivedAtGreaterThanEqual(
            "critical", since24h));
    out.put(
        "high",
        alertHistoryRepository.countBySeverityIgnoreCaseAndReceivedAtGreaterThanEqual(
            "high", since24h));
    out.put(
        "resolved",
        alertHistoryRepository.countByStatusIgnoreCaseAndReceivedAtGreaterThanEqual(
            "RESOLVED", since24h));
    out.put("avgResolutionMs", 0L);
    return out;
  }

  @GetMapping("/api/alerts/history")
  public List<AlertEvent> history(
      @RequestParam(defaultValue = "100") int limit,
      @RequestParam(defaultValue = "24") int sinceHours) {
    int clamped = Math.max(1, Math.min(1000, limit));
    int hours = Math.min(168, Math.max(1, sinceHours));
    Instant since = Instant.now().minus(hours, ChronoUnit.HOURS);
    return alertHistoryRepository.findRecent(
        since, PageRequest.of(0, clamped, Sort.by(Sort.Direction.DESC, "receivedAt")));
  }

  /** @deprecated Prefer {@link #stats()} — kept for older portal builds. */
  @GetMapping("/api/alerts/history/stats")
  public Map<String, Long> legacyStats() {
    Instant startOfUtcDay =
        LocalDate.now(ZoneOffset.UTC).atStartOfDay().toInstant(ZoneOffset.UTC);
    long resolvedToday =
        alertHistoryRepository.countByStatusIgnoreCaseAndReceivedAtGreaterThanEqual(
            "RESOLVED", startOfUtcDay);
    return Map.of(
        "total", alertHistoryRepository.count(),
        "critical", alertHistoryRepository.countBySeverityIgnoreCase("critical"),
        "warning", alertHistoryRepository.countBySeverityIgnoreCase("warning"),
        "resolved", resolvedToday);
  }
}
