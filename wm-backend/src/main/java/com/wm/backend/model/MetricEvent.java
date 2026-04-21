package com.wm.backend.model;
import lombok.Data;
import java.time.Instant;
import java.util.Map;
@Data
public class MetricEvent {
    private String name;
    private double value;
    private String source;
    private Map<String,String> labels;
    private Instant timestamp;
}
