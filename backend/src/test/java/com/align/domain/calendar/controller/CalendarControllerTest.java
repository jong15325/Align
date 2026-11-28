package com.align.domain.calendar.controller;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.align.domain.calendar.service.CalendarQueryService;
import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.schedule.service.ScheduleDetailsService;
import com.align.domain.task.service.TaskService;

@ExtendWith(MockitoExtension.class)
class CalendarControllerTest {

    @Mock
    private ScheduleService schedules;

    @Mock
    private TaskService tasks;

    @Mock
    private RoutineOccurrenceService occurrences;

    @Mock
    private ScheduleDetailsService details;

    @Test
    void weekRequiresAnIsoMondayAndARepresentableWeek() throws Exception {
        MockMvc mvc = mvc();

        mvc.perform(get("/api/weeks").param("startDate", "2026-12-29"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.message").value("주 시작 날짜는 월요일이어야 합니다."));
        mvc.perform(get("/api/weeks").param("startDate", "2026-12-7"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("주 시작 날짜를 YYYY-MM-DD 형식으로 입력하세요."));
        mvc.perform(get("/api/weeks").param("startDate", "9999-12-27"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("조회할 7일이 지원 날짜 범위에 있어야 합니다."));
        mvc.perform(get("/api/weeks"))
            .andExpect(status().isBadRequest());

        verifyNoInteractions(schedules, tasks, occurrences);
    }

    @Test
    void weekAcceptsAMonday() throws Exception {
        mvc().perform(get("/api/weeks").param("startDate", "2026-12-28"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.days.length()").value(7));
    }

    @Test
    void todayKeepsTheInvalidDateResponse() throws Exception {
        mvc().perform(get("/api/today").param("date", "2026-02-29"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("조회 날짜를 YYYY-MM-DD 형식으로 입력하세요."))
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        verifyNoInteractions(schedules, tasks, occurrences);
    }

    private MockMvc mvc() {
        Clock clock = Clock.fixed(Instant.parse("2026-12-28T00:00:00Z"), ZoneOffset.UTC);
        CalendarQueryService calendar = new CalendarQueryService(schedules, tasks, occurrences, clock, details);
        return MockMvcBuilders.standaloneSetup(new CalendarController(calendar))
            .setControllerAdvice(new CalendarErrorHandler()).build();
    }
}
