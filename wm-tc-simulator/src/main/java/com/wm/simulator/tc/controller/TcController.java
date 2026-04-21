package com.wm.simulator.tc.controller;
import com.wm.simulator.tc.mbean.ClusterMBeanImpl;
import com.wm.simulator.tc.mbean.WebServerMBeanImpl;
import com.wm.simulator.tc.service.TcLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;
@RestController
@RequiredArgsConstructor
public class TcController {
    private final ClusterMBeanImpl mbean;
    private final WebServerMBeanImpl webServerMBean;
    private final TcLogService logService;
    @PostMapping("/tc/get")
    public ResponseEntity<Map<String,Object>> get(
            @RequestBody Map<String,Object> body,
            @RequestHeader(value="X-WM-Correlation-Id",defaultValue="") String corrId) {
        String correlationId = corrId.isEmpty() ? "WM-"+UUID.randomUUID() : corrId;
        long t0 = System.currentTimeMillis();
        String key  = (String) body.getOrDefault("key","default:key");
        boolean hit = mbean.get(key);
        webServerMBean.recordHttpRequest(System.currentTimeMillis() - t0);
        logService.writeLog(key, "TC-NODE-1", correlationId, hit, mbean.getCacheHitRatio());
        return ResponseEntity.ok(Map.of(
            "correlationId",     correlationId,
            "key",               key,
            "hit",               hit,
            "cacheHitRatio",     mbean.getCacheHitRatio(),
            "replicationLatency",mbean.getReplicationLatency()
        ));
    }
    @GetMapping("/tc/metrics")
    public ResponseEntity<Map<String,Object>> metrics() {
        return ResponseEntity.ok(Map.of(
            "cacheHitRatio",      mbean.getCacheHitRatio(),
            "memoryUsage",        mbean.getMemoryUsage(),
            "clusterNodeStatus",  mbean.getClusterNodeStatus(),
            "replicationLatency", mbean.getReplicationLatency()
        ));
    }
}
