package com.wm.simulator.is.mbean;

import org.springframework.jmx.export.annotation.ManagedAttribute;
import org.springframework.jmx.export.annotation.ManagedResource;
import org.springframework.stereotype.Component;

@Component
@ManagedResource(objectName = "com.wm:type=RestService")
public class RestServiceMBeanImpl implements RestServiceMBean {

  private volatile double lastHttpStatusCode = 200.0;
  private volatile double availabilityPercent = 100.0;

  @ManagedAttribute
  @Override
  public double getLastHttpStatusCode() {
    return lastHttpStatusCode;
  }

  @ManagedAttribute
  @Override
  public double getAvailabilityPercent() {
    return availabilityPercent;
  }

  public void recordHttp(int statusCode) {
    lastHttpStatusCode = statusCode;
    availabilityPercent = statusCode >= 200 && statusCode < 300 ? 100.0 : 0.0;
  }
}
