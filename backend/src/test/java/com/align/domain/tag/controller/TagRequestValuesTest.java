package com.align.domain.tag.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.align.common.web.PlannerHttpValues;
import com.align.domain.routine.dto.RoutineRequests.OccurrenceEditRequest;
import com.align.domain.schedule.dto.ScheduleCreateRequest;
import com.align.domain.tag.dto.TagRequests.CreateRequest;
import com.align.domain.tag.dto.TagRequests.UpdateRequest;
import com.align.domain.tag.service.TagService.TagValidationException;
import com.fasterxml.jackson.databind.ObjectMapper;

class TagRequestValuesTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void omittedColorIsAllowedButExplicitNullAndNumericColorsAreRejected() throws Exception {
        assertThat(mapper.readValue("{}", CreateRequest.class).color()).isNull();
        assertThat(mapper.readValue("{}", UpdateRequest.class).color()).isNull();
        var create = mapper.readValue("{\"color\":null}", CreateRequest.class);
        var update = mapper.readValue("{\"color\":42}", UpdateRequest.class);
        assertThatThrownBy(() -> PlannerHttpValues.text(create.color(), "태그 색상"))
            .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> PlannerHttpValues.text(update.color(), "태그 색상"))
            .isInstanceOf(ResponseStatusException.class);
    }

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
