package com.align.domain.member.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.member.dto.MemberResponse;
import com.align.domain.member.dto.SignUpRequest;
import com.align.domain.member.service.MemberService;
import com.align.infra.security.MemberPrincipal;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final MemberService members;

    public AuthController(MemberService members) {
        this.members = members;
    }

    @GetMapping("/csrf")
    public ResponseEntity<CsrfResponse> csrf(CsrfToken csrf) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new CsrfResponse(csrf.getHeaderName(), csrf.getToken()));
    }

    @PostMapping("/sign-up")
    @ResponseStatus(HttpStatus.CREATED)
    public MemberResponse signUp(@RequestBody SignUpRequest request) {
        return members.signUp(request);
    }

    @GetMapping("/me")
    public MemberResponse me(@AuthenticationPrincipal MemberPrincipal member) {
        return new MemberResponse(member.memberId(), member.getUsername(), member.name());
    }

    public record CsrfResponse(String headerName, String token) {
    }
}
