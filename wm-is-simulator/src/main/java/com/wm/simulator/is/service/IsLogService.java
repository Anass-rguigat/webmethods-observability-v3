package com.wm.simulator.is.service;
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
public class IsLogService {
    @Value("${wm.simulator.is.log-path}")
    private String logPath;
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String[] SERVICES = {
        "pub.string:concat", "pub.flow:invoke", "pub.math:add", "pub.client:http"
    };

    public void writeLogTick() {
        double r = Math.random();
        String status;
        String level;
        long executionTimeMs;
        Map<String, Object> extra = new LinkedHashMap<>();
        if (r < 0.70) {
            status = "SUCCESS";
            level = "INFO";
            executionTimeMs = randomLong(10, 200);
        } else if (r < 0.90) {
            status = "FAIL";
            level = "WARN";
            executionTimeMs = randomLong(200, 800);
        } else if (r < 0.97) {
            status = "ERROR";
            level = "ERROR";
            executionTimeMs = randomLong(100, 1500);
            extra.put("error_code", "ISS.001.9002E");
        } else {
            status = "TIMEOUT";
            level = "ERROR";
            executionTimeMs = randomLong(500, 2000);
            extra.put("timeout_ms", executionTimeMs);
        }

        String service = SERVICES[randomInt(0, SERVICES.length - 1)];
        String pkg = service.contains(":") ? service.substring(0, service.indexOf(':')) : "pub.unknown";
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("timestamp", Instant.now().toString());
        payload.put("level", level);
        payload.put("source", "wm-is");
        payload.put("host", "wm-is-simulator");
        payload.put("service_name", service);
        payload.put("package", pkg);
        payload.put("execution_time_ms", executionTimeMs);
        payload.put("status", status);
        payload.put("correlation_id", UUID.randomUUID().toString());
        payload.put("thread_id", Thread.currentThread().getName());
        payload.put("caller_ip", randomCallerIp());
        payload.put("message", "IS service invocation " + status);
        payload.putAll(extra);
        appendJson(payload);
    }

    public void writeLog(String service, String caller, String correlationId,
                         long duration, boolean error) {
        Map<String, Object> payload = new LinkedHashMap<>();
        String status = error ? "ERROR" : "SUCCESS";
        payload.put("timestamp", Instant.now().toString());
        payload.put("level", error ? "ERROR" : "INFO");
        payload.put("source", "wm-is");
        payload.put("host", "wm-is-simulator");
        payload.put("service_name", service);
        payload.put("package", service != null && service.contains(":") ? service.substring(0, service.indexOf(':')) : "pub.unknown");
        payload.put("execution_time_ms", Math.max(1, duration));
        payload.put("status", status);
        payload.put("correlation_id", correlationId);
        payload.put("thread_id", Thread.currentThread().getName());
        payload.put("caller_ip", caller == null ? randomCallerIp() : caller);
        payload.put("message", error ? "Service failed" : "Service invoked");
        if (error) {
            payload.put("error_code", "ISS.001.9002E");
        }
        appendJson(payload);
    }

    @Scheduled(fixedDelay = 5000, initialDelay = 12000)
    public void simulateLogTick() {
        writeLogTick();
    }

    private void appendJson(Map<String, Object> payload) {
        try {
            String line = MAPPER.writeValueAsString(payload) + System.lineSeparator();
            System.out.print(line);
            Path dir = Paths.get(logPath);
            Files.createDirectories(dir);
            Files.writeString(dir.resolve("simulator.log"), line,
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (JsonProcessingException e) {
            System.err.println("Erreur serialisation log IS: " + e.getMessage());
        } catch (IOException e) {
            System.err.println("Erreur ecriture log IS: " + e.getMessage());
        }
    }

    private static int randomInt(int min, int max) {
        return min + (int) (Math.random() * (max - min + 1));
    }

    private static long randomLong(long min, long max) {
        return min + (long) (Math.random() * (max - min + 1));
    }

    private static String randomCallerIp() {
        return "192.168." + randomInt(0, 255) + "." + randomInt(1, 254);
    }
}
