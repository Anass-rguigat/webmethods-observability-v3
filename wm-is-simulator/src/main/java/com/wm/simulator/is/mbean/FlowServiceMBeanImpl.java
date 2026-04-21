package com.wm.simulator.is.mbean;

import java.util.concurrent.atomic.AtomicLong;
import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.stereotype.Component;

@Component
@ManagedResource(objectName = "com.wm:type=FlowService,name=pubDemoProcess")
public class FlowServiceMBeanImpl implements FlowServiceMBean {

  private volatile double serviceUp = 1.0;
  private volatile double lastExecutionDurationMs = 0.0;
  private final AtomicLong flowErrorCount = new AtomicLong(0);

  @ManagedAttribute
  @Override
  public double getServiceUp() {
    return serviceUp;
  }

  @ManagedAttribute
  @Override
  public double getLastExecutionDurationMs() {
    return lastExecutionDurationMs;
  }

  @ManagedAttribute
  @Override
  public double getFlowErrorCount() {
    return flowErrorCount.get();
  }

  public void recordInvocation(long durationMs, boolean error) {
    lastExecutionDurationMs = durationMs;
    if (error) {
      flowErrorCount.incrementAndGet();
      serviceUp = Math.random() < 0.02 ? 0.0 : 1.0;
    } else {
      serviceUp = 1.0;
    }
  }
}
