package com.wm.simulator.um.mbean;

import com.sun.management.OperatingSystemMXBean;
import java.lang.management.ManagementFactory;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.stereotype.Component;

/** Métriques JVM / HTTP du conteneur UM (équivalent supervision Web/App Server). */
@Component
@ManagedResource(objectName = "com.wm:type=WebServer")
public class WebServerMBeanImpl {

  private final AtomicLong httpSumMs = new AtomicLong(0);
  private final AtomicLong httpCount = new AtomicLong(0);

  @ManagedAttribute
  public long getUptimeSeconds() {
    return ManagementFactory.getRuntimeMXBean().getUptime() / 1000;
  }

  @ManagedAttribute
  public double getCpuUsagePercent() {
    try {
      OperatingSystemMXBean os =
          ManagementFactory.getPlatformMXBean(OperatingSystemMXBean.class);
      double c = os.getProcessCpuLoad();
      return c >= 0 ? c * 100.0 : 0.0;
    } catch (Exception e) {
      return 0.0;
    }
  }

  @ManagedAttribute
  public double getHttpAverageResponseMs() {
    long n = httpCount.get();
    return n == 0 ? 0.0 : (double) httpSumMs.get() / n;
  }

  public void recordHttpRequest(long durationMs) {
    httpSumMs.addAndGet(durationMs);
    httpCount.incrementAndGet();
    if (httpCount.get() > 10_000) {
      httpSumMs.set(0);
      httpCount.set(0);
    }
  }
}
