package com.wm.backend.controller;
import com.wm.backend.model.*;
import com.wm.backend.service.*;
import com.wm.backend.enrichment.BackendEnrichmentService;
import com.webmethods.backend.analytics.AnalyticsEngine;
import com.webmethods.backend.correlation.CorrelationEngine;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
@RestController
@RequiredArgsConstructor
@Slf4j
public class IngestionController {
    private final MetricService metricService;
    private final LogService    logService;
    private final TraceService  traceService;
    private final BackendEnrichmentService backendEnrichmentService;
    private final AnalyticsEngine analyticsEngine;
    private final CorrelationEngine correlationEngine;
    @PostMapping("/api/metrics")
    public ResponseEntity<Map<String,String>> ingestMetric(@RequestBody MetricEvent e) {
        metricService.process(e);
        return ResponseEntity.ok(Map.of("status","ACCEPTED"));
    }
    @PostMapping("/api/logs")
    public ResponseEntity<Map<String,String>> ingestLog(@RequestBody LogEvent e) {
        backendEnrichmentService.enrich(e);
        correlationEngine.process(e);
        logService.process(e);
        analyticsEngine.process(e);
        return ResponseEntity.ok(Map.of("status","ACCEPTED"));
    }
    @PostMapping("/api/logs/batch")
    public ResponseEntity<Map<String,Object>> ingestLogBatch(@RequestBody LogBatchRequest request) {
        if (request.getEntries() != null) {
            for (LogEvent e : request.getEntries()) {
                backendEnrichmentService.enrich(e);
                correlationEngine.process(e);
                logService.process(e);
                analyticsEngine.process(e);
            }
        }
        return ResponseEntity.ok(
            Map.of(
                "status", "ACCEPTED",
                "agentId", request.getAgentId() == null ? "unknown" : request.getAgentId(),
                "entries", request.getEntries() == null ? java.util.List.of() : request.getEntries()
            )
        );
    }
    @PostMapping("/api/traces")
    public ResponseEntity<Map<String,String>> ingestTrace(@RequestBody TraceEvent e) {
        traceService.process(e);
        return ResponseEntity.ok(Map.of("status","ACCEPTED"));
    }
    @GetMapping("/api/health")
    public ResponseEntity<Map<String,String>> health() {
        return ResponseEntity.ok(Map.of("status","UP","service","wm-backend"));
    }
}
