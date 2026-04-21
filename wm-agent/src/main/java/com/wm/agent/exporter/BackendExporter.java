package com.wm.agent.exporter;
import com.wm.agent.model.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
@Component
@Slf4j
public class BackendExporter {
    private final WebClient webClient;
    private final Queue<Object> buffer = new ConcurrentLinkedQueue<>();
    private static final int MAX_BUFFER = 10000;
    private int failureCount = 0;
    private boolean circuitOpen = false;
    public BackendExporter(@Value("${wm.agent.backend-url}") String backendUrl) {
        this.webClient = WebClient.builder().baseUrl(backendUrl).build();
    }
    public void sendMetric(MetricEvent e) { send("/api/metrics", e); }
    public void sendLog(LogEvent e)       { send("/api/logs",    e); }
    public void sendTrace(TraceEvent e)   { send("/api/traces",  e); }
    private void send(String path, Object payload) {
        if (circuitOpen) {
            if (buffer.size() < MAX_BUFFER) buffer.offer(payload); else buffer.poll();
            return;
        }
        webClient.post().uri(path).bodyValue(payload).retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(r -> { failureCount = 0; circuitOpen = false; })
            .doOnError(e -> {
                failureCount++;
                if (buffer.size() < MAX_BUFFER) buffer.offer(payload); else buffer.poll();
                if (failureCount >= 5) {
                    circuitOpen = true;
                    log.warn("Circuit breaker OPEN — backend indisponible");
                }
            }).subscribe();
    }
    @Scheduled(fixedDelay = 30000)
    public void flushBuffer() {
        if (buffer.isEmpty()) return;
        circuitOpen = false;
        Object item;
        while ((item = buffer.poll()) != null) {
            final Object fi = item;
            final String path = pathFor(fi);
            webClient.post().uri(path).bodyValue(fi).retrieve()
                .bodyToMono(String.class)
                .doOnError(e -> { buffer.offer(fi); circuitOpen = true; })
                .subscribe();
        }
    }

    private static String pathFor(Object payload) {
        if (payload instanceof MetricEvent) return "/api/metrics";
        if (payload instanceof LogEvent) return "/api/logs";
        if (payload instanceof TraceEvent) return "/api/traces";
        return "/api/metrics";
    }
}
