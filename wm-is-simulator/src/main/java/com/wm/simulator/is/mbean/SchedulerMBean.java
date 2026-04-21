package com.wm.simulator.is.mbean;

public interface SchedulerMBean {
  /** Horodatage dernière exécution (epoch ms). */
  double getLastRunEpochMs();

  /** 1 = succès, 0 = échec. */
  double getLastRunSuccess();
}
