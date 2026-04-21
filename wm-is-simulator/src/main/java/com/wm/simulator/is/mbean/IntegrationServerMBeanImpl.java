package com.wm.simulator.is.mbean;
import com.sun.management.OperatingSystemMXBean;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.stereotype.Component;
import java.lang.management.ManagementFactory;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
@Component
@ManagedResource(objectName = "com.wm:type=IntegrationServer")
public class IntegrationServerMBeanImpl implements IntegrationServerMBean {
    private final AtomicInteger activeSessions = new AtomicInteger(0);
    private final AtomicInteger threadPoolSize = new AtomicInteger(50);
    private final AtomicInteger threadPoolActive = new AtomicInteger(20);
    private final AtomicInteger threadPoolMax = new AtomicInteger(100);
    private final AtomicInteger threadPoolQueued = new AtomicInteger(3);
    private final AtomicLong queueDepth        = new AtomicLong(0);
    private final AtomicLong totalInvocations  = new AtomicLong(0);
    private final AtomicLong totalErrors       = new AtomicLong(0);
    private final AtomicLong serviceTimeoutCount = new AtomicLong(0);
    private volatile double averageLatency = 0.0;
    private volatile double p95Latency = 0.0;
    private volatile double p99Latency = 0.0;
    private volatile double cpuUsagePercent = 0.0;
    private volatile double memoryUsageMb = 0.0;
    private final AtomicInteger activeServicesCount = new AtomicInteger(12);
    private final AtomicInteger flowServiceCount = new AtomicInteger(8);
    private final AtomicInteger restApiCount = new AtomicInteger(4);
    private final AtomicInteger schedulerJobsActive = new AtomicInteger(1);
    private final AtomicLong jvmHeapUsedBytes = new AtomicLong(0);
    private volatile double jvmGcPauseMs = 10.0;
    private volatile double diskIoBytes = 100_000.0;

    public IntegrationServerMBeanImpl(MeterRegistry meterRegistry) {
        var tags = io.micrometer.core.instrument.Tags.of("source", "wm-is", "host", "wm-is-simulator");
        meterRegistry.gauge("wm_is_thread_pool_active", tags, threadPoolActive);
        meterRegistry.gauge("wm_is_thread_pool_max", tags, threadPoolMax);
        meterRegistry.gauge("wm_is_thread_pool_queued", tags, threadPoolQueued);
        meterRegistry.gauge("wm_is_service_timeout_count", tags, serviceTimeoutCount);
        meterRegistry.gauge("wm_is_p95_latency", tags, this, m -> m.p95Latency);
        meterRegistry.gauge("wm_is_p99_latency", tags, this, m -> m.p99Latency);
        meterRegistry.gauge("wm_is_flow_service_count", tags, flowServiceCount);
        meterRegistry.gauge("wm_is_rest_api_count", tags, restApiCount);
        meterRegistry.gauge("wm_is_scheduler_jobs_active", tags, schedulerJobsActive);
        meterRegistry.gauge("wm_is_jvm_heap_used_bytes", tags, jvmHeapUsedBytes);
        meterRegistry.gauge("wm_is_jvm_gc_pause_ms", tags, this, m -> m.jvmGcPauseMs);
        meterRegistry.gauge("wm_is_disk_io_bytes", tags, this, m -> m.diskIoBytes);
        meterRegistry.gauge("wm_is_total_errors", tags, totalErrors, AtomicLong::get);
        meterRegistry.gauge("wm_is_total_invocations", tags, totalInvocations, AtomicLong::get);
        meterRegistry.gauge("wm_is_average_latency", tags, this, m -> m.averageLatency);
    }

