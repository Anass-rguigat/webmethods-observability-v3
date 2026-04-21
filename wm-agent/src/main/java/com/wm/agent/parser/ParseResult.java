package com.wm.agent.parser;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ParseResult {
  private boolean success;
  private ParsedLogEntry entry;
  private String error;

  public static ParseResult failure(String message) {
    return ParseResult.builder()
        .success(false)
        .error(message == null || message.isBlank() ? "Parse failed" : message)
        .build();
  }

  public static ParseResult success(ParsedLogEntry entry) {
    return ParseResult.builder().success(true).entry(entry).build();
  }
}

