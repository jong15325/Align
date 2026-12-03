package com.align.domain.tag.controller;

import static com.align.common.web.PlannerHttpValues.text;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.tag.dto.TagRequests.CreateRequest;
import com.align.domain.tag.dto.TagRequests.UpdateRequest;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.infra.security.MemberPrincipal;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tags")
public class TagController {

    private final TagService tags;

    public TagController(TagService tags) {
        this.tags = tags;
    }

    @GetMapping
    public List<TagResponse> findAll(@AuthenticationPrincipal MemberPrincipal principal) {
        return tags.findAll(principal.memberId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TagResponse create(@AuthenticationPrincipal MemberPrincipal principal,
                              @RequestBody CreateRequest request) {
        return tags.create(principal.memberId(), text(request.name(), "태그 이름"), text(request.color(), "태그 색상"));
    }

    @PatchMapping("/{id}")
    public TagResponse update(@AuthenticationPrincipal MemberPrincipal principal,
                              @PathVariable("id") String id,
                              @Valid @RequestBody UpdateRequest request) {
        return tags.update(principal.memberId(), TagRequestValues.id(id), text(request.name(), "태그 이름"),
            text(request.color(), "태그 색상"), request.version());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal MemberPrincipal principal,
                       @PathVariable("id") String id,
                       @RequestParam("version") long version) {
        tags.delete(principal.memberId(), TagRequestValues.id(id), version);
    }
}
