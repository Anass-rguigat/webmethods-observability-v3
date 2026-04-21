package com.wm.simulator.um;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
@SpringBootApplication
@EnableScheduling
public class UmSimulatorApplication {
    public static void main(String[] args) {
        SpringApplication.run(UmSimulatorApplication.class, args);
    }
}
