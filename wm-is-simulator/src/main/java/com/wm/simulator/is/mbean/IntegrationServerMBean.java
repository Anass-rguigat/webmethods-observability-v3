package com.wm.simulator.is.mbean;
public interface IntegrationServerMBean {
    int getActiveSessions();
    int getThreadPoolSize();
    int getThreadPoolActive();
    int getThreadPoolMax();
    int getThreadPoolQueued();
    long getQueueDepth();
    long getTotalInvocations();
    long getTotalErrors();
    long getServiceTimeoutCount();
    double getAverageLatency();
    double getP95Latency();
    double getP99Latency();

    /** % CPU processus (style supervision IS). */
    double getCpuUsagePercent();

    /** Mémoire heap utilisée (Mo). */
    double getMemoryUsageMb();

    /** Nombre de services / packages actifs (simulation). */
    int getActiveServicesCount();
    int getFlowServiceCount();
    int getRestApiCount();
    int getSchedulerJobsActive();
    long getJvmHeapUsedBytes();
    double getJvmGcPauseMs();
    double getDiskIoBytes();
}
