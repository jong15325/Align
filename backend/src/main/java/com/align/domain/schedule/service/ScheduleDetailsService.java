package com.align.domain.schedule.service;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.schedule.dto.ScheduleResponse;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.dto.LinkedTaskResponse;
import com.align.domain.task.service.TaskLinkService;

@Service
public class ScheduleDetailsService {

    private final TagService tags;
    private final TaskLinkService links;

    public ScheduleDetailsService(TagService tags, TaskLinkService links) {
        this.tags = tags;
        this.links = links;
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public ScheduleResponse describe(ScheduleEvent event) {
        return describeAll(event.getMemberId(), List.of(event)).get(event.getId());
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public Map<Long, ScheduleResponse> describeAll(long memberId, Collection<ScheduleEvent> events) {
        if (events.isEmpty()) return Map.of();
        List<Long> ids = events.stream().map(ScheduleEvent::getId).distinct().toList();
        Map<Long, List<TagResponse>> eventTags = tags.findScheduleTags(memberId, events);
        Map<Long, List<LinkedTaskResponse>> linkedTasks = links.linkedTasksByParent(memberId, ids);
        return events.stream().collect(Collectors.toMap(ScheduleEvent::getId,
            event -> ScheduleResponse.from(event, eventTags.getOrDefault(event.getId(), List.of()),
                linkedTasks.getOrDefault(event.getId(), List.of())),
            (first, second) -> first));
    }
}
