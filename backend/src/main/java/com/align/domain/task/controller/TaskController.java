package com.align.domain.task.controller;

import static com.align.common.web.PlannerHttpValues.booleanValue;
import static com.align.common.web.PlannerHttpValues.date;
import static com.align.common.web.PlannerHttpValues.strictMinuteDateTime;
import static com.align.common.web.PlannerHttpValues.text;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.tag.controller.TagRequestValues;
import com.align.domain.task.dto.TaskCompletionRequest;
import com.align.domain.task.dto.TaskCreateRequest;
import com.align.domain.task.dto.TaskEditRequest;
import com.align.domain.task.dto.TaskParentRequest;
import com.align.domain.task.dto.TaskPlacementRequest;
import com.align.domain.task.dto.TaskResponse;
import com.align.domain.task.service.TaskService;
import com.align.domain.task.service.TaskService.FallbackLink;
import com.align.domain.task.service.TaskService.TaskValidationException;
import com.align.infra.security.MemberPrincipal;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService service;

    public TaskController(TaskService service) {
        this.service = service;
    }

    @GetMapping
    public List<TaskResponse> findTasks(@AuthenticationPrincipal MemberPrincipal principal,
                                        @RequestParam(name = "completed", required = false) String completed,
                                        @RequestParam(name = "tagId", required = false) String tagId) {
        Boolean filter = StringUtils.hasLength(completed) ? booleanValue(completed, "완료 여부") : null;
        return service.findByCompletion(principal.memberId(), filter, TagRequestValues.id(tagId));
    }

    @GetMapping("/{id}")
    public TaskResponse findTask(@AuthenticationPrincipal MemberPrincipal principal, @PathVariable("id") long id) {
        return service.findById(principal.memberId(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse create(@AuthenticationPrincipal MemberPrincipal principal,
                               @RequestBody TaskCreateRequest request) {
        return service.create(principal.memberId(), text(request.title(), "할 일 제목"), date(request.planDate(), "계획 날짜"),
            strictMinuteDateTime(request.startsAt(), "시작 시각"), strictMinuteDateTime(request.endsAt(), "종료 시각"),
            TagRequestValues.ids(request.tagIds()));
    }

    @PatchMapping("/{id}")
    public TaskResponse edit(@AuthenticationPrincipal MemberPrincipal principal,
                             @PathVariable("id") long id,
                             @Valid @RequestBody TaskEditRequest request) {
        return service.edit(principal.memberId(), id, text(request.title(), "할 일 제목"), TagRequestValues.ids(request.tagIds()), request.version());
    }

    @PatchMapping("/{id}/completion")
    public TaskResponse changeCompletion(@AuthenticationPrincipal MemberPrincipal principal,
                                         @PathVariable("id") long id,
                                         @Valid @RequestBody TaskCompletionRequest request) {
        return service.changeCompletion(principal.memberId(), id, request.completed(), request.version());
    }

    @PutMapping("/{id}/placement")
    public TaskResponse changePlacement(@AuthenticationPrincipal MemberPrincipal principal,
                                        @PathVariable("id") long id,
                                        @Valid @RequestBody TaskPlacementRequest request) {
        TaskParentRequest fallback = request.fallbackLink();
        return service.changePlacement(principal.memberId(), id, request.placementMode(), date(request.planDate(), "계획 날짜"),
            strictMinuteDateTime(request.startsAt(), "시작 시각"), strictMinuteDateTime(request.endsAt(), "종료 시각"),
            request.version(), text(request.title(), "할 일 제목"), TagRequestValues.ids(request.tagIds()), parentVersions(request.links()),
            fallback == null ? null : new FallbackLink(parentId(fallback), fallback.version()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal MemberPrincipal principal,
                       @PathVariable("id") long id,
                       @RequestParam(name = "version", required = false) Long version) {
        if (version == null || version < 0) {
            throw new TaskValidationException("할 일 버전은 0 이상이어야 합니다.");
        }
        service.delete(principal.memberId(), id, version);
    }

    private static Map<Long, Long> parentVersions(List<TaskParentRequest> links) {
        if (links == null) {
            return Map.of();
        }
        Map<Long, Long> versions = new LinkedHashMap<>();
        for (TaskParentRequest link : links) {
            if (versions.putIfAbsent(parentId(link), link.version()) != null) {
                throw new TaskValidationException("같은 일정을 두 번 연결할 수 없습니다.");
            }
        }
        return versions;
    }

    private static long parentId(TaskParentRequest link) {
        try {
            return Long.parseLong(link.id());
        } catch (NumberFormatException exception) {
            throw new TaskValidationException("연결 일정 ID는 양의 정수여야 합니다.");
        }
    }
}
