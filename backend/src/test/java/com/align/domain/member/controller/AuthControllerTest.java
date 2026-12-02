package com.align.domain.member.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_FORM_URLENCODED;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.SQLException;
import java.util.Optional;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.align.domain.member.entity.Member;
import com.align.domain.member.repository.MemberRepository;
import com.align.domain.member.service.MemberService;
import com.align.infra.security.MemberPrincipal;
import com.align.infra.security.SecurityConfiguration;
import com.fasterxml.jackson.databind.ObjectMapper;

@WebMvcTest(AuthController.class)
@Import({SecurityConfiguration.class, MemberService.class})
class AuthControllerTest {

    private static final String PASSWORD = "올바른 비밀번호 123456";
    private static final String SIGN_UP = """
        {"loginId":"  Member.One ","name":"  첫 회원  ","password":"올바른 비밀번호 123456"}
        """;

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private PasswordEncoder passwords;
    @MockitoBean private MemberRepository members;

    @Test
    void signUpThenSignInRotatesTheSessionAndLogoutInvalidatesIt() throws Exception {
        when(members.saveAndFlush(any(Member.class))).thenAnswer(invocation -> {
            Member member = invocation.getArgument(0);
            ReflectionTestUtils.setField(member, "id", 3L);
            assertThat(member.getPasswordHash()).startsWith("{bcrypt}");
            assertThat(passwords.matches(PASSWORD, member.getPasswordHash())).isTrue();
            when(members.findByLoginId("member.one")).thenReturn(Optional.of(member));
            return member;
        });
        MvcResult challenge = mvc.perform(get("/api/auth/csrf"))
            .andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", "no-store"))
            .andReturn();
        MockHttpSession session = (MockHttpSession) challenge.getRequest().getSession(false);
        var csrfBefore = json.readTree(challenge.getResponse().getContentAsByteArray());
        String csrfHeader = csrfBefore.required("headerName").asText();
        String csrfToken = csrfBefore.required("token").asText();
        String anonymousId = session.getId();

        mvc.perform(post("/api/auth/sign-up").session(session).header(csrfHeader, csrfToken)
                .contentType(APPLICATION_JSON).content(SIGN_UP))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").value(3))
            .andExpect(jsonPath("$.loginId").value("member.one"))
            .andExpect(jsonPath("$.name").value("첫 회원"))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());
        mvc.perform(get("/api/auth/me").session(session)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/sign-in").session(session).header(csrfHeader, csrfToken)
                .contentType(APPLICATION_FORM_URLENCODED).param("loginId", "MEMBER.ONE").param("password", PASSWORD))
            .andExpect(status().isNoContent());
        assertThat(session.getId()).isNotEqualTo(anonymousId);
        SecurityContext context = (SecurityContext) session.getAttribute(
            HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY);
        MemberPrincipal principal = (MemberPrincipal) context.getAuthentication().getPrincipal();
        assertThat(principal.getPassword()).isNull();
        mvc.perform(get("/api/auth/me").session(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.loginId").value("member.one"));

        mvc.perform(post("/api/auth/sign-out").session(session).header(csrfHeader, csrfToken))
            .andExpect(status().isForbidden());
        MvcResult refresh = mvc.perform(get("/api/auth/csrf").session(session)).andExpect(status().isOk()).andReturn();
        var csrfAfter = json.readTree(refresh.getResponse().getContentAsByteArray());
        mvc.perform(post("/api/auth/sign-out").session(session)
                .header(csrfAfter.required("headerName").asText(), csrfAfter.required("token").asText()))
            .andExpect(status().isNoContent())
            .andExpect(cookie().maxAge("JSESSIONID", 0));
        assertThat(session.isInvalid()).isTrue();
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void anonymousRequestsNeedAuthenticationAndMutationsNeedCsrf() throws Exception {
        for (String path : new String[]{"/api/auth/me", "/api/today", "/api/tasks", "/api/tags", "/api/routines"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized()).andExpect(header().doesNotExist("Location"));
        }
        mvc.perform(post("/api/auth/sign-up").contentType(APPLICATION_JSON).content(SIGN_UP))
            .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/sign-in").param("loginId", "member.one").param("password", PASSWORD))
            .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/sign-out")).andExpect(status().isForbidden());
        verifyNoInteractions(members);
    }

    @Test
    void signInUsesTheSameFailureStatusForWrongPasswordDisabledAndUnknownMembers() throws Exception {
        String password = "a".repeat(72);
        Member member = new Member("member.one", "회원", passwords.encode(password));
        ReflectionTestUtils.setField(member, "id", 3L);
        when(members.findByLoginId("member.one")).thenReturn(Optional.of(member));

        for (String invalid : new String[]{"wrong_password", password + "a"}) {
            mvc.perform(post("/api/auth/sign-in").with(csrf()).param("loginId", "member.one").param("password", invalid))
                .andExpect(status().isUnauthorized());
        }
        ReflectionTestUtils.setField(member, "status", Member.Status.DISABLED);
        for (String loginId : new String[]{"member.one", "unknown", "?"}) {
            mvc.perform(post("/api/auth/sign-in").with(csrf()).param("loginId", loginId).param("password", password))
                .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void uniqueConstraintConflictHasAStableSignupError() throws Exception {
        var duplicateId = new ConstraintViolationException("duplicate", new SQLException(), "member.uk_member_login_id");
        when(members.saveAndFlush(any(Member.class))).thenThrow(new DataIntegrityViolationException("duplicate", duplicateId));
        mvc.perform(post("/api/auth/sign-up").with(csrf()).contentType(APPLICATION_JSON).content(SIGN_UP))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("LOGIN_ID_CONFLICT"));
    }

    @Test
    void invalidSignUpReturnsAFieldMessageWithoutSaving() throws Exception {
        mvc.perform(post("/api/auth/sign-up").with(csrf()).contentType(APPLICATION_JSON).content("""
                {"loginId":"valid_user","name":"회원","password":"짧은 암호"}
                """))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        verifyNoInteractions(members);
    }
}
