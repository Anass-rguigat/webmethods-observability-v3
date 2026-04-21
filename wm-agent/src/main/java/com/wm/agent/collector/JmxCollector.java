package com.wm.agent.collector;

import com.wm.agent.config.JmxProperties;
import com.wm.agent.config.JmxProperties.JmxTarget;
import com.wm.agent.exporter.BackendExporter;
import com.wm.agent.model.MetricEvent;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import javax.management.MBeanServerConnection;
import javax.management.ObjectName;
import javax.management.remote.JMXConnector;
import javax.management.remote.JMXConnectorFactory;
import javax.management.remote.JMXServiceURL;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class JmxCollector {

  private final BackendExporter exporter;
  private final JmxProperties jmxProperties;

  @Scheduled(fixedDelay = 15000, initialDelay = 20000)
  public void collectAll() {
    collectIs();
    collectUm();
    collectTc();
  }

  private void collectIs() {
    JmxTarget t = jmxProperties.targetNamed("is");
    if (t == null || t.getHost() == null || t.getHost().isBlank()) {
      log.warn("JMX IS target missing; skip collect");
      return;
    }
    String url = "service:jmx:rmi:///jndi/rmi://" + t.getHost() + ":" + t.getPort() + "/jmxrmi";
    try (JMXConnector conn = JMXConnectorFactory.connect(new JMXServiceURL(url))) {
      MBeanServerConnection mbs = conn.getMBeanServerConnection();
      ObjectName is = new ObjectName(t.getObjectName());
      for (String attr : jmxProperties.isAttributeList()) {
        emitAttr(mbs, is, attr, "wm_is_" + toSnake(attr), "wm-is", t.getHost());
      }
      ObjectName web = new ObjectName("com.wm:type=WebServer");
      emitAttr(mbs, web, "UptimeSeconds", "wm_webserver_uptime_seconds", "wm-is-web", t.getHost());
      emitAttr(mbs, web, "CpuUsagePercent", "wm_webserver_cpu_usage_percent", "wm-is-web", t.getHost());
      emitAttr(mbs, web, "HttpAverageResponseMs", "wm_webserver_http_avg_response_ms", "wm-is-web", t.getHost());

      ObjectName flow = new ObjectName("com.wm:type=FlowService,name=pubDemoProcess");
      emitAttr(mbs, flow, "ServiceUp", "wm_flow_service_up", "wm-is-flow", t.getHost());
      emitAttr(mbs, flow, "LastExecutionDurationMs", "wm_flow_last_execution_duration_ms", "wm-is-flow", t.getHost());
      emitAttr(mbs, flow, "FlowErrorCount", "wm_flow_error_count", "wm-is-flow", t.getHost());

      ObjectName rest = new ObjectName("com.wm:type=RestService");
      emitAttr(mbs, rest, "LastHttpStatusCode", "wm_rest_last_http_status_code", "wm-is-rest", t.getHost());
      emitAttr(mbs, rest, "AvailabilityPercent", "wm_rest_availability_percent", "wm-is-rest", t.getHost());

      ObjectName sched = new ObjectName("com.wm:type=Scheduler,name=default");
      emitAttr(mbs, sched, "LastRunEpochMs", "wm_scheduler_last_run_epoch_ms", "wm-is-sched", t.getHost());
      emitAttr(mbs, sched, "LastRunSuccess", "wm_scheduler_last_run_success", "wm-is-sched", t.getHost());

      log.info("JMX IS collecte avec succes");
    } catch (Exception e) {
      log.warn("JMX IS non disponible: {}", e.getMessage());
    }
  }

  private void collectUm() {
    JmxTarget t = jmxProperties.targetNamed("um");
    if (t == null || t.getHost() == null || t.getHost().isBlank()) {
      log.warn("JMX UM target missing; skip collect");
      return;
    }
    String url = "service:jmx:rmi:///jndi/rmi://" + t.getHost() + ":" + t.getPort() + "/jmxrmi";
    try (JMXConnector conn = JMXConnectorFactory.connect(new JMXServiceURL(url))) {
      MBeanServerConnection mbs = conn.getMBeanServerConnection();
      ObjectName broker = new ObjectName(t.getObjectName());
      for (String attr : jmxProperties.umAttributeList()) {
        emitAttr(mbs, broker, attr, "wm_um_" + toSnake(attr), "wm-um", t.getHost());
      }
      ObjectName web = new ObjectName("com.wm:type=WebServer");
      emitAttr(mbs, web, "UptimeSeconds", "wm_webserver_uptime_seconds", "wm-um-web", t.getHost());
      emitAttr(mbs, web, "CpuUsagePercent", "wm_webserver_cpu_usage_percent", "wm-um-web", t.getHost());
      emitAttr(mbs, web, "HttpAverageResponseMs", "wm_webserver_http_avg_response_ms", "wm-um-web", t.getHost());
      log.info("JMX UM collecte avec succes");
    } catch (Exception e) {
      log.warn("JMX UM non disponible: {}", e.getMessage());
    }
  }

  private void collectTc() {
    JmxTarget t = jmxProperties.targetNamed("tc");
    if (t == null || t.getHost() == null || t.getHost().isBlank()) {
      log.warn("JMX TC target missing; skip collect");
      return;
    }
    String url = "service:jmx:rmi:///jndi/rmi://" + t.getHost() + ":" + t.getPort() + "/jmxrmi";
    try (JMXConnector conn = JMXConnectorFactory.connect(new JMXServiceURL(url))) {
      MBeanServerConnection mbs = conn.getMBeanServerConnection();
      ObjectName cluster = new ObjectName(t.getObjectName());
      for (String attr : jmxProperties.tcAttributeList()) {
        emitAttr(mbs, cluster, attr, "wm_tc_" + toSnake(attr), "wm-tc", t.getHost());
      }
      ObjectName web = new ObjectName("com.wm:type=WebServer");
      emitAttr(mbs, web, "UptimeSeconds", "wm_webserver_uptime_seconds", "wm-tc-web", t.getHost());
      emitAttr(mbs, web, "CpuUsagePercent", "wm_webserver_cpu_usage_percent", "wm-tc-web", t.getHost());
      emitAttr(mbs, web, "HttpAverageResponseMs", "wm_webserver_http_avg_response_ms", "wm-tc-web", t.getHost());
      log.info("JMX TC collecte avec succes");
    } catch (Exception e) {
      log.warn("JMX TC non disponible: {}", e.getMessage());
    }
  }

  private void emitAttr(
      MBeanServerConnection mbs,
      ObjectName on,
      String attr,
      String metricName,
      String source,
      String host) {
    try {
      Object val = mbs.getAttribute(on, attr);
      if (val instanceof Number n) {
        exporter.sendMetric(
            MetricEvent.builder()
                .name(metricName)
                .value(n.doubleValue())
                .source(source)
                .labels(Map.of("host", host))
                .timestamp(Instant.now())
                .build());
      }
    } catch (Exception e) {
      log.trace("JMX attr {}.{}: {}", on, attr, e.getMessage());
    }
  }

  private String toSnake(String s) {
    return s.replaceAll("([A-Z])", "_$1").toLowerCase().replaceFirst("^_", "");
  }
}
