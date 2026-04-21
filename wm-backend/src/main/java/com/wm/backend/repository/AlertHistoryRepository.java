package com.wm.backend.repository;

import com.wm.backend.model.AlertEvent;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AlertHistoryRepository extends JpaRepository<AlertEvent, Long> {

  List<AlertEvent> findTop100ByOrderByReceivedAtDesc();

  List<AlertEvent> findTop50ByOrderByReceivedAtDesc();

  long countBySeverityIgnoreCase(String severity);

  long countByStatusIgnoreCase(String status);

  long countByStatusIgnoreCaseAndReceivedAtGreaterThanEqual(String status, Instant receivedAt);

  Optional<AlertEvent> findFirstByOrderByReceivedAtAsc();

  long countByReceivedAtGreaterThanEqual(Instant since);

  long countBySeverityIgnoreCaseAndReceivedAtGreaterThanEqual(
      String severity, Instant since);

  @Query(
      "select e from AlertEvent e where e.receivedAt >= :since order by e.receivedAt desc")
  List<AlertEvent> findRecent(@Param("since") Instant since, Pageable pageable);
}
