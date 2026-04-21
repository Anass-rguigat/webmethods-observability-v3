package com.wm.simulator.um.mbean;
public interface BrokerMBean {
    long getQueueDepth();

    /** Messages en attente de traitement (simulation ~ profondeur). */
    long getMessagesPending();

    long getMessagesProduced();
    long getMessagesConsumed();
    long getConsumerLag();
    int getChannelCount();
    int getDurableSubscriberCount();
    int getConnectionCount();
    long getMessageTtlExpired();
    long getDeadLetterCount();
    double getThroughputBytesPerSec();
    long getReconnectAttempts();
    long getJvmHeapUsedBytes();
}
