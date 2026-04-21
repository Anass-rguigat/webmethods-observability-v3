package com.wm.simulator.is.mbean;

public interface WebServerMBean {
  long getUptimeSeconds();

  double getCpuUsagePercent();

  /** Temps de réponse HTTP moyen (ms) sur les dernières requêtes. */
  double getHttpAverageResponseMs();
}
