package com.align.domain.tag.service;

import static com.align.support.PlannerMemberTestConfiguration.MEMBER_ID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.entity.Tag;
import com.align.domain.tag.repository.TagAssignmentRepository;
import com.align.domain.tag.repository.TagAssignmentRepository.Owner;
import com.align.domain.tag.repository.TagRepository;
import com.align.domain.tag.service.TagService.TagNameConflictException;
import com.align.domain.tag.service.TagService.TagValidationException;
import com.align.domain.tag.service.TagService.TagVersionConflictException;

@ExtendWith(MockitoExtension.class)
class TagServiceTest {

    @Mock
    private TagRepository tags;

    @Mock
    private TagAssignmentRepository assignments;

    @InjectMocks
    private TagService service;

    @Test
    void comparisonKeyNormalizesUnicodeWidthAndCaseWhilePreservingTheTrimmedDisplayName() {
        when(tags.saveAndFlush(any(Tag.class))).thenAnswer(invocation -> {
            Tag tag = invocation.getArgument(0);
            ReflectionTestUtils.setField(tag, "id", 1L);
            assertThat(ReflectionTestUtils.getField(tag, "nameKey")).isEqualTo("reading");
            return tag;
        });

        assertThat(service.create(MEMBER_ID, "\u00a0Ｒｅａｄｉｎｇ\t", null))
            .isEqualTo(new TagResponse("1", "Ｒｅａｄｉｎｇ", "teal", 0));
        assertThat(service.create(MEMBER_ID, "reading", "blue").name()).isEqualTo("reading");
    }

    @ParameterizedTest
    @ValueSource(strings = {"blue", "teal", "green", "orange", "pink", "purple"})
    void createsTagsWithTheSelectedColor(String color) {
        when(tags.saveAndFlush(any(Tag.class))).thenAnswer(invocation -> {
            Tag tag = invocation.getArgument(0);
            ReflectionTestUtils.setField(tag, "id", 1L);
            return tag;
        });
        assertThat(service.create(MEMBER_ID, "독서", color)).isEqualTo(new TagResponse("1", "독서", color, 0));
    }

    @Test
    void changingOnlyColorAndThenRenamingWithoutColorPreservesAssignmentsAndTheNewColor() {
        Tag tag = tag(4L, "독서");
        when(tags.findForUpdate(MEMBER_ID, 4L)).thenReturn(Optional.of(tag));
        when(tags.saveAndFlush(tag)).thenReturn(tag);

        assertThat(service.update(MEMBER_ID, 4L, "독서", "pink", 0).color()).isEqualTo("pink");
        assertThat(service.update(MEMBER_ID, 4L, "책 읽기", null, 0))
            .isEqualTo(new TagResponse("4", "책 읽기", "pink", 0));
        verifyNoInteractions(assignments);
    }

    @Test
    void invalidColorsAndStaleEditsLeaveTheTagUntouched() {
        Tag tag = tag(4L, "독서");
        when(tags.findForUpdate(MEMBER_ID, 4L)).thenReturn(Optional.of(tag));

        assertThatThrownBy(() -> service.create(MEMBER_ID, "책", "BLUE")).isInstanceOf(TagValidationException.class);
        assertThatThrownBy(() -> service.update(MEMBER_ID, 4L, "책", "#cc4d7f", 0))
            .isInstanceOf(TagValidationException.class);
        assertThatThrownBy(() -> service.update(MEMBER_ID, 4L, "책", "green", 1))
            .isInstanceOf(TagVersionConflictException.class);
        assertThat(TagResponse.from(tag)).isEqualTo(new TagResponse("4", "독서", "teal", 0));
        verifyNoInteractions(assignments);
    }

