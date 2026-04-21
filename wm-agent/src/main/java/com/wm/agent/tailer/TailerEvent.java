package com.wm.agent.tailer;

import java.time.Instant;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class TailerEvent {
  private String id;
  private String source;
  private String filename;
  private String rawLine;
  private long byteOffset;
  private Instant capturedAt;
}

