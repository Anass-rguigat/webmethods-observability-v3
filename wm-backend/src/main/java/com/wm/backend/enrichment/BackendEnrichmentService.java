package com.wm.backend.enrichment;

import com.wm.backend.model.LogEvent;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class BackendEnrichmentService {

  public void enrich(LogEvent entry) {
    if (entry == null) {
      return;
    }
    Instant now = Instant.now();
    entry.setReceivedAt(now);
    if (entry.getIngestedAt() != null) {
      entry.setProcessingLatencyMs(Math.max(0, now.toEpochMilli() - entry.getIngestedAt().toEpochMilli()));
    }
    entry.setRegion(envOrDefault("WM_REGION", "local"));
    if (entry.getPerformanceCategory() == null) {
      entry.setPerformanceCategory(classifyPerformance(entry.getDurationMs()));
    }
    if (entry.getErrorType() == null) {
      entry.setErrorType(classifyError(entry));
    }
    if (!entry.isSlowService()) {
      entry.setSlowService(entry.getDurationMs() != null && entry.getDurationMs() > 1000);
    }

    List<String> tags = new ArrayList<>();
    if (entry.isSlowService()) {
      tags.add("slow");
    }
    if (entry.isAnomalyFlag()) {
      tags.add("anomaly");
    }
    if ("BUSINESS".equalsIgnoreCase(entry.getErrorType())) {
      tags.add("business-error");
    }
    if ("TIMEOUT".equalsIgnoreCase(entry.getErrorType())) {
      tags.add("timeout");
    }
    if (entry.getDurationMs() != null && entry.getDurationMs() >= 3000) {
      tags.add("timeout");
    }
    entry.setTags(tags);
    entry.setFingerprint(md5(safe(entry.getServiceName()) + safe(entry.getErrorMessage()) + safe(entry.getErrorCode())));
  }

  private static String classifyPerformance(Long durationMs) {
    if (durationMs == null) {
      return "NORMAL";
    }
    if (durationMs < 200) {
      return "FAST";
    }
    if (durationMs < 500) {
      return "NORMAL";
    }
    if (durationMs < 1000) {
      return "SLOW";
    }
    if (durationMs < 3000) {
      return "VERY_SLOW";
    }
    return "CRITICAL";
  }

  private static String classifyError(LogEvent entry) {
    if (!"ERROR".equalsIgnoreCase(entry.getLevel())) {
      return "NONE";
    }
    String msg = entry.getErrorMessage() == null ? "" : entry.getErrorMessage();
    String lower = msg.toLowerCase();
    if (lower.contains("timeout")) {
      return "TIMEOUT";
    }
    if (msg.contains("Connection") || lower.contains("refused")) {
      return "INFRASTRUCTURE";
    }
    if (msg.contains("Validation") || lower.contains("missing") || lower.contains("required")) {
      return "BUSINESS";
    }
    if (msg.contains("NullPointer") || msg.contains("Exception") || lower.contains("pool")) {
      return "TECHNICAL";
    }
    return "TECHNICAL";
  }

  private static String safe(String value) {
    return value == null ? "" : value;
  }

  private static String envOrDefault(String key, String fallback) {
    String value = System.getenv(key);
    return value == null || value.isBlank() ? fallback : value;
  }

  private static String md5(String input) {
    try {
      MessageDigest md = MessageDigest.getInstance("MD5");
      byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
      StringBuilder sb = new StringBuilder();
      for (byte b : digest) {
        sb.append(String.format("%02x", b));
      }
      return sb.toString();
    } catch (NoSuchAlgorithmException e) {
      return "";
    }
  }
}

