package com.wm.simulator.is.mbean;

public interface FlowServiceMBean {
  /** 1 = UP, 0 = DOWN */
  double getServiceUp();

  double getLastExecutionDurationMs();

  double getFlowErrorCount();
}
