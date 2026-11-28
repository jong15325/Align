package com.align.domain.schedule.service;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class ScheduleClockConfiguration {

    @Bean
    Clock scheduleClock() {
        return Clock.systemUTC();
    }
}
