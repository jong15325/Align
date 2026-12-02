package com.align.domain.routine.controller;

import static com.align.support.PlannerMemberTestConfiguration.MEMBER_ID;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.align.support.PlannerMemberTestConfiguration;
import com.align.domain.routine.service.RoutineService;
import com.align.domain.routine.service.RoutineService.RoutineVersionConflictException;

@WebMvcTest(RoutineController.class)
@Import(PlannerMemberTestConfiguration.class)
class RoutineControllerTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private RoutineService routines;

    @Test
    void deleteUsesTheVersionAndReturnsNoContent() throws Exception {
        mvc.perform(delete("/api/routines/7").param("version", "2"))
            .andExpect(status().isNoContent())
            .andExpect(content().string(""));

        verify(routines).delete(MEMBER_ID, 7L, 2L);
    }

    @Test
    void deleteRejectsAMissingOrUnexpectedVersion() throws Exception {
        mvc.perform(delete("/api/routines/7"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        mvc.perform(delete("/api/routines/7").param("version", "-1"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        mvc.perform(delete("/api/routines/7").param("version", "invalid"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));

        verifyNoInteractions(routines);
    }

    @Test
    void deleteReportsTheCurrentVersionWhenTheRequestIsStale() throws Exception {
        doThrow(new RoutineVersionConflictException(3L)).when(routines).delete(MEMBER_ID, 7L, 2L);

        mvc.perform(delete("/api/routines/7").param("version", "2"))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("ROUTINE_VERSION_CONFLICT"))
            .andExpect(jsonPath("$.currentVersion").value(3));
    }
}
