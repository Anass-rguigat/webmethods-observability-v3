package com.wm.simulator.tc;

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
public class TcLogGenerator {

  private static final Path LOG_FILE = Path.of("/var/log/wm-tc/server.log");
  private static final DateTimeFormatter TS_FORMAT =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");

  private static final List<String> CACHES =
      List.of("sessionCache", "productCache", "orderCache", "userPermissionCache");
  private static final List<String> NODES = List.of("tc-node-1", "tc-node-2");

  @Scheduled(fixedDelay = 2000)
  public void generate() {
    appendLine(buildLine());
  }

  private String buildLine() {
    double p = ThreadLocalRandom.current().nextDouble(100.0);
    if (p < 65.0) {
      return infoGetHitLine();
    }
    if (p < 85.0) {
      return infoGetMissPutLine();
    }
    if (p < 95.0) {
      return warnEvictionOrMemoryLine();
    }
    return errorReplicationLine();
  }

  private String infoGetHitLine() {
    String cache = pick(CACHES);
    String key = "session:user" + ThreadLocalRandom.current().nextInt(100, 999);
    long latency = ThreadLocalRandom.current().nextLong(1, 6);
    return String.format(
        "[TCS.0200.0001I] %s [tc-node-1] INFO  - Cache '%s' GET key='%s' result=HIT latency=%dms",
        timestamp(),
        cache,
        key,
        latency);
  }

  private String infoGetMissPutLine() {
    String cache = pick(CACHES);
    String key = "entity:" + ThreadLocalRandom.current().nextInt(1000, 9999);
    long missLatency = ThreadLocalRandom.current().nextLong(5, 21);
    long putLatency = ThreadLocalRandom.current().nextLong(5, 21);
    return String.format(
        "[TCS.0200.0004I] %s [tc-node-1] INFO  - Cache '%s' GET key='%s' result=MISS latency=%dms; PUT key='%s' result=EVICTED latency=%dms",
        timestamp(),
        cache,
        key,
        missLatency,
        key,
        putLatency);
  }

  private String warnEvictionOrMemoryLine() {
    if (ThreadLocalRandom.current().nextBoolean()) {
      long rate = ThreadLocalRandom.current().nextLong(1001, 2501);
      return String.format(
          "[TCS.0200.0002W] %s [tc-node-1] WARN  - Cache eviction rate high: %d/min (threshold=1000/min)",
          timestamp(),
          rate);
    }
    long memoryPct = ThreadLocalRandom.current().nextLong(81, 96);
    return String.format(
        "[TCS.0200.0002W] %s [tc-node-1] WARN  - Cluster memory usage high: %d%%",
        timestamp(),
        memoryPct);
  }

  private String errorReplicationLine() {
    long latency = ThreadLocalRandom.current().nextLong(501, 7001);
    String from = pick(NODES);
    String to = from.equals("tc-node-1") ? "tc-node-2" : "tc-node-1";
    return String.format(
        "[TCS.0200.0003E] %s [%s] ERROR - Node replication FAILED from %s to %s latency=%dms",
        timestamp(),
        to,
        from,
        to,
        latency);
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

