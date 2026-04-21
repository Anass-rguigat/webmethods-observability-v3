package com.wm.simulator.is;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class IsLogGenerator {

  private static final Path LOG_FILE = Path.of("/var/log/wm-is/server.log");
  private static final DateTimeFormatter TS_FORMAT =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");

  private static final List<String> SERVICES =
      List.of(
          "OrderFlow:processOrder",
          "CustomerService:getCustomer",
          "PaymentGateway:processPayment",
          "InventoryService:checkStock",
          "NotificationService:sendEmail",
          "pub.string:concat");

  private static final List<String> USERS =
      List.of("Administrator", "user1", "system", "batch_user", "api_gateway");

  private static final List<String> WARN_MESSAGES =
      List.of(
          "Thread pool saturation 87%",
          "Slow service detected duration=1500ms",
          "Connection pool 90% utilized");

  private static final List<String> ERROR_MESSAGES =
      List.of(
          "NullPointerException in step 3",
          "ServiceException: timeout after 5000ms",
          "Connection refused to backend",
          "Validation failed: missing field orderId",
          "Database connection pool exhausted");

  private static final List<String> SYSTEM_MESSAGES =
      List.of("Scheduler job OrderCleanup started", "Package com.orders reloaded");

  @Scheduled(fixedDelay = 2000)
  public void generate() {
    String line = buildLine();
    appendLine(line);
  }

  private String buildLine() {
    double p = ThreadLocalRandom.current().nextDouble(100.0);
    if (p < 70.0) {
      return infoInvocationLine();
    }
    if (p < 85.0) {
      return warnLine();
    }
    if (p < 95.0) {
      return errorLine();
    }
    return systemInfoLine();
  }

  private String infoInvocationLine() {
    String service = pick(SERVICES);
    String user = pick(USERS);
    String correlationId = wmCorrelationId();
    long duration = ThreadLocalRandom.current().nextLong(10, 801);
    String thread = "pool-" + ThreadLocalRandom.current().nextInt(1, 4) + "-thread-" + ThreadLocalRandom.current()
        .nextInt(1, 10);
    return String.format(
        "[ISS.0100.9001I] %s [%s] INFO  - Service '%s' invoked by '%s' (correlationId: %s) duration=%dms status=SUCCESS",
        timestamp(),
        thread,
        service,
        user,
        correlationId,
        duration);
  }

  private String warnLine() {
    String correlationId = wmCorrelationId();
    String thread = "pool-" + ThreadLocalRandom.current().nextInt(1, 4) + "-thread-" + ThreadLocalRandom.current()
        .nextInt(1, 10);
    return String.format(
        "[ISS.0100.9003W] %s [%s] WARN  - %s (correlationId: %s)",
        timestamp(),
        thread,
        pick(WARN_MESSAGES),
        correlationId);
  }

  private String errorLine() {
    String correlationId = wmCorrelationId();
    String service = pick(SERVICES);
    long duration = ThreadLocalRandom.current().nextLong(2000, 8001);
    String thread = "pool-" + ThreadLocalRandom.current().nextInt(1, 4) + "-thread-" + ThreadLocalRandom.current()
        .nextInt(1, 10);
    return String.format(
        "[ISS.0100.9002E] %s [%s] ERROR - Service '%s' FAILED (correlationId: %s) error='%s' duration=%dms",
        timestamp(),
        thread,
        service,
        correlationId,
        pick(ERROR_MESSAGES),
        duration);
  }

  private String systemInfoLine() {
    String thread = "scheduler-" + ThreadLocalRandom.current().nextInt(1, 3);
    return String.format(
        "[ISS.0100.9004I] %s [%s] INFO  - %s",
        timestamp(),
        thread,
        pick(SYSTEM_MESSAGES));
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
      // Keep simulator resilient; failures are transient filesystem issues.
    }
  }

  private static <T> T pick(List<T> values) {
    return values.get(ThreadLocalRandom.current().nextInt(values.size()));
  }

  private static String timestamp() {
    return LocalDateTime.now().format(TS_FORMAT);
  }

  private static String wmCorrelationId() {
    return "WM-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
  }
}

