package com.wm.backend.model;
import lombok.Data;
import java.time.Instant;
import java.util.List;
@Data
public class LogEvent {
    private String source;
    private String level;
    private String message;
    private String correlationId;
    private Instant timestamp;
    private Long durationMs;
    private String logType;
    private String serviceName;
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
    private String errorMessage;
    private String errorCode;
}
