package com.wm.simulator.tc;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
@SpringBootApplication
@EnableScheduling
public class TcSimulatorApplication {
    public static void main(String[] args) {
        SpringApplication.run(TcSimulatorApplication.class, args);
    }
}
