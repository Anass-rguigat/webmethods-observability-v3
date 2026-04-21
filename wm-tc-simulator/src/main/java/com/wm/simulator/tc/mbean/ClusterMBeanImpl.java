package com.wm.simulator.tc.mbean;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
@Component
@ManagedResource(objectName = "com.wm:type=TerracottaCluster")
public class ClusterMBeanImpl implements ClusterMBean {
    private volatile double cacheHitRatio    = 0.85;
    private final AtomicLong memoryUsage     = new AtomicLong(512*1024*1024L);
    private volatile String clusterNodeStatus = "ACTIVE:3/3";
    private volatile double replicationLatency = 5.0;
    private volatile double nodeCount = 3.0;
    private volatile double clusterHealthPercent = 100.0;
    private final AtomicLong evictionCount = new AtomicLong(0);
    private final AtomicLong offheapUsedBytes = new AtomicLong(700L * 1024 * 1024);
    private final AtomicLong diskUsedBytes = new AtomicLong(2L * 1024 * 1024 * 1024);
    private final AtomicInteger clientConnectionCount = new AtomicInteger(3);
    private volatile double gcPauseMs = 20.0;
    private final AtomicLong nodeFailoverCount = new AtomicLong(0);
    private volatile double writeLatencyMs = 5.0;
    private long hits = 0, misses = 0;

    public ClusterMBeanImpl(MeterRegistry meterRegistry) {
        var tags = io.micrometer.core.instrument.Tags.of("source", "wm-tc", "host", "wm-tc-simulator");
        meterRegistry.gauge("wm_tc_eviction_count", tags, evictionCount);
        meterRegistry.gauge("wm_tc_offheap_used_bytes", tags, offheapUsedBytes);
        meterRegistry.gauge("wm_tc_disk_used_bytes", tags, diskUsedBytes);
        meterRegistry.gauge("wm_tc_client_connection_count", tags, clientConnectionCount);
        meterRegistry.gauge("wm_tc_gc_pause_ms", tags, this, m -> m.gcPauseMs);
        meterRegistry.gauge("wm_tc_node_failover_count", tags, nodeFailoverCount);
        meterRegistry.gauge("wm_tc_write_latency_ms", tags, this, m -> m.writeLatencyMs);
        meterRegistry.gauge("wm_tc_cache_hit_ratio", tags, this, m -> m.cacheHitRatio);
    }

    @ManagedAttribute public double getCacheHitRatio()      { return cacheHitRatio; }
    @ManagedAttribute public long   getMemoryUsage()        { return memoryUsage.get(); }
    @ManagedAttribute public String getClusterNodeStatus()  { return clusterNodeStatus; }
    @ManagedAttribute public double getReplicationLatency() { return replicationLatency; }
    @ManagedAttribute public double getNodeCount()           { return nodeCount; }
    @ManagedAttribute public double getClusterHealthPercent() { return clusterHealthPercent; }
    @ManagedAttribute public long getEvictionCount() { return evictionCount.get(); }
    @ManagedAttribute public long getOffheapUsedBytes() { return offheapUsedBytes.get(); }
    @ManagedAttribute public long getDiskUsedBytes() { return diskUsedBytes.get(); }
    @ManagedAttribute public int getClientConnectionCount() { return clientConnectionCount.get(); }
    @ManagedAttribute public double getGcPauseMs() { return gcPauseMs; }
    @ManagedAttribute public long getNodeFailoverCount() { return nodeFailoverCount.get(); }
    @ManagedAttribute public double getWriteLatencyMs() { return writeLatencyMs; }

    public boolean get(String key) {
        boolean hit = Math.random() < cacheHitRatio;
        if (hit) hits++; else misses++;
        cacheHitRatio = (hits+misses)>0 ? (double)hits/(hits+misses) : 0.85;
        memoryUsage.addAndGet(hit ? 0 : 4096);
        replicationLatency = 2.0 + Math.random()*20.0;
        clusterHealthPercent =
            replicationLatency < 25.0 && cacheHitRatio > 0.5 ? 100.0 : 70.0 + Math.random() * 25.0;
        clusterNodeStatus = "ACTIVE:" + (int) nodeCount + "/" + (int) nodeCount;
        return hit;
    }

    @Scheduled(fixedDelay = 10000, initialDelay = 7000)
    public void simulateAdvancedMetrics() {
        offheapUsedBytes.set(randomLong(500L * 1024 * 1024, 2L * 1024 * 1024 * 1024));
        diskUsedBytes.set(randomLong(1L * 1024 * 1024 * 1024, 10L * 1024 * 1024 * 1024));
        clientConnectionCount.set(randomInt(2, 20));
        writeLatencyMs = randomInt(1, 80);
        if (cacheHitRatio < 0.8) {
            evictionCount.addAndGet(randomInt(1, 4));
        }
        if (randomInt(1, 100) == 1) {
            nodeFailoverCount.incrementAndGet();
        }
    }

    @Scheduled(fixedDelay = 60000, initialDelay = 15000)
    public void simulateGcPause() {
        gcPauseMs = randomInt(10, 500);
    }

    private int randomInt(int min, int max) {
        return min + (int) (Math.random() * (max - min + 1));
    }

    private long randomLong(long min, long max) {
        return min + (long) (Math.random() * (max - min + 1));
    }
}
