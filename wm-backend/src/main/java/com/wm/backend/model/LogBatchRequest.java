package com.wm.backend.model;

import java.util.List;
import lombok.Data;

@Data
public class LogBatchRequest {
  private String agentId;
  private List<LogEvent> entries;
}

