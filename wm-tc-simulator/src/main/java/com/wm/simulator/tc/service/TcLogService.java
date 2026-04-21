package com.wm.simulator.tc.service;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
@Service
public class TcLogService {
    @Value("${wm.simulator.tc.log-path}")
    private String logPath;
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String[] NODES = {"node-1", "node-2", "node-3"};

    public void writeLog(String key, String node, String correlationId,
                         boolean hit, double hitRatio) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("timestamp", Instant.now().toString());
        payload.put("level", "INFO");
        payload.put("source", "wm-tc");
        payload.put("host", "wm-tc-simulator");
        payload.put("node_id", "node-1");
        payload.put("operation", "GET");
        payload.put("cache_key", sha256Hex(key));
        payload.put("result", hit ? "HIT" : "MISS");
        payload.put("status", hit ? "HIT" : "MISS");
        payload.put("latency_us", randomInt(50, 10000));
        payload.put("message", "TC cache operation hitRatio=" + hitRatio + " correlation_id=" + correlationId);
        appendJson(payload);
    }

    @Scheduled(fixedDelay = 5000, initialDelay = 9000)
    public void simulateLogTick() {
        double r = Math.random();
        String operation;
        String result;
        String level = "INFO";
        Map<String, Object> payload = new LinkedHashMap<>();
        if (r < 0.65) {
            operation = "GET";
            result = "HIT";
        } else if (r < 0.85) {
            operation = "GET";
            result = "MISS";
        } else if (r < 0.95) {
            operation = "PUT";
            result = "REPLICATED";
            payload.put("replication_peer", NODES[randomInt(1, 2)]);
        } else {
            operation = "EVICT";
            result = "EVICTED";
            level = "WARN";
        }

        payload.put("timestamp", Instant.now().toString());
        payload.put("level", level);
        payload.put("source", "wm-tc");
        payload.put("host", "wm-tc-simulator");
        payload.put("node_id", NODES[randomInt(0, 2)]);
        payload.put("operation", operation);
        payload.put("cache_key", sha256Hex("cache-key-" + randomInt(1, 1_000_000)));
        payload.put("result", result);
        payload.put("status", result);
        payload.put("latency_us", randomInt(50, 10000));
        payload.put("message", "TC operation " + operation + " result " + result);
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
            System.err.println("Erreur serialisation log TC: " + e.getMessage());
        } catch (IOException e) {
            System.err.println("Erreur log TC: " + e.getMessage());
        }
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            return "sha256-unavailable";
        }
    }

    private static int randomInt(int min, int max) {
        return min + (int) (Math.random() * (max - min + 1));
    }
}
