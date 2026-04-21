package com.wm.agent.parser;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.wm.agent.tailer.TailerEvent;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class WebMethodsLogParserTest {

  private WebMethodsLogParser parser;

  @BeforeEach
  void setUp() {
    parser = new WebMethodsLogParser("test");
  }

  @Test
  void parseIsInvocation() {
    ParseResult result =
        parser.parse(
            event(
                "[ISS.0100.9001I] 2026-04-17 12:00:00.123 [pool-1-thread-3] INFO  - Service 'OrderFlow:processOrder' invoked by 'Administrator' (correlationId: WM-ABC123) duration=120ms status=SUCCESS",
                "IS"));

    assertTrue(result.isSuccess());
    assertEquals("IS", result.getEntry().getLogType());
    assertEquals("OrderFlow:processOrder", result.getEntry().getServiceName());
    assertEquals("OrderFlow", result.getEntry().getServicePackage());
    assertEquals("processOrder", result.getEntry().getServiceOperation());
    assertEquals("WM-ABC123", result.getEntry().getCorrelationId());
    assertEquals(120L, result.getEntry().getDurationMs());
  }

  @Test
  void parseIsError() {
    ParseResult result =
        parser.parse(
            event(
                "[ISS.0100.9002E] 2026-04-17 12:01:30.456 [pool-1-thread-7] ERROR - Service 'PaymentGateway:processPayment' FAILED (correlationId: WM-DEF456) error='Connection refused' duration=5000ms",
                "IS"));

    assertTrue(result.isSuccess());
    assertEquals("FAILED", result.getEntry().getStatus());
    assertEquals("Connection refused", result.getEntry().getErrorMessage());
    assertEquals(5000L, result.getEntry().getDurationMs());
  }

  @Test
  void parseUmMessage() {
    ParseResult result =
        parser.parse(
            event(
                "[UME.0050.0001I] 2026-04-17 12:00:01.000 [um-server-1] INFO  - Queue 'orders.in' received message msgId=MSG-001 size=2048 bytes producer='IS-01'",
                "UM"));

    assertTrue(result.isSuccess());
    assertEquals("UM", result.getEntry().getLogType());
    assertEquals("orders.in", result.getEntry().getQueueName());
    assertEquals("MSG-001", result.getEntry().getMessageId());
    assertEquals(2048L, result.getEntry().getMessageSize());
  }

  @Test
  void parseUmDlq() {
    ParseResult result =
        parser.parse(
            event(
                "[UME.0050.0003E] 2026-04-17 12:02:00.000 [um-server-1] ERROR - Dead letter: message MSG-099 moved to 'orders.in.DLQ' reason='MAX_RETRIES_EXCEEDED' attempts=3",
                "UM"));

    assertTrue(result.isSuccess());
    assertEquals("MSG-099", result.getEntry().getMessageId());
    assertEquals("orders.in.DLQ", result.getEntry().getQueueName());
    assertEquals("MAX_RETRIES_EXCEEDED", result.getEntry().getErrorMessage());
  }

  @Test
  void parseTcCacheLine() {
    ParseResult result =
        parser.parse(
            event(
                "[TCS.0200.0001I] 2026-04-17 12:00:00.500 [tc-node-1] INFO  - Cache 'sessionCache' GET key='session:user123' result=HIT latency=2ms",
                "TC"));

    assertTrue(result.isSuccess());
    assertEquals("TC", result.getEntry().getLogType());
    assertEquals("sessionCache", result.getEntry().getCacheName());
    assertEquals("GET", result.getEntry().getCacheOperation());
    assertEquals("HIT", result.getEntry().getCacheResult());
    assertEquals(2L, result.getEntry().getCacheLatencyMs());
  }

  @Test
  void fallbackToGeneric() {
    ParseResult result =
        parser.parse(
            event(
                "[ISS.0100.9003W] 2026-04-17 12:02:00.789 [pool-2-thread-1] WARN  - Thread pool saturation 87% (correlationId: WM-GHI789)",
                "IS"));

    assertTrue(result.isSuccess());
    assertNotNull(result.getEntry().getRawMessage());
    assertEquals("WARN", result.getEntry().getLevel());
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

