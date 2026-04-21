package com.wm.simulator.is.controller;
import com.wm.simulator.is.mbean.FlowServiceMBeanImpl;
import com.wm.simulator.is.mbean.IntegrationServerMBeanImpl;
import com.wm.simulator.is.mbean.RestServiceMBeanImpl;
import com.wm.simulator.is.mbean.WebServerMBeanImpl;
import com.wm.simulator.is.service.IsLogService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;
import java.util.Map;
import java.util.UUID;
@RestController
@RequiredArgsConstructor
@Slf4j
public class IsController {
    private final IntegrationServerMBeanImpl mbean;
    private final WebServerMBeanImpl webServerMBean;
    private final FlowServiceMBeanImpl flowServiceMBean;
    private final RestServiceMBeanImpl restServiceMBean;
    private final IsLogService logService;
    private final WebClient.Builder webClientBuilder;
    @PostMapping("/is/invoke")
    public ResponseEntity<Map<String,Object>> invoke(
            @RequestBody Map<String,Object> body,
            @RequestHeader(value="X-WM-Correlation-Id",defaultValue="") String incoming) {
        String correlationId = incoming.isEmpty() ? "WM-"+UUID.randomUUID() : incoming;
        long start = System.currentTimeMillis();
        mbean.setActiveSessions(mbean.getActiveSessions() + 1);
        mbean.setQueueDepth(mbean.getQueueDepth() + 1);
        boolean error = Math.random() < 0.05;
        String service = (String) body.getOrDefault("service","pub.demo:process");
        String caller  = (String) body.getOrDefault("caller","traffic-generator");
        try { Thread.sleep((long)(Math.random()*200+50)); }
        catch (InterruptedException ignored) {}
        long duration = System.currentTimeMillis() - start;
        mbean.recordInvocation(duration, error);
        webServerMBean.recordHttpRequest(duration);
        flowServiceMBean.recordInvocation(duration, error);
        restServiceMBean.recordHttp(error ? 500 : 200);
        mbean.setActiveSessions(Math.max(0, mbean.getActiveSessions()-1));
        mbean.setQueueDepth(Math.max(0, mbean.getQueueDepth()-1));
        logService.writeLog(service, caller, correlationId, duration, error);
        final String cid = correlationId;
        webClientBuilder.build().post()
            .uri("http://wm-um-simulator:8082/um/produce")
            .header("X-WM-Correlation-Id", cid)
            .bodyValue(Map.of("queue","ORDERS_QUEUE","correlationId",cid))
            .retrieve().bodyToMono(String.class)
            .onErrorResume(e -> { log.warn("UM non dispo: {}",e.getMessage()); return Mono.empty(); })
            .subscribe();
        if (error) return ResponseEntity.status(500)
            .body(Map.of("correlationId",correlationId,"error","Service invocation failed"));
        return ResponseEntity.ok(Map.of(
            "correlationId", correlationId,
            "duration", duration,
            "service", service,
            "status", "SUCCESS"
        ));
    }
    @GetMapping("/is/health")
    public ResponseEntity<Map<String,Object>> health() {
        return ResponseEntity.ok(Map.of(
            "status","UP",
            "activeSessions", mbean.getActiveSessions(),
            "totalInvocations", mbean.getTotalInvocations()
        ));
    }
    @GetMapping("/is/metrics")
    public ResponseEntity<Map<String,Object>> metrics() {
        return ResponseEntity.ok(Map.of(
            "activeSessions",  mbean.getActiveSessions(),
            "threadPoolSize",  mbean.getThreadPoolSize(),
            "queueDepth",      mbean.getQueueDepth(),
            "totalInvocations",mbean.getTotalInvocations(),
            "totalErrors",     mbean.getTotalErrors(),
            "averageLatency",  mbean.getAverageLatency()
        ));
    }
}
