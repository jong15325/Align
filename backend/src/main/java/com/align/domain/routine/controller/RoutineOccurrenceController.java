package com.align.domain.routine.controller;

import static com.align.common.web.PlannerHttpValues.date;
import static com.align.common.web.PlannerHttpValues.dateTime;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.routine.dto.RoutineRequests.ApplyForwardRequest;
import com.align.domain.routine.dto.RoutineRequests.OccurrenceEditRequest;
import com.align.domain.routine.dto.RoutineResponse;
import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.dto.ScheduleResponse;
import com.align.domain.schedule.dto.ScheduleStatusRequest;
import com.align.domain.schedule.service.ScheduleDetailsService;
import com.align.domain.tag.controller.TagRequestValues;
import com.align.infra.security.MemberPrincipal;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/occurrences")
public class RoutineOccurrenceController {

    private final RoutineOccurrenceService occurrences;
    private final ScheduleDetailsService details;

    public RoutineOccurrenceController(RoutineOccurrenceService occurrences, ScheduleDetailsService details) {
        this.occurrences = occurrences;
        this.details = details;
    }

    @GetMapping("/{id}")
    public ScheduleResponse getOccurrence(@AuthenticationPrincipal MemberPrincipal principal,
                                          @PathVariable("id") long id) {
        return details.describe(occurrences.findById(principal.memberId(), id));
    }

    @PatchMapping("/{id}")
    public ScheduleResponse edit(@AuthenticationPrincipal MemberPrincipal principal,
                                 @PathVariable("id") long id,
                                 @Valid @RequestBody OccurrenceEditRequest request) {
        return details.describe(occurrences.edit(principal.memberId(), id, request.title(), date(request.planDate(), "계획 날짜"),
            dateTime(request.startsAt(), "시작 시각"), dateTime(request.endsAt(), "종료 시각"), request.autoStart(),
            request.reselectAutoStart(), request.version(), TagRequestValues.ids(request.tagIds())));
    }

    @PatchMapping("/{id}/status")
    public ScheduleResponse changeStatus(@AuthenticationPrincipal MemberPrincipal principal,
                                         @PathVariable("id") long id,
                                         @Valid @RequestBody ScheduleStatusRequest request) {
        return details.describe(occurrences.changeStatus(principal.memberId(), id, request.status(), request.version()));
    }

    @PostMapping("/{id}/apply-forward")
    public RoutineResponse applyForward(@AuthenticationPrincipal MemberPrincipal principal,
                                        @PathVariable("id") long id,
                                        @Valid @RequestBody ApplyForwardRequest request) {
        return occurrences.applyForward(principal.memberId(), id, request.version(), request.routineVersion(), request.ruleInput());
    }
}
