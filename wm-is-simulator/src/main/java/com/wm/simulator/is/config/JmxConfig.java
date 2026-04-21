package com.wm.simulator.is.config;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.DependsOn;
import org.springframework.jmx.support.ConnectorServerFactoryBean;
import java.rmi.registry.LocateRegistry;
import java.rmi.registry.Registry;
@Configuration
public class JmxConfig {
    @Bean
    public Registry rmiRegistry() throws Exception {
        return LocateRegistry.createRegistry(9010);
    }
    @Bean
    @DependsOn("rmiRegistry")
    public ConnectorServerFactoryBean connectorServerFactoryBean() throws Exception {
        ConnectorServerFactoryBean bean = new ConnectorServerFactoryBean();
        bean.setServiceUrl("service:jmx:rmi:///jndi/rmi://0.0.0.0:9010/jmxrmi");
        bean.setDaemon(true);
        return bean;
    }
}
