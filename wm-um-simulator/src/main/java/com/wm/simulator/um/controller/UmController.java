package com.wm.simulator.um.controller;
import com.wm.simulator.um.mbean.BrokerMBeanImpl;
import com.wm.simulator.um.mbean.WebServerMBeanImpl;
import com.wm.simulator.um.service.UmLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import java.util.Map;
import java.util.UUID;
@RestController
@RequiredArgsConstructor
public class UmController {
    private final BrokerMBeanImpl mbean;
    private final WebServerMBeanImpl webServerMBean;
    private final UmLogService logService;
    private final WebClient.Builder webClientBuilder;
    @PostMapping("/um/produce")
    public ResponseEntity<Map<String,Object>> produce(
            @RequestBody Map<String,Object> body,
            @RequestHeader(value="X-WM-Correlation-Id",defaultValue="") String corrId) {
        String correlationId = corrId.isEmpty() ? "WM-"+UUID.randomUUID() : corrId;
        long t0 = System.currentTimeMillis();
        String queue = (String) body.getOrDefault("queue","DEFAULT_QUEUE");
        mbean.produce();
        webServerMBean.recordHttpRequest(System.currentTimeMillis() - t0);
        logService.writeLog("produce", queue, "IS-generator", correlationId, 1024, mbean.getMessagesPending());
        final String cid = correlationId;
        webClientBuilder.build().post()
            .uri("http://wm-tc-simulator:8083/tc/get")
            .header("X-WM-Correlation-Id", cid)
            .bodyValue(Map.of("key","customer:12345","correlationId",cid))
            .retrieve().bodyToMono(String.class)
            .onErrorResume(e -> reactor.core.publisher.Mono.empty())
            .subscribe();
        return ResponseEntity.ok(Map.of(
            "correlationId", correlationId,
            "queue", queue,
            "queueDepth", mbean.getQueueDepth(),
            "status", "PRODUCED"
        ));
    }
    @PostMapping("/um/consume")
    public ResponseEntity<Map<String,Object>> consume(
            @RequestBody Map<String,Object> body,
            @RequestHeader(value="X-WM-Correlation-Id",defaultValue="") String corrId) {
        long t0 = System.currentTimeMillis();
        String correlationId = corrId.isEmpty() ? "WM-"+UUID.randomUUID() : corrId;
        mbean.consume();
        webServerMBean.recordHttpRequest(System.currentTimeMillis() - t0);
        logService.writeLog("consume",(String)body.getOrDefault("queue","DEFAULT_QUEUE"),
            "consumer", correlationId, 512, mbean.getMessagesPending());
        return ResponseEntity.ok(Map.of(
            "correlationId", correlationId,
            "consumerLag", mbean.getConsumerLag(),
            "status", "CONSUMED"
        ));
    }
    @GetMapping("/um/metrics")
    public ResponseEntity<Map<String,Object>> metrics() {
        return ResponseEntity.ok(Map.of(
            "queueDepth",       mbean.getQueueDepth(),
            "messagesProduced", mbean.getMessagesProduced(),
            "messagesConsumed", mbean.getMessagesConsumed(),
            "consumerLag",      mbean.getConsumerLag()
        ));
    }
}
