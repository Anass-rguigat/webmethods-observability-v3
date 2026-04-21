package com.webmethods.backend.analytics;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.DoubleAdder;
import java.util.concurrent.atomic.LongAdder;
import org.springframework.stereotype.Component;

@Component
public class TimeSeriesStore {

  private static final long RETENTION_MINUTES = 24 * 60;
  private final Map<String, BucketValue> store = new ConcurrentHashMap<>();

  public void increment(String service, String metric, Instant time) {
    long minute = minuteBucket(time);
    BucketValue bucket =
        store.computeIfAbsent(key(service, metric, minute), ignored -> new BucketValue(service, metric, minute));
    bucket.sum.add(1.0d);
    bucket.count.increment();
    evictOld(minute);
  }

  public void record(String service, String metric, double value, Instant time) {
    long minute = minuteBucket(time);
    BucketValue bucket =
        store.computeIfAbsent(key(service, metric, minute), ignored -> new BucketValue(service, metric, minute));
    bucket.sum.add(value);
    bucket.count.increment();
    evictOld(minute);
  }

  public List<AnalyticsModels.DataPoint> getTimeSeries(
      String service, String metric, Instant from, Instant to) {
    long fromMinute = minuteBucket(from);
    long toMinute = minuteBucket(to);
    List<AnalyticsModels.DataPoint> points = new ArrayList<>();
    for (long minute = fromMinute; minute <= toMinute; minute++) {
      BucketValue bucket = store.get(key(service, metric, minute));
      double value = bucket == null ? 0.0d : bucket.sum.doubleValue() / Math.max(1L, bucket.count.longValue());
      points.add(new AnalyticsModels.DataPoint(Instant.ofEpochSecond(minute * 60), value));
    }
    return points;
  }

  public long sum(String service, String metric, Instant from, Instant to) {
    long fromMinute = minuteBucket(from);
    long toMinute = minuteBucket(to);
    long total = 0L;
    for (long minute = fromMinute; minute <= toMinute; minute++) {
      BucketValue bucket = store.get(key(service, metric, minute));
      if (bucket != null) {
        total += Math.round(bucket.sum.doubleValue());
      }
    }
    return total;
  }

  public long sumAllServices(String metric, Instant from, Instant to) {
    long fromMinute = minuteBucket(from);
    long toMinute = minuteBucket(to);
    return store.values().stream()
        .filter(v -> metric.equals(v.metric) && v.minute >= fromMinute && v.minute <= toMinute)
        .mapToLong(v -> Math.round(v.sum.doubleValue()))
        .sum();
  }

  private static long minuteBucket(Instant time) {
    Instant ts = time == null ? Instant.now() : time;
    return ts.truncatedTo(ChronoUnit.MINUTES).getEpochSecond() / 60;
  }

  private void evictOld(long currentMinute) {
    long minAllowed = currentMinute - RETENTION_MINUTES;
    store.entrySet().removeIf(e -> e.getValue().minute < minAllowed);
  }

  private static String key(String service, String metric, long minuteBucket) {
    return service + "_" + metric + "_" + minuteBucket;
  }

  private static final class BucketValue {
    private final String service;
    private final String metric;
    private final long minute;
    private final DoubleAdder sum = new DoubleAdder();
    private final LongAdder count = new LongAdder();

    private BucketValue(String service, String metric, long minute) {
      this.service = service;
      this.metric = metric;
      this.minute = minute;
    }
  }
}

