package com.webmethods.backend.insights;

import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class InsightScheduler {

  private final InsightEngine insightEngine;
  private final InsightStore insightStore;
  private final SimpMessagingTemplate messagingTemplate;

  public InsightScheduler(
      InsightEngine insightEngine, InsightStore insightStore, SimpMessagingTemplate messagingTemplate) {
    this.insightEngine = insightEngine;
    this.insightStore = insightStore;
    this.messagingTemplate = messagingTemplate;
  }

  @Scheduled(fixedDelay = 60000)
  public void runInsightGeneration() {
    List<Insight> fresh = insightEngine.generateInsights();
    insightStore.replaceAll(fresh);
    log.info("Generated {} insights", fresh.size());
    fresh.stream()
        .filter(i -> i.getSeverity() == Insight.Severity.CRITICAL)
        .forEach(i -> messagingTemplate.convertAndSend("/topic/insights", i));
  }
}