    @ManagedAttribute public int    getActiveSessions()  { return activeSessions.get(); }
    @ManagedAttribute public int    getThreadPoolSize()  { return threadPoolSize.get(); }
    @ManagedAttribute public int    getThreadPoolActive()  { return threadPoolActive.get(); }
    @ManagedAttribute public int    getThreadPoolMax()  { return threadPoolMax.get(); }
    @ManagedAttribute public int    getThreadPoolQueued()  { return threadPoolQueued.get(); }
    @ManagedAttribute public long   getQueueDepth()      { return queueDepth.get(); }
    @ManagedAttribute public long   getTotalInvocations(){ return totalInvocations.get(); }
    @ManagedAttribute public long   getTotalErrors()     { return totalErrors.get(); }
    @ManagedAttribute public long   getServiceTimeoutCount() { return serviceTimeoutCount.get(); }
    @ManagedAttribute public double getAverageLatency()  { return averageLatency; }
    @ManagedAttribute public double getP95Latency()  { return p95Latency; }
    @ManagedAttribute public double getP99Latency()  { return p99Latency; }
    @ManagedAttribute public double getCpuUsagePercent() { return cpuUsagePercent; }
    @ManagedAttribute public double getMemoryUsageMb()   { return memoryUsageMb; }
    @ManagedAttribute public int    getActiveServicesCount() { return activeServicesCount.get(); }
    @ManagedAttribute public int    getFlowServiceCount() { return flowServiceCount.get(); }
    @ManagedAttribute public int    getRestApiCount() { return restApiCount.get(); }
    @ManagedAttribute public int    getSchedulerJobsActive() { return schedulerJobsActive.get(); }
    @ManagedAttribute public long   getJvmHeapUsedBytes() { return jvmHeapUsedBytes.get(); }
    @ManagedAttribute public double getJvmGcPauseMs() { return jvmGcPauseMs; }
    @ManagedAttribute public double getDiskIoBytes() { return diskIoBytes; }

    /** Appelé par le scheduler pour refléter CPU/RAM JVM réels. */
    public void refreshOsMetrics() {
        try {
            OperatingSystemMXBean os =
                ManagementFactory.getPlatformMXBean(OperatingSystemMXBean.class);
            double cpu = os.getProcessCpuLoad();
            cpuUsagePercent = cpu >= 0 ? cpu * 100.0 : cpuUsagePercent;
            Runtime rt = Runtime.getRuntime();
            memoryUsageMb = (rt.totalMemory() - rt.freeMemory()) / (1024.0 * 1024.0);
            jvmHeapUsedBytes.set(rt.totalMemory() - rt.freeMemory());
        } catch (Exception ignored) {
            cpuUsagePercent = Math.random() * 15.0;
            memoryUsageMb = 256 + Math.random() * 128;
            jvmHeapUsedBytes.set((long) ((256 + Math.random() * 128) * 1024 * 1024));
        }
    }

    public void setActiveServicesCount(int n) { activeServicesCount.set(Math.max(0, n)); }
    public void setThreadPoolActive(int v) { threadPoolActive.set(Math.max(0, v)); }
    public void setThreadPoolQueued(int v) { threadPoolQueued.set(Math.max(0, v)); }
    public void incrementServiceTimeoutCount(long delta) { serviceTimeoutCount.addAndGet(Math.max(0, delta)); }
    public void setFlowServiceCount(int v) { flowServiceCount.set(Math.max(0, v)); }
    public void setRestApiCount(int v) { restApiCount.set(Math.max(0, v)); }
    public void setSchedulerJobsActive(int v) { schedulerJobsActive.set(Math.max(0, v)); }
    public void setJvmGcPauseMs(double v) { jvmGcPauseMs = Math.max(0.0, v); }
    public void setDiskIoBytes(double v) { diskIoBytes = Math.max(0.0, v); }
    public void recordInvocation(long latencyMs, boolean error) {
        totalInvocations.incrementAndGet();
        if (error) totalErrors.incrementAndGet();
        long total = totalInvocations.get();
        averageLatency = ((averageLatency * (total - 1)) + latencyMs) / total;
        p95Latency = averageLatency * 2.1;
        p99Latency = averageLatency * 3.5;
    }
    public void setActiveSessions(int v)  { activeSessions.set(v); }
    public void setQueueDepth(long v)     { queueDepth.set(v); }
}
