package com.wm.simulator.um;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class UmLogGenerator {

  private static final Path LOG_FILE = Path.of("/var/log/wm-um/server.log");
  private static final DateTimeFormatter TS_FORMAT =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");

  private static final List<String> QUEUES =
      List.of("orders.in", "orders.processed", "notifications.out", "payments.pending", "audit.log");
  private static final List<String> PRODUCERS =
      List.of("IS-01", "IS-02", "BillingService", "BatchLoader", "ApiGateway");
  private static final List<String> BROKER_EVENTS =
      List.of("Channel created", "Subscriber registered");
  private static final List<String> DLQ_REASONS =
      List.of("MAX_RETRIES_EXCEEDED", "TTL_EXPIRED");

  @Scheduled(fixedDelay = 2000)
  public void generate() {
    appendLine(buildLine());
  }

  private String buildLine() {
    double p = ThreadLocalRandom.current().nextDouble(100.0);
    if (p < 60.0) {
      return messageInfoLine();
    }
    if (p < 80.0) {
      return warnQueueDepthOrLagLine();
    }
    if (p < 90.0) {
      return errorDlqLine();
    }
    return brokerInfoLine();
  }

  private String messageInfoLine() {
    String queue = pick(QUEUES);
    String action = ThreadLocalRandom.current().nextBoolean() ? "received" : "consumed";
    String msgId = "MSG-" + String.format("%03d", ThreadLocalRandom.current().nextInt(1, 1000));
    long size = ThreadLocalRandom.current().nextLong(256, 8193);
    String producer = pick(PRODUCERS);
    return String.format(
        "[UME.0050.0001I] %s [um-server-1] INFO  - Queue '%s' %s message msgId=%s size=%d bytes producer='%s'",
        timestamp(),
        queue,
        action,
        msgId,
        size,
        producer);
  }

  private String warnQueueDepthOrLagLine() {
    String queue = pick(QUEUES);
    if (ThreadLocalRandom.current().nextBoolean()) {
      long depth = ThreadLocalRandom.current().nextLong(800, 980);
      return String.format(
          "[UME.0050.0002W] %s [um-server-1] WARN  - Queue '%s' depth=%d approaching limit=1000",
          timestamp(),
          queue,
          depth);
    }
    long lagMs = ThreadLocalRandom.current().nextLong(800, 6000);
    return String.format(
        "[UME.0050.0002W] %s [um-server-1] WARN  - Queue '%s' consumer lag=%dms",
        timestamp(),
        queue,
        lagMs);
  }

  private String errorDlqLine() {
    String queue = pick(QUEUES);
    String msgId = "MSG-" + String.format("%03d", ThreadLocalRandom.current().nextInt(1, 1000));
    String dlq = queue + ".DLQ";
    String reason = pick(DLQ_REASONS);
    int attempts = ThreadLocalRandom.current().nextInt(1, 6);
    return String.format(
        "[UME.0050.0003E] %s [um-server-1] ERROR - Dead letter: message %s moved to '%s' reason='%s' attempts=%d",
        timestamp(),
        msgId,
        dlq,
        reason,
        attempts);
  }

  private String brokerInfoLine() {
    return String.format(
        "[UME.0050.0004I] %s [um-server-1] INFO  - Broker event: %s",
        timestamp(),
        pick(BROKER_EVENTS));
  }

  private void appendLine(String line) {
    try {
      Files.createDirectories(LOG_FILE.getParent());
      Files.writeString(
          LOG_FILE,
          line + System.lineSeparator(),
          StandardCharsets.UTF_8,
          StandardOpenOption.CREATE,
          StandardOpenOption.APPEND);
    } catch (IOException ignored) {
      // Simulator should keep running even if filesystem is briefly unavailable.
    }
  }

  private static <T> T pick(List<T> values) {
    return values.get(ThreadLocalRandom.current().nextInt(values.size()));
  }

  private static String timestamp() {
    return LocalDateTime.now().format(TS_FORMAT);
  }
}

