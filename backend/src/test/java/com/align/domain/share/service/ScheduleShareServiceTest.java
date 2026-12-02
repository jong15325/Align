package com.align.domain.share.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.align.domain.member.service.MemberService;
import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.dto.ScheduleWeekItem;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.share.dto.ScheduleShareItem;
import com.align.domain.share.entity.ScheduleShare;
import com.align.domain.share.repository.ScheduleShareRepository;
import com.align.domain.task.dto.TaskResponse;
import com.align.domain.task.entity.TaskPlacementMode;
import com.align.domain.task.service.TaskService;

@ExtendWith(MockitoExtension.class)
class ScheduleShareServiceTest {

    private static final long MEMBER = 42L;
    private static final LocalDate DAY = LocalDate.of(2026, 11, 28);
    private static final LocalDateTime START = DAY.atTime(23, 30);
    private static final LocalDateTime END = DAY.plusDays(1).atTime(1, 30);
    private static final Instant ISSUED = Instant.parse("2026-11-28T03:00:00.123456Z");

    @Mock private MemberService members;
    @Mock private RoutineOccurrenceService occurrences;
    @Mock private ScheduleService schedules;
    @Mock private TaskService tasks;
    @Mock private ScheduleShareRepository shares;

    private ScheduleShareService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(ISSUED, ZoneOffset.UTC);
        var issuer = new ScheduleShareIssuer(members, schedules, tasks, shares, clock);
        service = new ScheduleShareService(shares, occurrences, issuer, members, clock);
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 7, 30})
    void savesOnlyConfirmedTimesAcrossMidnightAndLooksUpByHash(int days) throws Exception {
        var evening = new ScheduleShareItem(null, START, END);
        var lateTask = new ScheduleShareItem(null, END, null);
        when(schedules.findWeekItems(MEMBER, DAY, DAY)).thenReturn(List.of(
            event(1L, null, "비공개 일정", START, END), event(2L, 20L, "비공개 루틴", START, END),
            event(3L, 30L, "시간 미정 루틴", null, null)));
        when(tasks.findIndependentOnPlanDates(MEMBER, DAY, DAY)).thenReturn(List.of(
            task("4", "늦은 할 일", END), task("5", "시간 미정 할 일", null)));

        var issued = service.create(MEMBER, DAY, false, days, List.of(lateTask, evening, evening));
        assertThat(issued.createdAt()).isEqualTo(ISSUED);
        assertThat(issued.expiresAt()).isEqualTo(ISSUED.plus(days, ChronoUnit.DAYS));
        assertThat(issued.token()).matches("[A-Za-z0-9_-]{43}");
        assertThat(Base64.getUrlDecoder().decode(issued.token())).hasSize(32);
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
            .digest(issued.token().getBytes(StandardCharsets.US_ASCII)));

        var saved = ArgumentCaptor.forClass(ScheduleShare.class);
        var writeOrder = inOrder(occurrences, members, schedules, shares);
        writeOrder.verify(occurrences).ensureRange(MEMBER, DAY, DAY);
        writeOrder.verify(members).lockForScheduleShare(MEMBER);
        writeOrder.verify(schedules).findWeekItems(MEMBER, DAY, DAY);
        writeOrder.verify(shares).save(saved.capture());
        assertThat(saved.getValue()).extracting("tokenHash").isEqualTo(hash);
        assertThat(saved.getValue().publicSnapshot().items()).containsExactly(evening, evening, lateTask);

        var nowUtc = LocalDateTime.ofInstant(ISSUED, ZoneOffset.UTC);
        when(shares.findByTokenHashAndRevokedAtUtcIsNullAndExpiresAtUtcAfter(hash, nowUtc))
            .thenReturn(Optional.of(saved.getValue()));
        assertThat(service.findPublic(issued.token())).contains(saved.getValue().publicSnapshot());
    }

    @Test
    void changedDuplicateCountOrTitleKeepsTheExistingShare() {
        var entry = new ScheduleShareItem("일정", START, END);
        when(schedules.findWeekItems(MEMBER, DAY, DAY)).thenReturn(List.of(event(10L, null, "일정", START, END)));

        assertThatThrownBy(() -> service.create(MEMBER, DAY, true, 7, List.of(entry, entry)))
            .isInstanceOf(ScheduleShareService.PreviewChangedException.class);
        var oldTitle = new ScheduleShareItem("이전 제목", START, END);
        assertThatThrownBy(() -> service.create(MEMBER, DAY, true, 7, List.of(oldTitle)))
            .isInstanceOf(ScheduleShareService.PreviewChangedException.class);
        verifyNoInteractions(shares);
    }

    @Test
    void replacesTokenAndPreviousTitlesOnTheSameOwnerDate() {
        var original = new ScheduleShare(MEMBER, DAY);
        when(shares.findByMemberIdAndPlanDate(MEMBER, DAY)).thenReturn(Optional.of(original));
        when(schedules.findWeekItems(MEMBER, DAY, DAY)).thenReturn(List.of(event(10L, null, "일정", START, END)));
        var entry = new ScheduleShareItem("일정", START, END);
        var first = service.create(MEMBER, DAY, true, 7, List.of(entry));
        assertThat(original.publicSnapshot().items()).containsExactly(entry);

        var hiddenEntry = new ScheduleShareItem(null, START, END);
        var next = service.create(MEMBER, DAY, false, 1, List.of(hiddenEntry));
        assertThat(next.token()).isNotEqualTo(first.token());
        assertThat(original).extracting("tokenHash").isEqualTo(ScheduleShareToken.hash(next.token()));
        assertThat(original.publicSnapshot().items()).containsExactly(hiddenEntry);
        assertThat(original.metadata().showTitles()).isFalse();
    }

    @Test
    void revokeLocksOwnerAndUpdatesOnlyTheSelectedPlanDate() {
        service.revoke(MEMBER, DAY);
        var writeOrder = inOrder(members, shares);
        writeOrder.verify(members).lockForScheduleShare(MEMBER);
        writeOrder.verify(shares).revoke(MEMBER, DAY, LocalDateTime.ofInstant(ISSUED, ZoneOffset.UTC));
        verifyNoInteractions(occurrences, schedules, tasks);
    }

    @Test
    void rejectsOtherExpiryPeriodsAndMissingPreviewBeforeReadingData() {
        assertThatThrownBy(() -> service.create(MEMBER, DAY, false, 8, List.of()))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.create(MEMBER, DAY, false, 7, null))
            .isInstanceOf(IllegalArgumentException.class);
        assertThat(service.findPublic("broken")).isEmpty();
        verifyNoInteractions(occurrences, members, shares, schedules, tasks);
    }

    @Test
    void anonymousMissOnlyChecksStoredShareAtCurrentTime() {
        String token = ScheduleShareToken.generate();
        assertThat(service.findPublic(token)).isEmpty();
        verify(shares).findByTokenHashAndRevokedAtUtcIsNullAndExpiresAtUtcAfter(
            ScheduleShareToken.hash(token), LocalDateTime.ofInstant(ISSUED, ZoneOffset.UTC));
        verify(shares, never()).save(any());
        verifyNoInteractions(occurrences, schedules, tasks, members);
    }

    private static ScheduleWeekItem event(long id, Long routineId, String title, LocalDateTime start, LocalDateTime end) {
        return new ScheduleWeekItem(id, routineId, title, DAY, start, end, null, ScheduleStatus.SCHEDULED);
    }

    private static TaskResponse task(String id, String title, LocalDateTime start) {
        return new TaskResponse("TASK", id, title, start == null ? TaskPlacementMode.DATE_ONLY : TaskPlacementMode.TIMED,
            DAY, start, null, null, DAY, List.of(), List.of(), 0);
    }
}
