package com.wm.backend.service;

import com.wm.backend.model.MetricEvent;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Tag;
import io.micrometer.core.instrument.Tags;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class MetricService {

  private final MeterRegistry registry;

  /** Dernière valeur connue par série (nom + tags). */
  private final ConcurrentHashMap<String, Double> gaugeValues = new ConcurrentHashMap<>();

  /** Clés pour lesquelles une jauge Micrometer a déjà été enregistrée. */
  private final Set<String> registeredGaugeKeys = ConcurrentHashMap.newKeySet();

  private static String gaugeKey(String name, Tags tags) {
    String tagPart =
        tags.stream()
            .sorted(Comparator.comparing(Tag::getKey).thenComparing(Tag::getValue))
            .map(t -> t.getKey() + "=" + t.getValue())
            .collect(Collectors.joining(","));
    return name + "|" + tagPart;
  }

  public void process(MetricEvent event) {
    try {
      Map<String, String> tagMap = new LinkedHashMap<>();
      if (event.getLabels() != null) {
        tagMap.putAll(event.getLabels());
      }
      tagMap.put(
          "source", event.getSource() != null ? event.getSource() : "unknown");
      tagMap.putIfAbsent("host", "unknown");
      Tags tags = Tags.empty();
      for (var e : tagMap.entrySet()) {
        tags = tags.and(e.getKey(), e.getValue());
      }
      String name = event.getName();
      String key = gaugeKey(name, tags);
      gaugeValues.put(key, event.getValue());

      if (registeredGaugeKeys.add(key)) {
        final String k = key;
        Gauge.builder(name, gaugeValues, m -> m.getOrDefault(k, 0.0))
            .tags(tags)
            .strongReference(true)
            .register(registry);
      }
      log.debug("Metrique enregistree: {} = {}", name, event.getValue());
    } catch (Exception e) {
      log.error("Erreur traitement metrique: {}", e.getMessage());
    }
  }
}
