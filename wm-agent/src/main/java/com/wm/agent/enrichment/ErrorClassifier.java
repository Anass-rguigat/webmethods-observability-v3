package com.wm.agent.enrichment;

import com.wm.agent.parser.ParsedLogEntry;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
public class ErrorClassifier {

  public enum ErrorType {
    BUSINESS,
    TECHNICAL,
    TIMEOUT,
    INFRASTRUCTURE,
    NONE
  }

  public ErrorType classify(ParsedLogEntry entry) {
    if (entry == null || entry.getLevel() == null || !"ERROR".equalsIgnoreCase(entry.getLevel())) {
      return ErrorType.NONE;
    }
    String msg = entry.getErrorMessage() == null ? "" : entry.getErrorMessage();
    String lower = msg.toLowerCase(Locale.ROOT);

    if (lower.contains("timeout")) {
      return ErrorType.TIMEOUT;
    }
    if (msg.contains("Connection") || lower.contains("refused")) {
      return ErrorType.INFRASTRUCTURE;
    }
    if (msg.contains("Validation") || lower.contains("missing") || lower.contains("required")) {
      return ErrorType.BUSINESS;
    }
    if (msg.contains("NullPointer") || msg.contains("Exception") || lower.contains("pool")) {
      return ErrorType.TECHNICAL;
    }
    return ErrorType.TECHNICAL;
  }
}

