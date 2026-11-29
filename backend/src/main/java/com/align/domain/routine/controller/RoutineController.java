package com.align.domain.routine.controller;

import static com.align.common.web.PlannerHttpValues.date;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.routine.dto.RoutineRequests.ActionRequest;
import com.align.domain.routine.dto.RoutineRequests.CreateRequest;
import com.align.domain.routine.dto.RoutineRequests.RuleEditRequest;
import com.align.domain.routine.dto.RoutineResponse;
import com.align.domain.routine.service.RoutineService;
import com.align.domain.routine.service.RoutineService.RoutineValidationException;
import com.align.domain.tag.controller.TagRequestValues;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/routines")
public class RoutineController {

    private final RoutineService routines;

    public RoutineController(RoutineService routines) {
        this.routines = routines;
    }

    @GetMapping
    public List<RoutineResponse> getRoutines(@RequestParam(value = "tagId", required = false) String tagId) {
        return routines.findAll(TagRequestValues.id(tagId));
    }

    @GetMapping("/{id}")
    public RoutineResponse getRoutine(@PathVariable("id") long id,
                                      @RequestParam(value = "date", required = false) String ruleDate) {
        return routines.findById(id, date(ruleDate, "조회 날짜"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoutineResponse create(@Valid @RequestBody CreateRequest request) {
        return routines.create(date(request.startsOn(), "루틴 시작 날짜"), request.ruleInput());
    }

    @PatchMapping("/{id}")
    public RoutineResponse changeRule(@PathVariable("id") long id, @Valid @RequestBody RuleEditRequest request) {
        return routines.changeRule(id, date(request.effectiveFrom(), "적용 날짜"), request.version(), request.ruleInput());
    }

    @PostMapping("/{id}/pause")
    public RoutineResponse pause(@PathVariable("id") long id, @Valid @RequestBody ActionRequest request) {
        return routines.pause(id, date(request.effectiveDate(), "일시정지 시작 날짜"), request.version());
    }

    @PostMapping("/{id}/resume")
    public RoutineResponse resume(@PathVariable("id") long id, @Valid @RequestBody ActionRequest request) {
        return routines.resume(id, date(request.effectiveDate(), "재개 날짜"), request.version());
    }

    @PostMapping("/{id}/end")
    public RoutineResponse end(@PathVariable("id") long id, @Valid @RequestBody ActionRequest request) {
        return routines.end(id, date(request.effectiveDate(), "종료 날짜"), request.version());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") long id, @RequestParam(name = "version", required = false) Long version) {
        if (version == null || version < 0) {
            throw new RoutineValidationException("루틴 버전은 0 이상이어야 합니다.");
        }
        routines.delete(id, version);
    }
}
