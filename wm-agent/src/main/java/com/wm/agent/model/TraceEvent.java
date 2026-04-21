package com.wm.agent.model;
import lombok.Builder;
import lombok.Data;
import java.time.Instant;
@Data @Builder
public class TraceEvent {
    private String traceId;
    private String spanId;
    private String parentSpanId;
    private String service;
    private String operation;
    private Instant startTime;
    private long durationMs;
    private String status;
    private String correlationId;
}
