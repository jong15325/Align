package com.align.domain.tag.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import com.align.domain.routine.dto.RoutineRequests.OccurrenceEditRequest;
import com.align.domain.schedule.dto.ScheduleCreateRequest;
import com.align.domain.tag.service.TagService.TagValidationException;
import com.fasterxml.jackson.databind.ObjectMapper;

class TagRequestValuesTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void omittedTagsAreDifferentFromAnExplicitEmptyArrayInBothRequestBindings() throws Exception {
        assertThat(TagRequestValues.ids(mapper.readValue("{}", OccurrenceEditRequest.class).tagIds())).isNull();
        assertThat(TagRequestValues.ids(mapper.readValue("{\"tagIds\":[]}", OccurrenceEditRequest.class).tagIds())).isEmpty();
        assertThat(TagRequestValues.ids(mapper.readValue("{}", ScheduleCreateRequest.class).tagIds())).isNull();
        assertThat(TagRequestValues.ids(mapper.readValue("{\"tagIds\":[]}", ScheduleCreateRequest.class).tagIds())).isEmpty();
    }

    @Test
    void parsesStringAndIntegralIdsWithoutCoercingInvalidItems() throws Exception {
        assertThat(TagRequestValues.ids(mapper.readTree("[\"9007199254740993\",1]")))
            .containsExactly(9007199254740993L, 1L);
        assertThatThrownBy(() -> TagRequestValues.ids(mapper.readTree("[2.0]")))
            .isInstanceOf(TagValidationException.class);
        assertThatThrownBy(() -> TagRequestValues.ids(mapper.readTree("null")))
            .isInstanceOf(TagValidationException.class);
    }
}
