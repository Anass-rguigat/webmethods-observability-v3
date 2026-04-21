package com.webmethods.backend.correlation;

import com.wm.backend.model.LogEvent;
import org.springframework.stereotype.Component;

@Component
public class CorrelationEngine {

  private final CorrelationStore correlationStore;

  public CorrelationEngine(CorrelationStore correlationStore) {
    this.correlationStore = correlationStore;
  }

  public void process(LogEvent entry) {
    if (entry == null || entry.getCorrelationId() == null || entry.getCorrelationId().isBlank()) {
      return;
    }
    correlationStore.addEntry(entry);
  }
}

