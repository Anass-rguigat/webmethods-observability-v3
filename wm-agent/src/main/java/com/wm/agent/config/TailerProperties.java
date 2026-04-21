package com.wm.agent.config;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Data
@ConfigurationProperties(prefix = "wm.agent.tailer")
public class TailerProperties {

  private List<Target> targets = new ArrayList<>();
  private Path offsetStorePath = Path.of("/var/lib/wm-agent/offsets.json");

  @Data
  public static class Target {
    private String name;
    private Path path;
    private String type;
    /** Poll interval in ms; when null or non-positive, LogFileTailer uses defaults by log type. */
    private Integer pollIntervalMs;
  }
}

