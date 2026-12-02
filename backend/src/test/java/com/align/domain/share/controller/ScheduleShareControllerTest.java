package com.align.domain.share.controller;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.align.domain.share.dto.PublicScheduleShareResponse;
import com.align.domain.share.dto.ScheduleShareCreatedResponse;
import com.align.domain.share.dto.ScheduleShareItem;
import com.align.domain.share.dto.ScheduleShareMetadataResponse;
import com.align.domain.share.service.ScheduleShareService;
import com.align.infra.security.MemberPrincipal;
import com.align.infra.security.SecurityConfiguration;

@WebMvcTest(ScheduleShareController.class)
@Import(SecurityConfiguration.class)
class ScheduleShareControllerTest {

    private static final LocalDate DAY = LocalDate.of(2026, 11, 28);
    private static final String OWNER_PATH = "/api/schedule-shares/" + DAY;
    private static final String PUBLIC_PATH = "/api/public/schedule-shares/";
    private static final String TOKEN = "a".repeat(43);
    private static final MemberPrincipal OWNER = new MemberPrincipal(41L, "member41", "회원", "", true);
    private static final Instant CREATED = Instant.parse("2026-11-28T02:00:00Z");
    private static final Instant EXPIRES = Instant.parse("2026-12-05T02:00:00Z");
    private static final ScheduleShareItem ITEM = new ScheduleShareItem("야간 독서", DAY.atTime(23, 30),
        DAY.plusDays(1).atTime(1, 30));
    private static final String REQUEST = """
        {"showTitles":true,"expiresInDays":7,"preview":[
          {"title":"야간 독서","startsAt":"2026-11-28T23:30:00","endsAt":"2026-11-29T01:30"}]}
        """;

    @Autowired private MockMvc mvc;
    @MockitoBean private ScheduleShareService service;

    @Test
    void ownerRoutesRequireAuthenticationAndWritesAlsoRequireCsrf() throws Exception {
        mvc.perform(get(OWNER_PATH)).andExpect(status().isUnauthorized());
        mvc.perform(post(OWNER_PATH).with(csrf()).contentType(APPLICATION_JSON).content(REQUEST))
            .andExpect(status().isUnauthorized());
        mvc.perform(delete(OWNER_PATH).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(post(OWNER_PATH).with(user(OWNER)).contentType(APPLICATION_JSON).content(REQUEST))
            .andExpect(status().isForbidden());
        mvc.perform(delete(OWNER_PATH).with(user(OWNER))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test
    void creationReturnsTheTokenAndMetadataLookupReturnsOnlyMetadataOrNoContent() throws Exception {
        when(service.create(41L, DAY, true, 7, List.of(ITEM)))
            .thenReturn(new ScheduleShareCreatedResponse(DAY, CREATED, EXPIRES, true, TOKEN));
        mvc.perform(post(OWNER_PATH).with(user(OWNER)).with(csrf()).contentType(APPLICATION_JSON).content(REQUEST))
            .andExpect(status().isCreated()).andExpect(header().string("Cache-Control", containsString("no-store")))
            .andExpect(jsonPath("$.token").value(TOKEN))
            .andExpect(jsonPath("$.expiresAt").value(EXPIRES.toString()));
        verify(service).create(41L, DAY, true, 7, List.of(ITEM));

        when(service.findActive(41L, DAY)).thenReturn(Optional.of(
            new ScheduleShareMetadataResponse(DAY, CREATED, EXPIRES, true)));
        mvc.perform(get(OWNER_PATH).with(user(OWNER))).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(4))
            .andExpect(jsonPath("$.planDate").value(DAY.toString()))
            .andExpect(jsonPath("$.showTitles").value(true))
            .andExpect(jsonPath("$.createdAt").value(CREATED.toString()))
            .andExpect(jsonPath("$.expiresAt").value(EXPIRES.toString()));
        when(service.findActive(41L, DAY)).thenReturn(Optional.empty());
        mvc.perform(get(OWNER_PATH).with(user(OWNER))).andExpect(status().isNoContent())
            .andExpect(content().string(""));
    }

    @Test
    void repeatedRevocationUsesTheAuthenticatedMemberAndSelectedDay() throws Exception {
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(delete(OWNER_PATH).with(user(OWNER)).with(csrf()))
                .andExpect(status().isNoContent()).andExpect(content().string(""));
        }
        verify(service, times(2)).revoke(41L, DAY);
    }

    @Test
    void changedPreviewReturnsConflictAndAcceptsHiddenTitlesAndOpenEndedItems() throws Exception {
        var item = new ScheduleShareItem(null, DAY.atTime(8, 30), null);
        when(service.create(41L, DAY, false, 1, List.of(item)))
            .thenThrow(new ScheduleShareService.PreviewChangedException());
        mvc.perform(post(OWNER_PATH).with(user(OWNER)).with(csrf()).contentType(APPLICATION_JSON).content("""
                {"showTitles":false,"expiresInDays":1,"preview":[
                  {"title":null,"startsAt":"2026-11-28T08:30","endsAt":null}]}
                """))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("SHARE_PREVIEW_CHANGED"));
    }

