package com.wm.agent.parser;

import java.time.Instant;
import java.util.List;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ParsedLogEntry {
  private String id;
  private String logType;
  private String level;
  private Instant timestamp;
  private String errorCode;
  private String threadName;
  private String serviceName;
  private String servicePackage;
  private String serviceOperation;
  private String username;
  private String correlationId;
  private Long durationMs;
  private String status;
  private String errorMessage;
  private String queueName;
  private String messageId;
  private Long messageSize;
  private String producerName;
  private String cacheName;
  private String cacheKey;
  private String cacheOperation;
  private String cacheResult;
  private Long cacheLatencyMs;
  private String rawMessage;
  private String host;
  private String environment;
  private String serviceType;
  private String serviceFamily;
  private String performanceCategory;
  private String errorType;
  private boolean anomalyFlag;
  private String impactedService;
  private boolean slowService;
  private int severityScore;
  private List<String> tags;
  private String fingerprint;
  private String region;
  private Instant ingestedAt;
  private Instant receivedAt;
  private Long processingLatencyMs;
}

