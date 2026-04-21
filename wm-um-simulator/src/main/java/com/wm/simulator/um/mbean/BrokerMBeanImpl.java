package com.wm.simulator.um.mbean;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.stereotype.Component;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
@Component
@ManagedResource(objectName = "com.wm:type=Broker")
public class BrokerMBeanImpl implements BrokerMBean {
    private final AtomicLong queueDepth       = new AtomicLong(0);
    private final AtomicLong messagesProduced  = new AtomicLong(0);
    private final AtomicLong messagesConsumed  = new AtomicLong(0);
    private final AtomicLong consumerLag       = new AtomicLong(0);
    private final AtomicInteger channelCount = new AtomicInteger(5);
    private final AtomicInteger durableSubscriberCount = new AtomicInteger(2);
    private final AtomicInteger connectionCount = new AtomicInteger(8);
    private final AtomicLong messageTtlExpired = new AtomicLong(0);
    private final AtomicLong deadLetterCount = new AtomicLong(0);
    private volatile double throughputBytesPerSec = 20_000.0;
    private final AtomicLong reconnectAttempts = new AtomicLong(0);
    private final AtomicLong jvmHeapUsedBytes = new AtomicLong(0);

    public BrokerMBeanImpl(MeterRegistry meterRegistry) {
        var tags = io.micrometer.core.instrument.Tags.of("source", "wm-um", "host", "wm-um-simulator");
        meterRegistry.gauge("wm_um_channel_count", tags, channelCount);
        meterRegistry.gauge("wm_um_durable_subscriber_count", tags, durableSubscriberCount);
        meterRegistry.gauge("wm_um_connection_count", tags, connectionCount);
        meterRegistry.gauge("wm_um_message_ttl_expired", tags, messageTtlExpired);
        meterRegistry.gauge("wm_um_dead_letter_count", tags, deadLetterCount);
        meterRegistry.gauge("wm_um_throughput_bytes_per_sec", tags, this, m -> m.throughputBytesPerSec);
        meterRegistry.gauge("wm_um_reconnect_attempts", tags, reconnectAttempts);
        meterRegistry.gauge("wm_um_jvm_heap_used_bytes", tags, jvmHeapUsedBytes);
        meterRegistry.gauge("wm_um_queue_depth", tags, queueDepth, AtomicLong::get);
    }

    @ManagedAttribute public long getQueueDepth()       { return queueDepth.get(); }
    @ManagedAttribute public long getMessagesPending()  { return queueDepth.get(); }
    @ManagedAttribute public long getMessagesProduced() { return messagesProduced.get(); }
    @ManagedAttribute public long getMessagesConsumed() { return messagesConsumed.get(); }
    @ManagedAttribute public long getConsumerLag()      { return consumerLag.get(); }
    @ManagedAttribute public int getChannelCount() { return channelCount.get(); }
    @ManagedAttribute public int getDurableSubscriberCount() { return durableSubscriberCount.get(); }
    @ManagedAttribute public int getConnectionCount() { return connectionCount.get(); }
    @ManagedAttribute public long getMessageTtlExpired() { return messageTtlExpired.get(); }
    @ManagedAttribute public long getDeadLetterCount() { return deadLetterCount.get(); }
    @ManagedAttribute public double getThroughputBytesPerSec() { return throughputBytesPerSec; }
    @ManagedAttribute public long getReconnectAttempts() { return reconnectAttempts.get(); }
    @ManagedAttribute public long getJvmHeapUsedBytes() { return jvmHeapUsedBytes.get(); }

    public void produce() {
        messagesProduced.incrementAndGet();
        queueDepth.incrementAndGet();
        consumerLag.set(queueDepth.get());
    }
    public void consume() {
        messagesConsumed.incrementAndGet();
        if (queueDepth.get() > 0) queueDepth.decrementAndGet();
        consumerLag.set(queueDepth.get());
    }

    public void setChannelCount(int v) { channelCount.set(Math.max(0, v)); }
    public void setDurableSubscriberCount(int v) { durableSubscriberCount.set(Math.max(0, v)); }
    public void setConnectionCount(int v) { connectionCount.set(Math.max(0, v)); }
    public void incrementMessageTtlExpired(long delta) { messageTtlExpired.addAndGet(Math.max(0, delta)); }
    public void incrementDeadLetterCount(long delta) { deadLetterCount.addAndGet(Math.max(0, delta)); }
    public void setThroughputBytesPerSec(double v) { throughputBytesPerSec = Math.max(0.0, v); }
    public void incrementReconnectAttempts(long delta) { reconnectAttempts.addAndGet(Math.max(0, delta)); }
    public void refreshJvmHeapUsedBytes() {
        Runtime rt = Runtime.getRuntime();
        jvmHeapUsedBytes.set(rt.totalMemory() - rt.freeMemory());
    }
}