    @Test
    void invalidDatesFieldTypesAndMissingValuesReturnBadRequest() throws Exception {
        mvc.perform(get("/api/schedule-shares/2026-02-29").with(user(OWNER))).andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        for (String invalid : List.of(REQUEST.replace("true", "\"true\""), REQUEST.replace(":7", ":7.5"),
            REQUEST.replace(":7", ":null"), REQUEST.replace("\"야간 독서\"", "123"),
            REQUEST.replace("\"2026-11-28T23:30:00\"", "null"), REQUEST.replace("01:30", "01:30Z"),
            "{\"showTitles\":false,\"expiresInDays\":7}", "{\"showTitles\":true,\"expiresInDays\":7,\"preview\":[null]}")) {
            mvc.perform(post(OWNER_PATH).with(user(OWNER)).with(csrf()).contentType(APPLICATION_JSON).content(invalid))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        }
        verifyNoInteractions(service);
    }

    @Test
    void unsupportedExpiryReturnsBadRequest() throws Exception {
        when(service.create(41L, DAY, true, 2, List.of(ITEM)))
            .thenThrow(new IllegalArgumentException("공개 기간은 1일, 7일, 30일 중 선택하세요."));
        mvc.perform(post(OWNER_PATH).with(user(OWNER)).with(csrf()).contentType(APPLICATION_JSON)
                .content(REQUEST.replace(":7", ":2")))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
    }

    @Test
    void publicReadServesOnlySnapshotFieldsAndSendsPrivacyHeadersForFoundAndMissingLinks() throws Exception {
        when(service.findPublic(TOKEN)).thenReturn(Optional.of(
            new PublicScheduleShareResponse(DAY, CREATED, EXPIRES, List.of(ITEM))));
        mvc.perform(get(PUBLIC_PATH + TOKEN)).andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", containsString("no-store")))
            .andExpect(header().string("Referrer-Policy", "no-referrer"))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().string("X-Robots-Tag", containsString("noindex")))
            .andExpect(jsonPath("$.length()").value(4))
            .andExpect(jsonPath("$.planDate").value(DAY.toString()))
            .andExpect(jsonPath("$.createdAt").value(CREATED.toString()))
            .andExpect(jsonPath("$.expiresAt").value(EXPIRES.toString()))
            .andExpect(jsonPath("$.items[0].length()").value(3))
            .andExpect(jsonPath("$.items[0].title").value("야간 독서"))
            .andExpect(jsonPath("$.items[0].startsAt").value("2026-11-28T23:30:00"))
            .andExpect(jsonPath("$.items[0].endsAt").value("2026-11-29T01:30:00"));

        for (String unavailable : List.of("malformed", "b".repeat(43))) {
            mvc.perform(get(PUBLIC_PATH + unavailable)).andExpect(status().isNotFound())
                .andExpect(content().string(""))
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Robots-Tag", containsString("noindex")));
        }
    }

    @Test
    void anonymousAccessIsLimitedToGetOnASinglePublicShare() throws Exception {
        mvc.perform(head(PUBLIC_PATH + TOKEN)).andExpect(status().isUnauthorized());
        mvc.perform(post(PUBLIC_PATH + TOKEN).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(delete(PUBLIC_PATH + TOKEN).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get(PUBLIC_PATH + TOKEN + "/items")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/public/other")).andExpect(status().isUnauthorized());
        verifyNoInteractions(service);
    }
}
