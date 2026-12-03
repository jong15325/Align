package com.align.domain.task.controller;

import static com.align.support.PlannerMemberTestConfiguration.MEMBER_ID;
import static com.align.domain.task.entity.TaskPlacementMode.DATE_ONLY;
import static com.align.domain.task.entity.TaskPlacementMode.LINKED;
import static com.align.domain.task.entity.TaskPlacementMode.TIMED;
import static com.align.domain.task.entity.TaskPlacementMode.UNDATED;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import com.align.domain.routine.repository.RoutineRepository;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.entity.Task;
import com.align.domain.task.repository.TaskLinkRepository;
import com.align.domain.task.repository.TaskQueryRepository;
import com.align.domain.task.repository.TaskRepository;
import com.align.domain.task.service.TaskLinkService;
import com.align.domain.task.service.TaskService;

import com.align.infra.security.MemberPrincipal;
import com.align.support.PlannerMemberTestConfiguration;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@WebMvcTest(TaskController.class)
@Import({PlannerMemberTestConfiguration.class, TaskService.class, TaskLinkService.class})
class TaskControllerTest {

    private static final LocalDate PLAN_DATE = LocalDate.of(2026, 12, 31);

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private TaskRepository repository;

    @MockitoBean
    private TaskQueryRepository queries;

    @MockitoBean
    private Clock clock;

    @MockitoBean
    private TaskLinkRepository links;

    @MockitoBean
    private ScheduleRepository schedules;

    @MockitoBean
    private RoutineRepository routines;

    @MockitoBean
    private TagService tags;

    @MockitoBean
    private EntityManager entityManager;

    @Autowired
    private TaskLinkService taskLinks;

    @Test
    void quickAddCreatesAnUndatedTaskWithTheExactResponseShape() throws Exception {
        stubTaskCreation();

        mvc.perform(post("/api/tasks").contentType(APPLICATION_JSON).content("""
                {"title":"  장보기  "}
                """))
            .andExpect(status().isCreated())
            .andExpect(content().json("""
                {"kind":"TASK","id":"9","title":"장보기","placementMode":"UNDATED","planDate":null,
                 "startsAt":null,"endsAt":null,"completedAt":null,"displayPlanDate":null,"links":[],"tags":[],"version":0}
                """, JsonCompareMode.STRICT));
    }