    @Test
    void updateRequiresATagOwnedByTheRequestingMember() {
        when(tags.findForUpdate(MEMBER_ID, 4L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.update(MEMBER_ID, 4L, "책", "green", 0))
            .isInstanceOf(TagService.TagNotFoundException.class);
        verify(tags).findForUpdate(MEMBER_ID, 4L);
        verifyNoMoreInteractions(tags);
        verifyNoInteractions(assignments);
    }

    @Test
    void uniqueIndexConflictFromALateCompetingWriteIsReportedAsADuplicateName() {
        var duplicateKey = new ConstraintViolationException("duplicate", new SQLException(), "tag.uk_tag_member_name_key");
        when(tags.saveAndFlush(any(Tag.class))).thenThrow(new DataIntegrityViolationException("duplicate", duplicateKey));

        assertThatThrownBy(() -> service.create(MEMBER_ID, "독서", null)).isInstanceOf(TagNameConflictException.class);
    }

    @Test
    void staleDeleteLeavesTheCurrentTagAndAssignmentsIntact() {
        Tag reading = tag(4L, "독서");
        ReflectionTestUtils.setField(reading, "version", 1L);
        when(tags.findForUpdate(MEMBER_ID, 4L)).thenReturn(Optional.of(reading));

        assertThatThrownBy(() -> service.delete(MEMBER_ID, 4L, 0L)).isInstanceOfSatisfying(TagVersionConflictException.class,
            exception -> assertThat(exception.getCurrentVersion()).isEqualTo(1L));
        verify(tags).findForUpdate(MEMBER_ID, 4L);
        verifyNoMoreInteractions(tags);
        verifyNoInteractions(assignments);
    }

    @Test
    void aMissingAssignmentTagRejectsTheWriteBeforeRemovingCurrentTags() {
        when(tags.findForShare(MEMBER_ID, List.of(4L, 9L))).thenReturn(List.of(tag(4L, "업무")));

        assertThatThrownBy(() -> service.replaceTaskTags(MEMBER_ID, 8L, List.of(9L, 4L, 4L)))
            .isInstanceOf(TagValidationException.class);
        verifyNoInteractions(assignments);
    }

    @Test
    void replacingTagsOnlyChangesTheDifferenceAfterValidatingTheNewSet() {
        when(tags.findForShare(MEMBER_ID, List.of(4L, 9L))).thenReturn(List.of(tag(4L, "업무"), tag(9L, "운동")));
        when(assignments.findTagIds(MEMBER_ID, Owner.TASK, 8L)).thenReturn(List.of(4L, 7L));

        assertThat(service.replaceTaskTags(MEMBER_ID, 8L, List.of(9L, 4L, 4L))).isTrue();
        verify(assignments).remove(MEMBER_ID, Owner.TASK, 8L, List.of(7L));
        verify(assignments).add(MEMBER_ID, Owner.TASK, 8L, List.of(9L));
    }

    @Test
    void scheduleTagLookupPreservesExplicitEmptyOverridesAndUsesTheRecordedRuleForOtherOccurrences() {
        LocalDate day = LocalDate.of(2026, 11, 30);
        ScheduleEvent schedule = new ScheduleEvent(MEMBER_ID, "일정", day, day.atTime(8, 0), null, false);
        ScheduleEvent occurrence = ScheduleEvent.occurrence(MEMBER_ID, 6L, 7L, "회차", day, null, null, false);
        ScheduleEvent noTags = ScheduleEvent.occurrence(MEMBER_ID, 6L, 7L, "태그를 비운 회차", day.plusDays(1), null, null, false);
        ReflectionTestUtils.setField(schedule, "id", 1L);
        ReflectionTestUtils.setField(occurrence, "id", 2L);
        ReflectionTestUtils.setField(noTags, "id", 3L);
        noTags.overrideTags();
        Tag reading = tag(9L, "독서");
        Tag exercise = tag(10L, "운동");
        when(assignments.findTags(MEMBER_ID, Owner.SCHEDULE, List.of(1L, 3L))).thenReturn(Map.of(1L, List.of(reading)));
        when(assignments.findTags(MEMBER_ID, Owner.RULE, List.of(7L))).thenReturn(Map.of(7L, List.of(exercise)));

        assertThat(service.findScheduleTags(MEMBER_ID, List.of(schedule, occurrence, noTags)))
            .containsEntry(1L, List.of(TagResponse.from(reading)))
            .containsEntry(2L, List.of(TagResponse.from(exercise)))
            .containsEntry(3L, List.of());
    }

    private static Tag tag(long id, String name) {
        Tag tag = new Tag(MEMBER_ID, name, name, "teal");
        ReflectionTestUtils.setField(tag, "id", id);
        return tag;
    }
}
