package com.wm.agent.collector;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wm.agent.config.TailerProperties;
import com.wm.agent.enrichment.LogEnrichmentEngine;
import com.wm.agent.exporter.BackendExporter;
import com.wm.agent.model.LogEvent;
import com.wm.agent.parser.ParseResult;
import com.wm.agent.parser.ParsedLogEntry;
import com.wm.agent.parser.WebMethodsLogParser;
import com.wm.agent.tailer.FileWatcher;
import com.wm.agent.tailer.OffsetStore;
import com.wm.agent.tailer.TailerEvent;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class LogFileTailer {

  private final BackendExporter exporter;
  private final TailerProperties tailerProperties;
  private final WebMethodsLogParser parser;
  private final LogEnrichmentEngine enrichmentEngine;
  private final ObjectMapper objectMapper;

  private final ScheduledThreadPoolExecutor executor = new ScheduledThreadPoolExecutor(3);
  private final List<FileWatcher> watchers = new ArrayList<>();

  @PostConstruct
  public void start() {
    OffsetStore store = new OffsetStore(tailerProperties.getOffsetStorePath(), objectMapper);
    for (TailerProperties.Target target : tailerProperties.getTargets()) {
      FileWatcher watcher =
          new FileWatcher(
              target.getName(),
              target.getType(),
              target.getPath(),
              store,
              this::handleTailEvent);
      watchers.add(watcher);
      long delay =
          target.getPollIntervalMs() != null && target.getPollIntervalMs() > 0
              ? target.getPollIntervalMs()
              : ("TC".equalsIgnoreCase(target.getType()) ? 3000L : 2000L);
      executor.scheduleWithFixedDelay(watcher::poll, 1000L, delay, TimeUnit.MILLISECONDS);
      log.info("FileWatcher started for {} [{}] at {}", target.getName(), target.getType(), target.getPath());
    }
  }

  private void handleTailEvent(TailerEvent event) {
    ParseResult result = parser.parse(event);
    if (!result.isSuccess() || result.getEntry() == null) {
      log.debug("Parse failed for {}:{} -> {}", event.getFilename(), event.getByteOffset(), result.getError());
      return;
    }
    ParsedLogEntry entry = result.getEntry();
    enrichmentEngine.enrich(entry, event.getSource());
    exporter.sendLog(mapToLogEvent(entry));
  }

  private static LogEvent mapToLogEvent(ParsedLogEntry entry) {
    return LogEvent.builder()
        .source(entry.getLogType())
        .level(entry.getLevel())
        .message(entry.getRawMessage())
        .correlationId(entry.getCorrelationId() == null ? "" : entry.getCorrelationId())
        .threadName(entry.getThreadName())
        .timestamp(entry.getTimestamp())
        .durationMs(entry.getDurationMs())
        .logType(entry.getLogType())
        .serviceName(entry.getServiceName())
        .serviceType(entry.getServiceType())
        .serviceFamily(entry.getServiceFamily())
        .performanceCategory(entry.getPerformanceCategory())
        .errorType(entry.getErrorType())
        .anomalyFlag(entry.isAnomalyFlag())
        .impactedService(entry.getImpactedService())
        .slowService(entry.isSlowService())
        .severityScore(entry.getSeverityScore())
        .tags(entry.getTags())
        .fingerprint(entry.getFingerprint())
        .region(entry.getRegion())
        .ingestedAt(entry.getIngestedAt())
        .receivedAt(entry.getReceivedAt())
        .processingLatencyMs(entry.getProcessingLatencyMs())
        .errorMessage(entry.getErrorMessage())
        .errorCode(entry.getErrorCode())
        .build();
  }

  @PreDestroy
  public void shutdown() {
    executor.shutdown();
  }
}
