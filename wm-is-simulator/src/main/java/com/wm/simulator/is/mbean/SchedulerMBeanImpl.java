package com.wm.simulator.is.mbean;

import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ManagedResource(objectName = "com.wm:type=Scheduler,name=default")
public class SchedulerMBeanImpl implements SchedulerMBean {

  private volatile double lastRunEpochMs = System.currentTimeMillis();
  private volatile double lastRunSuccess = 1.0;

  @ManagedAttribute
  @Override
  public double getLastRunEpochMs() {
    return lastRunEpochMs;
  }

  @ManagedAttribute
  @Override
  public double getLastRunSuccess() {
    return lastRunSuccess;
  }

  @Scheduled(fixedDelay = 60000, initialDelay = 30000)
  public void scheduledJob() {
    lastRunEpochMs = System.currentTimeMillis();
    lastRunSuccess = Math.random() < 0.05 ? 0.0 : 1.0;
  }
}
