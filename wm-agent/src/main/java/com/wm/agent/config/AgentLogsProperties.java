package com.wm.agent.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@Data
@ConfigurationProperties(prefix = "wm.agent.logs")
public class AgentLogsProperties {
  private List<String> paths = new ArrayList<>();
}
