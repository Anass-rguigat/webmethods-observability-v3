package com.wm.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import lombok.Data;

@Entity
@Data
public class AlertEvent {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  private String alertname;
  private String severity;
  private String status;
  private String summary;

  @Column(length = 4000)
  private String description;

  @Column(length = 2000)
  private String runbook;

  private Instant startsAt;
  private Instant receivedAt;
  private Instant endsAt;
}
