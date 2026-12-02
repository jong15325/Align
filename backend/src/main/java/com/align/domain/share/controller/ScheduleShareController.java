package com.align.domain.share.controller;

import static com.align.common.web.PlannerHttpValues.date;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.share.dto.PublicScheduleShareResponse;
import com.align.domain.share.dto.ScheduleShareCreateRequest;
import com.align.domain.share.dto.ScheduleShareCreatedResponse;
import com.align.domain.share.dto.ScheduleShareMetadataResponse;
import com.align.domain.share.service.ScheduleShareService;
import com.align.infra.security.MemberPrincipal;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class ScheduleShareController {

    private final ScheduleShareService service;

    public ScheduleShareController(ScheduleShareService service) {
        this.service = service;
    }

    @GetMapping("/schedule-shares/{planDate}")
    public ResponseEntity<ScheduleShareMetadataResponse> findActive(
        @AuthenticationPrincipal MemberPrincipal principal, @PathVariable("planDate") String planDate) {
        return service.findActive(principal.memberId(), date(planDate, "계획 날짜"))
            .map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/schedule-shares/{planDate}")
    @ResponseStatus(HttpStatus.CREATED)
    public ScheduleShareCreatedResponse create(@AuthenticationPrincipal MemberPrincipal principal,
                                               @PathVariable("planDate") String planDate,
                                               @Valid @RequestBody ScheduleShareCreateRequest request) {
        return service.create(principal.memberId(), date(planDate, "계획 날짜"), request.showTitles(),
            request.expiresInDays(), request.previewItems());
    }

    @DeleteMapping("/schedule-shares/{planDate}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@AuthenticationPrincipal MemberPrincipal principal, @PathVariable("planDate") String planDate) {
        service.revoke(principal.memberId(), date(planDate, "계획 날짜"));
    }

    @GetMapping("/public/schedule-shares/{token}")
    public ResponseEntity<PublicScheduleShareResponse> findPublic(@PathVariable("token") String token) {
        var snapshot = service.findPublic(token);
        return ResponseEntity.status(snapshot.isPresent() ? HttpStatus.OK : HttpStatus.NOT_FOUND)
            .header("Referrer-Policy", "no-referrer")
            .header("X-Robots-Tag", "noindex, nofollow")
            .body(snapshot.orElse(null));
    }
}
