package com.wm.agent.enrichment;

import com.wm.agent.parser.ParsedLogEntry;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

@Component
public class AnomalyDetector {

  private final Map<String, Deque<Instant>> recentTimestamps = new ConcurrentHashMap<>();
  private final Map<String, Deque<EventSample>> recentSamples = new ConcurrentHashMap<>();

  public boolean isAnomaly(ParsedLogEntry entry) {
    String service = serviceKey(entry);
    Instant now = Instant.now();
    Deque<Instant> tsDeque = recentTimestamps.computeIfAbsent(service, k -> new ArrayDeque<>());
    Deque<EventSample> sampleDeque = recentSamples.computeIfAbsent(service, k -> new ArrayDeque<>());

    pruneTimestamps(tsDeque, now.minus(60, ChronoUnit.SECONDS));
    pruneSamples(sampleDeque, now.minus(5, ChronoUnit.MINUTES));

    int last60Count = tsDeque.size();
    double avgPerMinuteLast5 = averagePerMinute(sampleDeque, now);
    double spikeThreshold = Math.max(1.0d, avgPerMinuteLast5 * 2.0d);

    double errorRate60 = errorRateLast60(sampleDeque, now);
    boolean anomaly =
        last60Count > spikeThreshold
            || ("ERROR".equalsIgnoreCase(entry.getLevel()) && errorRate60 > 0.3d);

    tsDeque.addLast(now);
    sampleDeque.addLast(new EventSample(now, "ERROR".equalsIgnoreCase(entry.getLevel())));
    return anomaly;
  }

  private static String serviceKey(ParsedLogEntry entry) {
    if (entry.getServiceName() != null && !entry.getServiceName().isBlank()) {
      return entry.getServiceName();
    }
    if (entry.getQueueName() != null && !entry.getQueueName().isBlank()) {
      return "queue:" + entry.getQueueName();
    }
    if (entry.getCacheName() != null && !entry.getCacheName().isBlank()) {
      return "cache:" + entry.getCacheName();
    }
    return "unknown";
  }

  private static void pruneTimestamps(Deque<Instant> deque, Instant threshold) {
    while (!deque.isEmpty() && deque.peekFirst().isBefore(threshold)) {
      deque.pollFirst();
    }
  }

  private static void pruneSamples(Deque<EventSample> deque, Instant threshold) {
    while (!deque.isEmpty() && deque.peekFirst().timestamp().isBefore(threshold)) {
      deque.pollFirst();
    }
  }

  private static double averagePerMinute(Deque<EventSample> samples, Instant now) {
    if (samples.isEmpty()) {
      return 0.0d;
    }
    List<Integer> buckets = new ArrayList<>(List.of(0, 0, 0, 0, 0));
    for (EventSample sample : samples) {
      long seconds = ChronoUnit.SECONDS.between(sample.timestamp(), now);
      if (seconds < 0 || seconds >= 300) {
        continue;
      }
      int minuteIndex = (int) (seconds / 60);
      buckets.set(minuteIndex, buckets.get(minuteIndex) + 1);
    }
    int total = buckets.stream().mapToInt(Integer::intValue).sum();
    return total / 5.0d;
  }

  private static double errorRateLast60(Deque<EventSample> samples, Instant now) {
    Instant threshold = now.minus(60, ChronoUnit.SECONDS);
    int total = 0;
    int errors = 0;
    for (EventSample sample : samples) {
      if (sample.timestamp().isBefore(threshold)) {
        continue;
      }
      total++;
      if (sample.error()) {
        errors++;
      }
    }
    if (total == 0) {
      return 0.0d;
    }
    return (double) errors / (double) total;
  }

  private record EventSample(Instant timestamp, boolean error) {}
}

