package com.wm.backend.service;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wm.backend.model.LogEvent;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import java.time.Instant;
import java.util.*;
@Service
@Slf4j
public class LogService {
    private final WebClient lokiClient;
    private final Counter logLinesIngested;
    private static final ObjectMapper MAPPER = new ObjectMapper();
    public LogService(@Value("${wm.backend.loki-url}") String lokiUrl, MeterRegistry meterRegistry) {
        this.lokiClient = WebClient.builder().baseUrl(lokiUrl).build();
        this.logLinesIngested =
            meterRegistry.counter("wm_observability_log_lines_ingested_total");
    }
    public void process(LogEvent event) {
        logLinesIngested.increment();
        log.debug("Log recu: [{}] {} - {}", event.getSource(), event.getLevel(), event.getMessage());
        LabelSet labels = extractLabels(event);
        Map<String,Object> payload = Map.of(
            "streams", List.of(Map.of(
                "stream", Map.of(
                    "app",    "wm-observability",
                    "source", labels.source(),
                    "level",  labels.level(),
                    "host", labels.host(),
                    "status", labels.status()
                ),
                "values", List.of(List.of(
                    String.valueOf(Instant.now().toEpochMilli()*1_000_000L),
                    event.getMessage()!=null ? event.getMessage() : ""
                ))
            ))
        );
        lokiClient.post().uri("/loki/api/v1/push").bodyValue(payload).retrieve()
            .bodyToMono(String.class)
            .doOnError(e -> log.warn("Loki non disponible: {}", e.getMessage()))
            .subscribe();
    }

    private LabelSet extractLabels(LogEvent event) {
        String source = event.getSource() != null ? event.getSource() : "UNKNOWN";
        String level = event.getLevel() != null ? event.getLevel() : "INFO";
        String host = "unknown";
        String status = "UNKNOWN";
        String message = event.getMessage() != null ? event.getMessage().trim() : "";
        if (message.startsWith("{") && message.endsWith("}")) {
            try {
                JsonNode node = MAPPER.readTree(message);
                String src = node.path("source").asText("");
                if (!src.isBlank()) {
                    source = normalizeSource(src);
                } else {
                    source = normalizeSource(source);
                }
                level = node.path("level").asText(level).toUpperCase(Locale.ROOT);
                host = node.path("host").asText(host);
                if (node.hasNonNull("status")) {
                    status = node.path("status").asText(status);
                } else if (node.hasNonNull("result")) {
                    status = node.path("result").asText(status);
                } else if ("DEAD_LETTER".equalsIgnoreCase(node.path("operation").asText(""))) {
                    status = "DEAD_LETTER";
                }
            } catch (Exception e) {
                source = normalizeSource(source);
            }
        } else {
            source = normalizeSource(source);
        }
        return new LabelSet(source, level.toUpperCase(Locale.ROOT), host, status.toUpperCase(Locale.ROOT));
    }

    private static String normalizeSource(String source) {
        String s = source == null ? "" : source.toLowerCase(Locale.ROOT);
        if (s.contains("wm-is") || "is".equals(s)) return "IS";
        if (s.contains("wm-um") || "um".equals(s)) return "UM";
        if (s.contains("wm-tc") || "tc".equals(s)) return "TC";
        return source == null || source.isBlank() ? "UNKNOWN" : source.toUpperCase(Locale.ROOT);
    }

    private record LabelSet(String source, String level, String host, String status) {}
}
