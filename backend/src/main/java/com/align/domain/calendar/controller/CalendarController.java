package com.align.domain.calendar.controller;

import static com.align.common.web.PlannerHttpValues.date;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.calendar.dto.CalendarTodayResponse;
import com.align.domain.calendar.dto.CalendarWeekResponse;
import com.align.domain.calendar.service.CalendarQueryService;
import com.align.domain.task.dto.TaskParentResponse;
import com.align.infra.security.MemberPrincipal;

@RestController
@RequestMapping("/api")
public class CalendarController {

    private final CalendarQueryService calendar;

    public CalendarController(CalendarQueryService calendar) {
        this.calendar = calendar;
    }

    @GetMapping("/today")
    public CalendarTodayResponse getToday(@AuthenticationPrincipal MemberPrincipal principal,
                                          @RequestParam("date") String requestDate) {
        return calendar.findToday(principal.memberId(), date(requestDate, "조회 날짜"));
    }

    @GetMapping("/weeks")
    public CalendarWeekResponse getWeek(@AuthenticationPrincipal MemberPrincipal principal,
                                        @RequestParam("startDate") String startDate) {
        return calendar.findWeek(principal.memberId(), date(startDate, "주 시작 날짜"));
    }

    @GetMapping("/occurrences")
    public List<TaskParentResponse> candidates(@AuthenticationPrincipal MemberPrincipal principal,
                                               @RequestParam("planDate") String planDate) {
        return calendar.findLinkCandidates(principal.memberId(), date(planDate, "계획 날짜"));
    }
}