    @Test
    void createCanSaveATimedTaskAcrossMidnightWithItsTags() throws Exception {
        stubTaskCreation();
        when(tags.findTaskTags(MEMBER_ID, List.of(9L)))
            .thenReturn(Map.of(9L, List.of(new TagResponse("17", "업무", "blue", 1L))));

        mvc.perform(post("/api/tasks").contentType(APPLICATION_JSON).content("""
                {"title":"당직 정리","planDate":"2026-12-31","startsAt":"2026-12-31T23:30",
                 "endsAt":"2027-01-01T01:30","tagIds":["17"]}
                """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.placementMode").value("TIMED"))
            .andExpect(jsonPath("$.planDate").value("2026-12-31"))
            .andExpect(jsonPath("$.startsAt").value("2026-12-31T23:30"))
            .andExpect(jsonPath("$.endsAt").value("2027-01-01T01:30"))
            .andExpect(jsonPath("$.tags[0].id").value("17"))
            .andExpect(jsonPath("$.tags[0].color").value("blue"));

        var order = inOrder(repository, tags);
        order.verify(repository).saveAndFlush(any(Task.class));
        order.verify(tags).replaceTaskTags(MEMBER_ID, 9L, List.of(17L));
    }

    @Test
    void createWithOnlyAPlanDateSavesADateOnlyTask() throws Exception {
        stubTaskCreation();

        mvc.perform(post("/api/tasks").contentType(APPLICATION_JSON).content("""
                {"title":"장보기","planDate":"2026-12-31"}
                """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.placementMode").value("DATE_ONLY"))
            .andExpect(jsonPath("$.planDate").value("2026-12-31"))
            .andExpect(jsonPath("$.startsAt").value(nullValue()))
            .andExpect(jsonPath("$.endsAt").value(nullValue()));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        """
        {"title":"장보기","planDate":"2026-12-31","endsAt":"2026-12-31T22:00"}
        """,
        """
        {"title":"장보기","startsAt":"2026-12-31T21:00","endsAt":"2026-12-31T22:00"}
        """,
        """
        {"title":"장보기","planDate":"2026-12-31","startsAt":"2026-12-31T21:00","endsAt":"2026-12-31T20:00"}
        """
    })
    void invalidCreatePlacementDoesNotSaveAnyTask(String request) throws Exception {
        mvc.perform(post("/api/tasks").contentType(APPLICATION_JSON).content(request))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        verify(repository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    void defaultAndCompletedListsUseSeparateQueries() throws Exception {
        Task incomplete = task(9L, 0L);
        Task completed = task(10L, 1L);
        completed.place(TIMED, PLAN_DATE, PLAN_DATE.atTime(8, 0), PLAN_DATE.atTime(9, 0));
        completed.changeCompletion(true, PLAN_DATE.atStartOfDay());
        when(queries.findByCompletion(MEMBER_ID, false, null)).thenReturn(List.of(incomplete));
        when(queries.findByCompletion(MEMBER_ID, true, null)).thenReturn(List.of(completed));

        mvc.perform(get("/api/tasks"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value("9"));
        mvc.perform(get("/api/tasks").param("completed", ""))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value("9"));
        mvc.perform(get("/api/tasks").param("completed", "true"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value("10"))
            .andExpect(jsonPath("$[0].endsAt").value("2026-12-31T09:00"));
        mvc.perform(get("/api/tasks").param("completed", "1"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.message").value("완료 여부는 true 또는 false로 입력하세요."));
    }

    @Test
    void placementCanRenameAndCrossTheYearWhileKeepingThePlanDateAndCompletion() throws Exception {
        Task task = task(9L, 2L);
        task.changeCompletion(true, PLAN_DATE.atTime(10, 0));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"TIMED","planDate":"2026-12-31","startsAt":"2027-01-01T01:30",
                 "endsAt":"2027-01-01T02:00","title":"  당직 정리  ","version":2}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("당직 정리"))
            .andExpect(jsonPath("$.planDate").value("2026-12-31"))
            .andExpect(jsonPath("$.displayPlanDate").value("2026-12-31"))
            .andExpect(jsonPath("$.startsAt").value("2027-01-01T01:30"))
            .andExpect(jsonPath("$.endsAt").value("2027-01-01T02:00"))
            .andExpect(jsonPath("$.completedAt").value("2026-12-31T10:00:00Z"));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","planDate":"2027-01-01","startsAt":null,"version":2}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("당직 정리"))
            .andExpect(jsonPath("$.placementMode").value("DATE_ONLY"))
            .andExpect(jsonPath("$.startsAt").value(nullValue()))
            .andExpect(jsonPath("$.endsAt").value(nullValue()))
            .andExpect(jsonPath("$.completedAt").value("2026-12-31T10:00:00Z"));
    }

    @Test
    void repeatedCompletionRetainsTheFirstCompletionAndUndoKeepsPlacement() throws Exception {
        Task task = task(9L, 2L);
        task.place(TIMED, PLAN_DATE, PLAN_DATE.atTime(20, 0), null);
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));
        when(clock.instant()).thenReturn(Instant.parse("2026-12-31T11:00:00.123456789Z"),
            Instant.parse("2026-12-31T12:00:00Z"));

        String completion = """
            {"completed":true,"version":2}
            """;
        mvc.perform(patch("/api/tasks/9/completion").contentType(APPLICATION_JSON).content(completion))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.completedAt").value("2026-12-31T11:00:00.123456Z"));
        mvc.perform(patch("/api/tasks/9/completion").contentType(APPLICATION_JSON).content(completion))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.completedAt").value("2026-12-31T11:00:00.123456Z"));
        mvc.perform(patch("/api/tasks/9/completion").contentType(APPLICATION_JSON).content("""
                {"completed":false,"version":2}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.completedAt").value(nullValue()))
            .andExpect(jsonPath("$.startsAt").value("2026-12-31T20:00"));
    }

    @Test
    void titleEditAndDetailKeepTheSamePlacementAndCompletion() throws Exception {
        Task task = task(9L, 2L);
        task.place(TIMED, PLAN_DATE, PLAN_DATE.atTime(20, 0), PLAN_DATE.atTime(21, 0));
        task.changeCompletion(true, PLAN_DATE.atTime(12, 0));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));
        when(repository.findByMemberIdAndIdAndDeletedAtUtcIsNull(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(patch("/api/tasks/9").contentType(APPLICATION_JSON).content("""
                {"title":"새 제목","version":2}
                """))
            .andExpect(status().isOk());
        mvc.perform(get("/api/tasks/9"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("새 제목"))
            .andExpect(jsonPath("$.startsAt").value("2026-12-31T20:00"))
            .andExpect(jsonPath("$.endsAt").value("2026-12-31T21:00"))
            .andExpect(jsonPath("$.completedAt").value("2026-12-31T12:00:00Z"));
    }

    @Test
    void linkedPlacementLocksRoutinesParentsAndTaskBeforeRecheckingAndSaving() throws Exception {
        Task task = task(9L, 2L);
        task.place(TIMED, PLAN_DATE, PLAN_DATE.atTime(9, 30), PLAN_DATE.atTime(10, 0));
        ScheduleEvent earlier = parent(11L, 30L, PLAN_DATE, 3L);
        ScheduleEvent later = parent(12L, 20L, PLAN_DATE.plusDays(1), 4L);
        when(schedules.findRoutineIdOfOccurrence(MEMBER_ID, 11L)).thenReturn(Optional.of(30L));
        when(schedules.findRoutineIdOfOccurrence(MEMBER_ID, 12L)).thenReturn(Optional.of(20L));
        when(schedules.findForUpdate(MEMBER_ID, 11L)).thenReturn(Optional.of(earlier));
        when(schedules.findForUpdate(MEMBER_ID, 12L)).thenReturn(Optional.of(later));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));
        when(links.findVisibleParents(MEMBER_ID, List.of(9L))).thenReturn(Map.of(9L, List.of(earlier, later)));
        when(clock.instant()).thenReturn(Instant.parse("2026-12-30T20:00:00Z"));
        when(tags.replaceTaskTags(MEMBER_ID, 9L, List.of(17L))).thenReturn(true);
        when(tags.findTaskTags(MEMBER_ID, List.of(9L)))
            .thenReturn(Map.of(9L, List.of(new TagResponse("17", "업무", "blue", 1L))));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"LINKED","title":"연결된 할 일","version":2,"tagIds":["17"],
                 "links":[{"id":"12","version":4},{"id":"11","version":3}]}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.placementMode").value("LINKED"))
            .andExpect(jsonPath("$.planDate").value(nullValue()))
            .andExpect(jsonPath("$.startsAt").value(nullValue()))
            .andExpect(jsonPath("$.endsAt").value(nullValue()))
            .andExpect(jsonPath("$.displayPlanDate").value("2026-12-31"))
            .andExpect(jsonPath("$.links[1].kind").value("ROUTINE_OCCURRENCE"))
            .andExpect(jsonPath("$.tags[0].id").value("17"))
            .andExpect(jsonPath("$.tags[0].color").value("blue"));

        var order = inOrder(links, routines, schedules, repository);
        order.verify(links).findParentIds(MEMBER_ID, 9L);
        order.verify(routines).findForUpdate(MEMBER_ID, 20L);
        order.verify(routines).findForUpdate(MEMBER_ID, 30L);
        order.verify(schedules).findForUpdate(MEMBER_ID, 11L);
        order.verify(schedules).findForUpdate(MEMBER_ID, 12L);
        order.verify(repository).findActiveForUpdate(MEMBER_ID, 9L);
        order.verify(links).findParentIds(MEMBER_ID, 9L);
        order.verify(links).add(MEMBER_ID, 9L, List.of(12L, 11L));
        verify(entityManager).lock(earlier, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        verify(entityManager).lock(later, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    @Test
    void anotherMemberCannotReadOrCompleteTheTaskEvenWhenSupplyingItsOwnerId() throws Exception {
        Task ownedTask = task(9L, 7L);
        when(repository.findByMemberIdAndIdAndDeletedAtUtcIsNull(MEMBER_ID, 9L)).thenReturn(Optional.of(ownedTask));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(ownedTask));
        long otherId = 52L;
        var other = user(new MemberPrincipal(otherId, "member52", "Member 52", "", true));

        mvc.perform(get("/api/tasks/9").with(other).param("memberId", Long.toString(MEMBER_ID)))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("TASK_NOT_FOUND"));
        mvc.perform(patch("/api/tasks/9/completion").with(other).contentType(APPLICATION_JSON).content("""
                {"completed":true,"version":7,"memberId":41}
                """))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("TASK_NOT_FOUND"))
            .andExpect(jsonPath("$.currentVersion").doesNotExist());

        verify(repository).findByMemberIdAndIdAndDeletedAtUtcIsNull(otherId, 9L);
        verify(repository).findActiveForUpdate(otherId, 9L);
        verify(repository, never()).flush();
        assertThat(ownedTask.getCompletedAtUtc()).isNull();
    }

    @Test
    void staleOrSkippedParentsAndDuplicateLinkIdsCannotReplacePlacement() throws Exception {
        Task task = task(9L, 2L);
        ScheduleEvent changed = parent(11L, null, PLAN_DATE, 3L);
        ScheduleEvent skipped = parent(12L, null, PLAN_DATE, 4L);
        skipped.changeStatus(ScheduleStatus.SKIPPED, PLAN_DATE.atStartOfDay(), false);
        when(schedules.findForUpdate(MEMBER_ID, 11L)).thenReturn(Optional.of(changed));
        when(schedules.findForUpdate(MEMBER_ID, 12L)).thenReturn(Optional.of(skipped));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"LINKED","version":2,"links":[{"id":"11","version":2}]}
                """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.currentVersion").value(3));
        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"LINKED","version":2,"links":[{"id":"12","version":4}]}
                """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("TASK_PARENT_CONFLICT"))
            .andExpect(jsonPath("$.parentId").value("12"))
            .andExpect(jsonPath("$.currentVersion").value(4));
        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"LINKED","version":2,"links":[{"id":"12","version":4},{"id":"12","version":4}]}
                """))
            .andExpect(status().isBadRequest());
        assertThat(task.getPlacementMode()).isEqualTo(UNDATED);
        verify(links, never()).add(anyLong(), anyLong(), any());
    }

    @Test
    void linkReplacementRejectsAChangedLinkSetAfterTaskLock() throws Exception {
        Task task = task(9L, 2L);
        task.place(LINKED, null, null, null);
        when(links.findParentIds(MEMBER_ID, 9L)).thenReturn(List.of(11L)).thenReturn(List.of(12L));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"UNDATED","version":2}
                """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("TASK_VERSION_CONFLICT"));
        assertThat(task.getPlacementMode()).isEqualTo(LINKED);
        verify(links, never()).remove(anyLong(), anyLong(), any());
    }

    @Test
    void sharedCompletionKeepsParentsIndependentAndUsesTheLatestDateWhenNoneAreUpcoming() throws Exception {
        Task task = task(9L, 2L);
        task.place(LINKED, null, null, null);
        ScheduleEvent earlier = parent(11L, null, PLAN_DATE, 3L);
        ScheduleEvent later = parent(12L, 20L, PLAN_DATE.plusDays(1), 4L);
        later.changeStatus(ScheduleStatus.COMPLETED, PLAN_DATE.atTime(8, 0), false);
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));
        when(links.findVisibleParents(MEMBER_ID, List.of(9L))).thenReturn(Map.of(9L, List.of(earlier, later)));
        when(links.findActiveTasks(MEMBER_ID, List.of(11L, 12L))).thenReturn(Map.of(11L, List.of(task), 12L, List.of(task)));
        when(clock.instant()).thenReturn(Instant.parse("2026-12-31T11:00:00Z"));

        mvc.perform(patch("/api/tasks/9/completion").contentType(APPLICATION_JSON).content("""
                {"completed":true,"version":2}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.displayPlanDate").value("2027-01-01"))
            .andExpect(jsonPath("$.links[0].status").value("SCHEDULED"))
            .andExpect(jsonPath("$.links[1].status").value("COMPLETED"));

        var byParent = taskLinks.linkedTasksByParent(MEMBER_ID, List.of(11L, 12L));
        assertThat(byParent.get(11L)).isEqualTo(byParent.get(12L));
        assertThat(byParent.get(11L).getFirst().completedAt()).isEqualTo(Instant.parse("2026-12-31T11:00:00Z"));
    }

    @Test
    void unlinkingLastParentKeepsCompletionAndUsesThatParentsPlanDate() throws Exception {
        Task task = task(9L, 2L);
        task.place(LINKED, null, null, null);
        task.changeCompletion(true, PLAN_DATE.atTime(10, 0));
        ScheduleEvent parent = parent(12L, null, PLAN_DATE, 4L);
        when(schedules.findForUpdate(MEMBER_ID, 12L)).thenReturn(Optional.of(parent));
        when(links.findParentIds(MEMBER_ID, 9L)).thenReturn(List.of(12L));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2027-01-01"}
                """))
            .andExpect(status().isConflict());
        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2026-12-31"}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.planDate").value("2026-12-31"))
            .andExpect(jsonPath("$.completedAt").value("2026-12-31T10:00:00Z"))
            .andExpect(jsonPath("$.links").isEmpty());
        verify(links).remove(MEMBER_ID, 9L, List.of(12L));
    }

    @Test
    void multipleLinkFallbackRejectsTheSelectedParentAfterItMovesEvenIfAnotherParentKeepsTheDate() throws Exception {
        Task task = task(9L, 2L);
        task.place(LINKED, null, null, null);
        ScheduleEvent unchanged = parent(11L, null, PLAN_DATE, 3L);
        ScheduleEvent moved = parent(12L, null, PLAN_DATE, 4L);
        moved.edit(moved.getTitle(), PLAN_DATE.plusDays(1), PLAN_DATE.plusDays(1).atTime(10, 0), null, false, false);
        ReflectionTestUtils.setField(moved, "version", 5L);
        when(schedules.findForUpdate(MEMBER_ID, 11L)).thenReturn(Optional.of(unchanged));
        when(schedules.findForUpdate(MEMBER_ID, 12L)).thenReturn(Optional.of(moved));
        when(links.findParentIds(MEMBER_ID, 9L)).thenReturn(List.of(11L, 12L));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2026-12-31"}
                """))
            .andExpect(status().isBadRequest());
        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2026-12-31","fallbackLink":{"id":"12","version":4}}
                """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("TASK_PARENT_CONFLICT"))
            .andExpect(jsonPath("$.parentId").value("12"))
            .andExpect(jsonPath("$.currentVersion").value(5));
        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2027-01-01","fallbackLink":{"id":"12","version":4}}
                """))
            .andExpect(status().isConflict());
        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2026-12-31","fallbackLink":{"id":"77","version":1}}
                """))
            .andExpect(status().isConflict());

        assertThat(task.getPlacementMode()).isEqualTo(LINKED);
        verify(links, never()).remove(anyLong(), anyLong(), any());

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content("""
                {"placementMode":"DATE_ONLY","version":2,"planDate":"2027-01-01","fallbackLink":{"id":"12","version":5}}
                """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.planDate").value("2027-01-01"));
        verify(links).remove(MEMBER_ID, 9L, List.of(11L, 12L));
    }

    @Test
    void batchDetachingParentsRetainsOtherLinksAndAppliesFallbackForCompletedTask() {
        ScheduleEvent earlier = parent(11L, null, PLAN_DATE, 3L);
        ScheduleEvent later = parent(12L, 20L, PLAN_DATE.plusDays(1), 4L);
        Task completed = task(9L, 2L);
        completed.place(LINKED, null, null, null);
        completed.changeCompletion(true, PLAN_DATE.atTime(10, 0));
        Task active = task(10L, 3L);
        active.place(LINKED, null, null, null);
        when(links.findTaskIds(eq(MEMBER_ID), any())).thenReturn(List.of(9L, 10L));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(completed));
        when(repository.findActiveForUpdate(MEMBER_ID, 10L)).thenReturn(Optional.of(active));
        when(links.findParentIdsByTaskIds(MEMBER_ID, List.of(9L, 10L)))
            .thenReturn(Map.of(9L, List.of(11L, 12L), 10L, List.of(12L, 13L)));

        taskLinks.detachParents(MEMBER_ID, List.of(later, earlier));

        assertThat(completed.getPlacementMode()).isEqualTo(DATE_ONLY);
        assertThat(completed.getPlanDate()).isEqualTo(PLAN_DATE.plusDays(1));
        assertThat(completed.getCompletedAtUtc()).isEqualTo(PLAN_DATE.atTime(10, 0));
        assertThat(active.getPlacementMode()).isEqualTo(LINKED);
        verify(links).remove(MEMBER_ID, 9L, List.of(11L, 12L));
        verify(links).remove(MEMBER_ID, 10L, List.of(12L));
        verify(entityManager).lock(active, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    @Test
    void taskDeleteRequiresVersionAndUnlinksAllParents() throws Exception {
        Task task = task(9L, 2L);
        task.place(LINKED, null, null, null);
        ScheduleEvent parent = parent(12L, null, PLAN_DATE, 4L);
        when(schedules.findForUpdate(MEMBER_ID, 12L)).thenReturn(Optional.of(parent));
        when(links.findParentIds(MEMBER_ID, 9L)).thenReturn(List.of(12L));
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));
        when(clock.instant()).thenReturn(Instant.parse("2026-12-31T11:00:00Z"));

        mvc.perform(delete("/api/tasks/9")).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/tasks/9").param("version", "1")).andExpect(status().isConflict());
        mvc.perform(delete("/api/tasks/9").param("version", "2")).andExpect(status().isNoContent());

        assertThat(ReflectionTestUtils.getField(task, "deletedAtUtc")).isEqualTo(PLAN_DATE.atTime(11, 0));
        verify(links).remove(MEMBER_ID, 9L, List.of(12L));
        verify(tags).replaceTaskTags(MEMBER_ID, 9L, List.of());
        verify(entityManager).lock(parent, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    @ParameterizedTest
    @ValueSource(strings = {
        """
        {"placementMode":"DATE_ONLY","version":2,"planDate":"2026-12-31","endsAt":"2026-12-31T22:00"}
        """,
        """
        {"placementMode":"TIMED","version":2,"planDate":"2026-12-31","startsAt":"2027-01-01T01:30",
         "endsAt":"2027-01-01T01:30"}
        """,
        """
        {"placementMode":"TIMED","version":2,"planDate":"2026-12-31","startsAt":"2027-01-01T01:30",
         "endsAt":"2027-01-02T01:31"}
        """,
        """
        {"placementMode":"TIMED","version":2,"planDate":"2026-12-31","startsAt":"2027-01-01T01:30",
         "endsAt":"2027-01-01T01:31:00"}
        """,
        "{\"placementMode\":\"UNDATED\",\"planDate\":\"2026-12-31\",\"version\":2}",
        "{\"placementMode\":\"DATE_ONLY\",\"planDate\":\"2026-12-31\",\"startsAt\":\"2026-12-31T20:00\",\"version\":2}",
        "{\"placementMode\":\"TIMED\",\"startsAt\":\"2027-01-01T01:30\",\"version\":2}",
        "{\"placementMode\":\"TIMED\",\"planDate\":\"2026-12-31\",\"startsAt\":\"2027-01-02T01:30\",\"version\":2}",
        "{\"placementMode\":\"TIMED\",\"planDate\":\"2026-12-31\",\"startsAt\":\"2027-01-01T01:30:00\",\"version\":2}",
        "{\"placementMode\":\"TIMED\",\"planDate\":\"2026-12-31\",\"startsAt\":\"2027-01-01T01:30+09:00\",\"version\":2}",
        "{\"placementMode\":\"TIMED\",\"planDate\":\"2026-12-31\",\"startsAt\":\"2027-01-01T01:30\",\"title\":\" \" ,\"version\":2}",
        "{\"placementMode\":\"UNDATED\",\"title\":null,\"version\":2}",
        "{\"placementMode\":\"LINKED\",\"version\":2}"
    })
    void invalidPlacementLeavesTheExistingTaskUntouched(String request) throws Exception {
        Task task = task(9L, 2L);
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(put("/api/tasks/9/placement").contentType(APPLICATION_JSON).content(request))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        assertThat(task.getTitle()).isEqualTo("할 일");
        assertThat(task.getPlacementMode()).isEqualTo(UNDATED);
        verify(repository, never()).flush();
    }

    @Test
    void missingTaskAndStaleMutationReportStructuredErrors() throws Exception {
        Task task = task(9L, 2L);
        when(repository.findActiveForUpdate(MEMBER_ID, 9L)).thenReturn(Optional.of(task));

        mvc.perform(get("/api/tasks/11"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.code").value("TASK_NOT_FOUND"))
            .andExpect(jsonPath("$.message").isString());
        mvc.perform(patch("/api/tasks/9").contentType(APPLICATION_JSON).content("""
                {"title":"다른 제목","version":1}
                """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409))
            .andExpect(jsonPath("$.code").value("TASK_VERSION_CONFLICT"))
            .andExpect(jsonPath("$.currentVersion").value(2));

        assertThat(task.getTitle()).isEqualTo("할 일");
        verify(repository, never()).flush();
    }

    private static Task task(long id, long version) {
        Task task = new Task(MEMBER_ID, "할 일");
        ReflectionTestUtils.setField(task, "id", id);
        ReflectionTestUtils.setField(task, "version", version);
        return task;
    }

    private void stubTaskCreation() {
        when(repository.saveAndFlush(any(Task.class))).thenAnswer(invocation -> {
            Task task = invocation.getArgument(0);
            ReflectionTestUtils.setField(task, "id", 9L);
            return task;
        });
    }

    private static ScheduleEvent parent(long id, Long routineId, LocalDate date, long version) {
        ScheduleEvent event = routineId == null ? new ScheduleEvent(MEMBER_ID, "부모 일정", date, date.atTime(10, 0), null, false)
            : ScheduleEvent.occurrence(MEMBER_ID, routineId, 2L, "부모 회차", date, date.atTime(10, 0), null, false);
        ReflectionTestUtils.setField(event, "id", id);
        ReflectionTestUtils.setField(event, "version", version);
        return event;
    }
}
