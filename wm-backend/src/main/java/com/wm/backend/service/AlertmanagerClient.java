package com.wm.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

/** Proxies Alertmanager HTTP API for the portal (active alerts). */
@Service
@Slf4j
public class AlertmanagerClient {

  private static final ObjectMapper MAPPER = new ObjectMapper();

  private final WebClient webClient;

  public AlertmanagerClient(@Value("${wm.backend.alertmanager-url}") String baseUrl) {
    String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    this.webClient = WebClient.builder().baseUrl(base).build();
  }

  /** GET /api/v2/alerts — returns JSON array (empty on failure). */
  public JsonNode fetchActiveAlerts() {
    try {
      String body =
          webClient
              .get()
              .uri("/api/v2/alerts")
              .retrieve()
              .bodyToMono(String.class)
              .block(Duration.ofSeconds(8));
      if (body == null || body.isBlank()) {
        return MAPPER.createArrayNode();
      }
      JsonNode node = MAPPER.readTree(body);
      return node.isArray() ? node : MAPPER.createArrayNode();
    } catch (Exception e) {
      log.warn("Alertmanager /api/v2/alerts unavailable: {}", e.getMessage());
      return MAPPER.createArrayNode();
    }
  }
}
