package com.wm.backend.service;
import com.wm.backend.model.TraceEvent;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
@Service
@Slf4j
public class TraceService {
    public void process(TraceEvent event) {
        log.info("Trace recue: traceId={} spanId={} service={} duration={}ms status={}",
            event.getTraceId(), event.getSpanId(),
            event.getService(), event.getDurationMs(), event.getStatus());
    }
}
