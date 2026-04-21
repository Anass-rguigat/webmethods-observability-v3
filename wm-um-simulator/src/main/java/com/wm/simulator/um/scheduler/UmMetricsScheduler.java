package com.wm.simulator.um.scheduler;

import com.wm.simulator.um.mbean.BrokerMBeanImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class UmMetricsScheduler {
    private final BrokerMBeanImpl mbean;

    private int randomInt(int min, int max) {
        return min + (int) (Math.random() * (max - min + 1));
    }

    @Scheduled(fixedDelay = 10000, initialDelay = 8000)
    public void simulateMetrics() {
        mbean.setChannelCount(randomInt(3, 20));
        mbean.setDurableSubscriberCount(randomInt(1, 10));
        mbean.setConnectionCount(randomInt(5, 50));
        mbean.incrementMessageTtlExpired(randomInt(0, 3));
        if (randomInt(1, 20) == 1) {
            mbean.incrementDeadLetterCount(1);
        }
        mbean.setThroughputBytesPerSec(randomInt(10_000, 500_000));
        if (Math.random() < 0.08) {
            mbean.incrementReconnectAttempts(1);
        }
        mbean.refreshJvmHeapUsedBytes();
    }
}
