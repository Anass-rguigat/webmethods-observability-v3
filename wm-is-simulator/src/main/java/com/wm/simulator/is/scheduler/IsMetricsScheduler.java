package com.wm.simulator.is.scheduler;
import com.wm.simulator.is.mbean.IntegrationServerMBeanImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
@Component
@RequiredArgsConstructor
public class IsMetricsScheduler {
    private final IntegrationServerMBeanImpl mbean;

    private int randomInt(int min, int max) {
        return min + (int) (Math.random() * (max - min + 1));
    }

    @Scheduled(fixedDelay = 10000)
    public void simulateLoad() {
        mbean.refreshOsMetrics();
        mbean.setActiveSessions((int)(Math.random()*20+1));
        mbean.setQueueDepth((long)(Math.random()*50));
        mbean.setActiveServicesCount((int)(10 + Math.random() * 8));
        mbean.setThreadPoolActive(randomInt(10, 80));
        mbean.setThreadPoolQueued(randomInt(0, 20));
        mbean.setFlowServiceCount(randomInt(5, 30));
        mbean.setRestApiCount(randomInt(2, 15));
        mbean.setSchedulerJobsActive(randomInt(0, 5));
        long latency = randomInt(20, 180);
        mbean.recordInvocation(latency, Math.random() < 0.08);
    }

    @Scheduled(fixedDelay = 30000, initialDelay = 10000)
    public void simulateTimeouts() {
        mbean.incrementServiceTimeoutCount(randomInt(0, 3));
    }

    @Scheduled(fixedDelay = 60000, initialDelay = 15000)
    public void simulateGcPause() {
        mbean.setJvmGcPauseMs(randomInt(5, 300));
    }

    @Scheduled(fixedDelay = 15000, initialDelay = 5000)
    public void simulateDiskIo() {
        mbean.setDiskIoBytes(randomInt(100_000, 5_000_000));
    }
}
