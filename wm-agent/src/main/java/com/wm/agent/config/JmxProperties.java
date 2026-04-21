package com.wm.agent.config;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Data
@ConfigurationProperties(prefix = "wm.agent.jmx")
public class JmxProperties {

  private List<JmxTarget> targets = new ArrayList<>();

  /** Comma-separated JMX attribute names for the Integration Server MBean. */
  private String isAttributes =
      "ActiveSessions,ThreadPoolSize,QueueDepth,TotalInvocations,TotalErrors,AverageLatency,CpuUsagePercent,MemoryUsageMb,ActiveServicesCount,ThreadPoolActive,ThreadPoolMax,ThreadPoolQueued,ServiceTimeoutCount,P95Latency,P99Latency,FlowServiceCount,RestApiCount,SchedulerJobsActive,JvmHeapUsedBytes,JvmGcPauseMs,DiskIoBytes";

  private String umAttributes =
      "QueueDepth,MessagesPending,MessagesProduced,MessagesConsumed,ConsumerLag,ChannelCount,DurableSubscriberCount,ConnectionCount,MessageTtlExpired,DeadLetterCount,ThroughputBytesPerSec,ReconnectAttempts,JvmHeapUsedBytes";

  private String tcAttributes =
      "CacheHitRatio,MemoryUsage,ReplicationLatency,NodeCount,ClusterHealthPercent,EvictionCount,OffheapUsedBytes,DiskUsedBytes,ClientConnectionCount,GcPauseMs,NodeFailoverCount,WriteLatencyMs";

  public List<String> isAttributeList() {
    return splitCsv(isAttributes);
  }

  public List<String> umAttributeList() {
    return splitCsv(umAttributes);
  }

  public List<String> tcAttributeList() {
    return splitCsv(tcAttributes);
  }

  private static List<String> splitCsv(String csv) {
    if (csv == null || csv.isBlank()) {
      return List.of();
    }
    return Arrays.stream(csv.split(",")).map(s -> s.trim()).filter(s -> !s.isEmpty()).toList();
  }

  /** Resolves a target by name (case-insensitive), e.g. {@code is}, {@code um}, {@code tc}. */
  public JmxTarget targetNamed(String name) {
    if (name == null || targets == null) {
      return null;
    }
    String n = name.toLowerCase(Locale.ROOT);
    return targets.stream()
        .filter(t -> t.getName() != null && n.equals(t.getName().toLowerCase(Locale.ROOT)))
        .findFirst()
        .orElse(null);
  }

  @Data
  public static class JmxTarget {
    private String name;
    private String host;
    private int port;
    /** Full JMX ObjectName for the primary MBean of this target. */
    private String objectName;
  }
}
