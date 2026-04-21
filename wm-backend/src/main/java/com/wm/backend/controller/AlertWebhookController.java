package com.wm.backend.controller;

import com.wm.backend.model.AlertEvent;
import com.wm.backend.repository.AlertHistoryRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class AlertWebhookController {

  private static final int MAX_HISTORY = 1000;

  private final AlertHistoryRepository alertHistoryRepository;
  private final SimpMessagingTemplate messagingTemplate;

  @PostMapping("/api/alerts/webhook")
  @Transactional
  public Map<String, Object> ingestWebhook(@RequestBody AlertmanagerWebhookPayload payload) {
    List<AlertmanagerWebhookPayload.AlertItem> alerts =
        payload != null && payload.alerts() != null ? payload.alerts() : List.of();
    int processed = 0;
    for (AlertmanagerWebhookPayload.AlertItem item : alerts) {
      AlertEvent event = toAlertEvent(item);
      AlertEvent saved = alertHistoryRepository.save(event);
      messagingTemplate.convertAndSend("/topic/alerts", saved);
      processed++;
    }
    trimHistory();
    return Map.of("status", "ACCEPTED", "processed", processed);
  }

  private void trimHistory() {
    while (alertHistoryRepository.count() > MAX_HISTORY) {
      alertHistoryRepository
          .findFirstByOrderByReceivedAtAsc()
          .ifPresent(alertHistoryRepository::delete);
    }
  }

  private AlertEvent toAlertEvent(AlertmanagerWebhookPayload.AlertItem item) {
    Map<String, String> labels = item.labels() != null ? item.labels() : Map.of();
    Map<String, String> annotations = item.annotations() != null ? item.annotations() : Map.of();
    AlertEvent event = new AlertEvent();
    event.setAlertname(labels.getOrDefault("alertname", "unknown-" + UUID.randomUUID()));
    event.setSeverity(labels.getOrDefault("severity", "info"));
    event.setStatus(item.status() != null ? item.status().toUpperCase() : "UNKNOWN");
    event.setSummary(annotations.getOrDefault("summary", "No summary"));
    event.setDescription(annotations.getOrDefault("description", ""));
    event.setRunbook(annotations.getOrDefault("runbook", ""));
    event.setStartsAt(parseInstant(item.startsAt()));
    event.setEndsAt(parseInstantNullable(item.endsAt()));
    event.setReceivedAt(Instant.now());
    return event;
  }

  private Instant parseInstant(String value) {
    try {
      return value != null ? Instant.parse(value) : Instant.now();
    } catch (Exception ignored) {
      return Instant.now();
    }
  }

  private Instant parseInstantNullable(String value) {
    try {
      return value != null ? Instant.parse(value) : null;
    } catch (Exception ignored) {
      return null;
    }
  }

  public record AlertmanagerWebhookPayload(List<AlertItem> alerts) {
    public record AlertItem(
        Map<String, String> labels,
        Map<String, String> annotations,
        String status,
        String startsAt,
        String endsAt) {}
  }
}
