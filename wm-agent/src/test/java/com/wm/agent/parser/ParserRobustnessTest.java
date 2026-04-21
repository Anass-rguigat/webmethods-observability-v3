package com.wm.agent.parser;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.wm.agent.tailer.TailerEvent;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ParserRobustnessTest {

  private WebMethodsLogParser parser;

  @BeforeEach
  void setUp() {
    parser = new WebMethodsLogParser("test");
  }

  @Test
  void nullEvent_returnsFailureWithoutException() {
    assertDoesNotThrow(
        () -> {
          ParseResult r = parser.parse(null);
          assertFalse(r.isSuccess());
          assertNotNull(r.getError());
        });
  }

  @Test
  void emptyLine_returnsFailureWithMessage() {
    ParseResult r = parser.parse(event("", "IS"));
    assertFalse(r.isSuccess());
    assertNotNull(r.getError());
    assertTrue(r.getError().toLowerCase().contains("empty"));
  }

  @Test
  void truncatedIsLine_structuredFallbackThenGeneric_noException() {
    // Partial write: IS-specific patterns miss, IS-prefix fallback succeeds (same family as GENERIC for ISS lines).
    String line = "[ISS.0001.0001I] 2026-04-17 12:00:00.000 [ISCoreThread-1] INFO  -";
    ParseResult r = assertDoesNotThrow(() -> parser.parse(event(line, "IS")));
    assertTrue(r.isSuccess(), r.getError());
    assertNotNull(r.getEntry());
    assertEquals("IS", r.getEntry().getLogType());
  }

  @Test
  void veryLongErrorMessage_truncatedTo500Chars() {
    String longErr = "E".repeat(1500);
    String line =
        "[ISS.0100.9002E] 2026-04-17 12:01:30.456 [pool-1-thread-7] ERROR - Service 'PaymentGateway:processPayment' FAILED (correlationId: WM-DEF456) error='"
            + longErr
            + "' duration=5000ms";
    ParseResult r = parser.parse(event(line, "IS"));
    assertTrue(r.isSuccess());
    assertNotNull(r.getEntry().getErrorMessage());
    assertEquals(500, r.getEntry().getErrorMessage().length());
  }

  @Test
  void realWebMethodsStyle_correlationIdUuid() {
    String line =
        "[ISS.0001.0001I] 2026-04-17 12:00:00.000 [ISCoreThread-1] INFO  - Service 'com.company.orders:processOrder' invoked by 'WSUser' (correlationId: WM-f47ac10b-58cc-4372-a567-0e02b2c3d479) duration=234ms status=SUCCESS";
    ParseResult r = parser.parse(event(line, "IS"));
    assertTrue(r.isSuccess());
    assertEquals("WM-f47ac10b-58cc-4372-a567-0e02b2c3d479", r.getEntry().getCorrelationId());
  }

  @Test
  void unicodeInServiceName_parses() {
    String line =
        "[ISS.0001.0001I] 2026-04-17 12:00:00.000 [pool-1] INFO  - Service 'com.café.demo:ProcessOrder' invoked by 'user' (correlationId: WM-ABC) duration=1ms status=SUCCESS";
    ParseResult r = parser.parse(event(line, "IS"));
    assertTrue(r.isSuccess());
    assertEquals("com.café.demo:ProcessOrder", r.getEntry().getServiceName());
  }

  @Test
  void futureTimestampYear2099_parses() {
    String line =
        "[ISS.0001.0001I] 2099-01-01 00:00:00.000 [pool-1] INFO  - Service 'OrderFlow:processOrder' invoked by 'Administrator' (correlationId: WM-XYZ) duration=1ms status=SUCCESS";
    ParseResult r = parser.parse(event(line, "IS"));
    assertTrue(r.isSuccess());
    assertNotNull(r.getEntry().getTimestamp());
  }

  private static TailerEvent event(String line, String source) {
    return TailerEvent.builder()
        .id("id-1")
        .source(source)
        .filename("server.log")
        .rawLine(line)
        .byteOffset(0L)
        .capturedAt(Instant.now())
        .build();
  }
}
