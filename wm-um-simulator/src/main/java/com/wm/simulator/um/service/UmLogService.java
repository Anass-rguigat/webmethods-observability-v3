package com.wm.simulator.um.service;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import java.io.IOException;
import java.nio.file.*;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
@Service
public class UmLogService {
    @Value("${wm.simulator.um.log-path}")
    private String logPath;
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String[] CHANNELS = {"orders.in", "notif.out", "audit.log"};

    public void writeLog(String op, String queue, String caller,
                         String correlationId, long sizeBytes, long messagesPending) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("timestamp", Instant.now().toString());
        payload.put("level", "INFO");
        payload.put("source", "wm-um");
        payload.put("host", "wm-um-simulator");
        payload.put("channel_name", queue == null ? "orders.in" : queue.toLowerCase().replace('_', '.'));
        payload.put("subscriber_id", "sub-001");
        payload.put("operation", "produce".equalsIgnoreCase(op) ? "PRODUCE" : "CONSUME");
        payload.put("msg_size_bytes", Math.max(100, sizeBytes));
        payload.put("delivery_attempt", 1);
        payload.put("ttl_remaining_ms", Math.max(100, 30000 - messagesPending));
        payload.put("status", "SUCCESS");
        payload.put("correlation_id", correlationId);
        payload.put("message", "UM operation " + op + " by " + caller);
        appendJson(payload);
    }

    @Scheduled(fixedDelay = 5000, initialDelay = 10000)
    public void simulateLogTick() {
        double r = Math.random();
        String level = "INFO";
        String operation;
        String status;
        Map<String, Object> payload = new LinkedHashMap<>();
        if (r < 0.80) {
            operation = Math.random() < 0.5 ? "PRODUCE" : "CONSUME";
            status = "SUCCESS";
        } else if (r < 0.90) {
            operation = "RECONNECT";
            status = "WARN";
            level = "WARN";
        } else if (r < 0.95) {
            operation = "DEAD_LETTER";
            status = "DEAD_LETTER";
            level = "ERROR";
            payload.put("dead_letter_reason", "MAX_RETRIES");
        } else {
            operation = "DEAD_LETTER";
            status = "TTL_EXPIRED";
            level = "WARN";
            payload.put("dead_letter_reason", "TTL_EXPIRED");
        }

        payload.put("timestamp", Instant.now().toString());
        payload.put("level", level);
        payload.put("source", "wm-um");
        payload.put("host", "wm-um-simulator");
        payload.put("channel_name", CHANNELS[randomInt(0, CHANNELS.length - 1)]);
        payload.put("subscriber_id", String.format("sub-%03d", randomInt(1, 10)));
        payload.put("operation", operation);
        payload.put("msg_size_bytes", randomInt(100, 50000));
        payload.put("delivery_attempt", randomInt(1, 3));
        payload.put("ttl_remaining_ms", randomInt(0, 60000));
        payload.put("status", status);
        payload.put("correlation_id", UUID.randomUUID().toString());
        payload.put("message", "UM event " + operation + " with status " + status);
        appendJson(payload);
    }

    private void appendJson(Map<String, Object> payload) {
        try {
            String line = MAPPER.writeValueAsString(payload) + System.lineSeparator();
            Path dir = Paths.get(logPath);
            Files.createDirectories(dir);
            Files.writeString(dir.resolve("simulator.log"), line,
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (JsonProcessingException e) {
            System.err.println("Erreur serialisation log UM: " + e.getMessage());
        } catch (IOException e) {
            System.err.println("Erreur log UM: " + e.getMessage());
        }
    }

    private static int randomInt(int min, int max) {
        return min + (int) (Math.random() * (max - min + 1));
    }
}
