package com.wm.simulator.tc.mbean;
public interface ClusterMBean {
    double getCacheHitRatio();
    long getMemoryUsage();
    String getClusterNodeStatus();
    double getReplicationLatency();

    double getNodeCount();

    /** 0–100 santé du cluster. */
    double getClusterHealthPercent();
    long getEvictionCount();
    long getOffheapUsedBytes();
    long getDiskUsedBytes();
    int getClientConnectionCount();
    double getGcPauseMs();
    long getNodeFailoverCount();
    double getWriteLatencyMs();
}
