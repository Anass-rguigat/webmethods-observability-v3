package com.wm.simulator.is.mbean;

public interface RestServiceMBean {
  /** Dernière réponse HTTP (200, 500, …). */
  double getLastHttpStatusCode();

  /** Disponibilité estimée 0–100 %. */
  double getAvailabilityPercent();
}
