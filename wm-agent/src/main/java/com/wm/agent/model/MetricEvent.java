package com.wm.agent.model;
import lombok.Builder;
import lombok.Data;
import java.time.Instant;
import java.util.Map;
@Data @Builder
public class MetricEvent {
    private String name;
    private double value;
    private String source;
    private Map<String,String> labels;
    private Instant timestamp;
}
