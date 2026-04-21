package com.wm.agent.parser;

import com.wm.agent.tailer.TailerEvent;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class WebMethodsLogParser {

  private static final int MAX_ERROR_MESSAGE_LEN = 500;

  public static final Pattern IS_INVOKE =
      Pattern.compile(
          "^\\[([A-Z]{3}\\.\\d{4}\\.\\d{4}[A-Z])\\]\\s+(\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d{3})"
              + "\\s+\\[([^\\]]+)\\]\\s+(\\w+)\\s+-\\s+Service\\s+'([^']+)'\\s+invoked\\s+by\\s+'([^']+)'"
              + "\\s+\\(correlationId:\\s+(WM-[A-Za-z0-9-]+)\\)\\s+duration=(\\d+)ms(?:\\s+status=(\\w+))?");

  public static final Pattern IS_ERROR =
      Pattern.compile(
          "^\\[([A-Z]{3}\\.\\d{4}\\.\\d{4}[A-Z])\\]\\s+(\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d{3})"
              + "\\s+\\[([^\\]]+)\\]\\s+(ERROR)\\s+-\\s+Service\\s+'([^']+)'\\s+FAILED"
              + "\\s+\\(correlationId:\\s+(WM-[A-Za-z0-9-]+)\\)\\s+error='([^']+)'\\s+duration=(\\d+)ms");

  /** Fallback for partial IS lines (e.g. mid-write) that still carry the standard prefix and header. */
  public static final Pattern IS_PARTIAL =
      Pattern.compile(
          "^\\[([A-Z]{3}\\.\\d{4}\\.\\d{4}[A-Z])\\]\\s+(\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d{3})"
              + "\\s+\\[([^\\]]+)\\]\\s+(\\w+)\\s+-\\s*(.*)$");

  public static final Pattern UM_MSG =
      Pattern.compile(
          "^\\[([A-Z]{3}\\.\\d{4}\\.\\d{4}[A-Z])\\]\\s+(\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d{3})"
              + "\\s+\\[([^\\]]+)\\]\\s+(\\w+)\\s+-\\s+Queue\\s+'([^']+)'\\s+(received|consumed)"
              + "\\s+message\\s+msgId=(MSG-[^\\s]+)\\s+size=(\\d+)\\s+bytes(?:\\s+(?:producer|subscriber)='([^']+)')?");

  public static final Pattern UM_DLQ =
      Pattern.compile(
          ".*ERROR.*Dead\\s+letter:.*message\\s+(MSG-\\S+).*moved.*to.*'([^']+)'.*reason='([^']+)'.*attempts=(\\d+)");

  public static final Pattern TC_CACHE =
      Pattern.compile(
          "^\\[([A-Z]{3}\\.\\d{4}\\.\\d{4}[A-Z])\\]\\s+(\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d{3})"
              + "\\s+\\[([^\\]]+)\\]\\s+(\\w+)\\s+-\\s+Cache\\s+'([^']+)'\\s+(GET|PUT|EVICT)"
              + "\\s+key='([^']+)'\\s+result=(HIT|MISS|EVICTED)\\s+latency=(\\d+)ms");

  public static final Pattern GENERIC =
      Pattern.compile(
          "^\\[([A-Z]{3}\\.\\d{4}\\.\\d{4}[A-Z])\\]\\s+(\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}\\.\\d{3})"
              + "\\s+\\[([^\\]]+)\\]\\s+(INFO|WARN|ERROR|DEBUG)\\s+-\\s+(.+)$");

  private static final DateTimeFormatter TS_FORMAT =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");

  private final String environment;

  public WebMethodsLogParser(@Value("${wm.agent.environment:dev}") String environment) {
    this.environment = environment;
  }

  public ParseResult parse(TailerEvent event) {
    if (event == null) {
      return ParseResult.failure("Event is null");
    }
    if (event.getRawLine() == null) {
      return ParseResult.failure("Raw line is null");
    }
    String line = event.getRawLine().trim();
    if (line.isEmpty()) {
      return ParseResult.failure("Empty log line");
    }

    String type = detectType(line);
    if (type == null) {
      return ParseResult.failure("Unsupported log type (expected ISS/UME/TCS prefix)");
    }

    ParseResult result =
        switch (type) {
          case "IS" -> parseIs(event, line);
          case "UM" -> parseUm(event, line);
          case "TC" -> parseTc(event, line);
          default -> ParseResult.failure("Unsupported log type");
        };
    if (result.isSuccess()) {
      return result;
    }
    return parseGeneric(event, line, type);
  }

  private ParseResult parseIs(TailerEvent event, String line) {
    Matcher invoke = IS_INVOKE.matcher(line);
    if (invoke.matches()) {
      ParsedLogEntry entry =
          baseEntry(event, "IS", invoke.group(4), invoke.group(2), invoke.group(1), invoke.group(3), line)
              .serviceName(invoke.group(5))
              .username(invoke.group(6))
              .correlationId(invoke.group(7))
              .durationMs(Long.parseLong(invoke.group(8)))
              .status(invoke.group(9))
              .build();
      hydrateServiceFields(entry);
      return ParseResult.builder().success(true).entry(entry).build();
    }

    Matcher error = IS_ERROR.matcher(line);
    if (error.matches()) {
      String errMsg = truncate(error.group(7), MAX_ERROR_MESSAGE_LEN);
      ParsedLogEntry entry =
          baseEntry(event, "IS", error.group(4), error.group(2), error.group(1), error.group(3), line)
              .serviceName(error.group(5))
              .correlationId(error.group(6))
              .errorMessage(errMsg)
              .durationMs(Long.parseLong(error.group(8)))
              .status("FAILED")
              .build();
      hydrateServiceFields(entry);
      return ParseResult.builder().success(true).entry(entry).build();
    }

    Matcher partial = IS_PARTIAL.matcher(line);
    if (partial.matches()) {
      String tail = partial.group(5) == null ? "" : partial.group(5);
      ParsedLogEntry entry =
          baseEntry(event, "IS", partial.group(4), partial.group(2), partial.group(1), partial.group(3), line)
              .rawMessage(tail.isEmpty() ? line : tail)
              .build();
      return ParseResult.builder().success(true).entry(entry).build();
    }

    return ParseResult.builder().success(false).error("No IS pattern matched").build();
  }

  private ParseResult parseUm(TailerEvent event, String line) {
    Matcher msg = UM_MSG.matcher(line);
    if (msg.matches()) {
      ParsedLogEntry entry =
          baseEntry(event, "UM", msg.group(4), msg.group(2), msg.group(1), msg.group(3), line)
              .queueName(msg.group(5))
              .status(msg.group(6).toUpperCase())
              .messageId(msg.group(7))
              .messageSize(Long.parseLong(msg.group(8)))
              .producerName(msg.group(9))
              .build();
      return ParseResult.builder().success(true).entry(entry).build();
    }

    Matcher dlq = UM_DLQ.matcher(line);
    if (dlq.matches()) {
      Matcher generic = GENERIC.matcher(line);
      if (!generic.matches()) {
        return ParseResult.builder().success(false).error("UM DLQ line missing generic structure").build();
      }
      ParsedLogEntry entry =
          baseEntry(event, "UM", generic.group(4), generic.group(2), generic.group(1), generic.group(3), line)
              .messageId(dlq.group(1))
              .queueName(dlq.group(2))
              .errorMessage(dlq.group(3))
              .status("DEAD_LETTER")
              .build();
      return ParseResult.builder().success(true).entry(entry).build();
    }
    return ParseResult.builder().success(false).error("No UM pattern matched").build();
  }

  private ParseResult parseTc(TailerEvent event, String line) {
    Matcher cache = TC_CACHE.matcher(line);
    if (cache.matches()) {
      ParsedLogEntry entry =
          baseEntry(event, "TC", cache.group(4), cache.group(2), cache.group(1), cache.group(3), line)
              .cacheName(cache.group(5))
              .cacheOperation(cache.group(6))
              .cacheKey(cache.group(7))
              .cacheResult(cache.group(8))
              .cacheLatencyMs(Long.parseLong(cache.group(9)))
              .status(cache.group(8))
              .build();
      return ParseResult.builder().success(true).entry(entry).build();
    }
    return ParseResult.builder().success(false).error("No TC pattern matched").build();
  }

  private ParseResult parseGeneric(TailerEvent event, String line, String type) {
    Matcher generic = GENERIC.matcher(line);
    if (!generic.matches()) {
      return ParseResult.builder().success(false).error("No generic pattern matched").build();
    }
    ParsedLogEntry entry =
        baseEntry(event, type, generic.group(4), generic.group(2), generic.group(1), generic.group(3), line)
            .rawMessage(generic.group(5))
            .build();
    return ParseResult.builder().success(true).entry(entry).build();
  }

  private ParsedLogEntry.ParsedLogEntryBuilder baseEntry(
      TailerEvent event, String type, String level, String ts, String code, String thread, String raw) {
    Instant timestamp = LocalDateTime.parse(ts, TS_FORMAT).atZone(ZoneId.systemDefault()).toInstant();
    return ParsedLogEntry.builder()
        .id(UUID.randomUUID().toString())
        .logType(type)
        .level(level)
        .timestamp(timestamp)
        .errorCode(code)
        .threadName(thread)
        .rawMessage(raw)
        .host(event.getFilename())
        .environment(environment);
  }

  private static String detectType(String line) {
    if (line.startsWith("[ISS")) {
      return "IS";
    }
    if (line.startsWith("[UME")) {
      return "UM";
    }
    if (line.startsWith("[TCS")) {
      return "TC";
    }
    return null;
  }

  private static void hydrateServiceFields(ParsedLogEntry entry) {
    String service = entry.getServiceName();
    if (service == null || !service.contains(":")) {
      return;
    }
    String[] parts = service.split(":", 2);
    entry.setServicePackage(parts[0]);
    entry.setServiceOperation(parts[1]);
  }

  private static String truncate(String s, int maxLen) {
    if (s == null) {
      return "";
    }
    return s.length() <= maxLen ? s : s.substring(0, maxLen);
  }
}
