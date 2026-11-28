package com.align.domain.schedule.controller;

import static com.align.common.web.PlannerHttpValues.date;
import static com.align.common.web.PlannerHttpValues.dateTime;

import java.time.LocalDate;
import java.time.LocalDateTime;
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

import com.align.domain.schedule.dto.ScheduleCreateRequest;
import com.align.domain.schedule.dto.ScheduleDayResponse;
import com.align.domain.schedule.dto.ScheduleEditRequest;
import com.align.domain.schedule.dto.ScheduleResponse;
import com.align.domain.schedule.dto.ScheduleStatusRequest;
import com.align.domain.schedule.service.ScheduleDetailsService;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.tag.controller.TagRequestValues;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class ScheduleController {

    private final ScheduleService service;
    private final ScheduleDetailsService details;

    public ScheduleController(ScheduleService service, ScheduleDetailsService details) {
        this.service = service;
        this.details = details;
    }

    @GetMapping("/schedules")
    public ScheduleDayResponse getSchedules(@RequestParam("date") String requestDate) {
        LocalDate day = date(requestDate, "조회 날짜");
        List<ScheduleDayResponse.Item> items = service.findByDate(day).stream().map(ScheduleDayResponse.Item::from).toList();
        return new ScheduleDayResponse(day, ScheduleService.TIME_ZONE.getId(), items);
    }

    @GetMapping("/schedules/{id}")
    public ScheduleResponse getSchedule(@PathVariable("id") long id) {
        return details.describe(service.findById(id));
    }

    @PostMapping("/schedules")
    @ResponseStatus(HttpStatus.CREATED)
    public ScheduleResponse create(@Valid @RequestBody ScheduleCreateRequest request) {
        LocalDateTime startsAt = dateTime(request.startsAt(), "시작 시각");
        LocalDateTime endsAt = dateTime(request.endsAt(), "종료 시각");
        LocalDate planDate = date(request.planDate(), "계획 날짜");
        return details.describe(service.create(request.title(), planDate, startsAt, endsAt, request.autoStart(),
            TagRequestValues.ids(request.tagIds())));
    }

    @PatchMapping("/schedules/{id}")
    public ScheduleResponse edit(@PathVariable("id") long id, @Valid @RequestBody ScheduleEditRequest request) {
        LocalDate planDate = date(request.planDate(), "계획 날짜");
        LocalDateTime startsAt = dateTime(request.startsAt(), "시작 시각");
        LocalDateTime endsAt = dateTime(request.endsAt(), "종료 시각");
        return details.describe(service.edit(id, request.title(), planDate, startsAt, endsAt, request.autoStart(),
            request.reselectAutoStart(), request.version(), TagRequestValues.ids(request.tagIds())));
    }

    @PatchMapping("/schedules/{id}/status")
    public ScheduleResponse changeStatus(@PathVariable("id") long id, @Valid @RequestBody ScheduleStatusRequest request) {
        return details.describe(service.changeStatus(id, request.status(), request.version()));
    }

    @DeleteMapping("/schedules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") long id, @RequestParam("version") long version) {
        service.delete(id, version);
    }
}
