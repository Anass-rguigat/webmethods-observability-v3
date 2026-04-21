package com.wm.simulator.is;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
@SpringBootApplication
@EnableScheduling
public class IsSimulatorApplication {
    public static void main(String[] args) {
        SpringApplication.run(IsSimulatorApplication.class, args);
    }
}
