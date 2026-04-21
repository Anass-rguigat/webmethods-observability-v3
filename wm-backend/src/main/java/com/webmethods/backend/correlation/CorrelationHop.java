package com.webmethods.backend.correlation;

import java.time.Instant;
import lombok.Data;

@Data
public class CorrelationHop {
  private String service;
  private String serviceType;
  private Instant timestamp;
  private long durationMs;
  private String level;
  private String status;
  private String errorMessage;
  private String username;
  private String rawMessage;
}

