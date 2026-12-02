package com.align.domain.share.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.member.service.MemberService;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.share.dto.ScheduleShareCreatedResponse;
import com.align.domain.share.dto.ScheduleShareItem;
import com.align.domain.share.entity.ScheduleShare;
import com.align.domain.share.repository.ScheduleShareRepository;
import com.align.domain.task.service.TaskService;

@Service
class ScheduleShareIssuer {

    private static final Comparator<ScheduleShareItem> ITEM_ORDER = Comparator.comparing(ScheduleShareItem::startsAt)
        .thenComparing(ScheduleShareItem::endsAt, Comparator.nullsFirst(Comparator.naturalOrder()))
        .thenComparing(ScheduleShareItem::title, Comparator.nullsFirst(Comparator.naturalOrder()));

    private final MemberService members;
    private final ScheduleService schedules;
    private final TaskService tasks;
    private final ScheduleShareRepository shares;
    private final Clock clock;

    ScheduleShareIssuer(MemberService members, ScheduleService schedules, TaskService tasks,
                        ScheduleShareRepository shares, Clock clock) {
        this.members = members;
        this.schedules = schedules;
        this.tasks = tasks;
        this.shares = shares;
        this.clock = clock;
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public ScheduleShareCreatedResponse issue(long memberId, LocalDate planDate, boolean showTitles, int expiresInDays,
                                             List<ScheduleShareItem> preview) {
        members.lockForScheduleShare(memberId);
        Stream<ScheduleShareItem> events = schedules.findWeekItems(memberId, planDate, planDate).stream()
            .filter(event -> event.startsAt() != null)
            .map(event -> new ScheduleShareItem(showTitles ? event.title() : null, event.startsAt(), event.endsAt()));
        Stream<ScheduleShareItem> independentTasks = tasks.findIndependentOnPlanDates(memberId, planDate, planDate).stream()
            .filter(task -> task.startsAt() != null)
            .map(task -> new ScheduleShareItem(showTitles ? task.title() : null, task.startsAt(), task.endsAt()));
        List<ScheduleShareItem> current = Stream.concat(events, independentTasks).sorted(ITEM_ORDER).toList();
        if (!current.equals(preview.stream().sorted(ITEM_ORDER).toList())) {
            throw new ScheduleShareService.PreviewChangedException();
        }

        // The checked preview preserves the displayed order of entries that begin at the same time.
        List<ScheduleShareItem> snapshot = preview.stream().sorted(Comparator.comparing(ScheduleShareItem::startsAt)).toList();
        String token = ScheduleShareToken.generate();
        LocalDateTime now = LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
        LocalDateTime expiresAt = now.plusDays(expiresInDays);
        ScheduleShare share = shares.findByMemberIdAndPlanDate(memberId, planDate)
            .orElseGet(() -> new ScheduleShare(memberId, planDate));
        share.issue(ScheduleShareToken.hash(token), now, expiresAt, showTitles, snapshot);
        shares.save(share);
        return new ScheduleShareCreatedResponse(planDate, now.toInstant(ZoneOffset.UTC), expiresAt.toInstant(ZoneOffset.UTC),
            showTitles, token);
    }
}
