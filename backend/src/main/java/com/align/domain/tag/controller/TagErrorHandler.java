package com.align.domain.tag.controller;

import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import com.align.domain.tag.service.TagService.TagNameConflictException;
import com.align.domain.tag.service.TagService.TagNotFoundException;
import com.align.domain.tag.service.TagService.TagValidationException;
import com.align.domain.tag.service.TagService.TagVersionConflictException;
import com.fasterxml.jackson.annotation.JsonInclude;

@RestControllerAdvice(assignableTypes = TagController.class)
public class TagErrorHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> invalidField(MethodArgumentNotValidException exception) {
        return badRequest(exception.getBindingResult().getAllErrors().getFirst().getDefaultMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> invalidBody() {
        return badRequest("요청 본문의 JSON 형식과 필드 값을 확인하세요.");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErrorResponse> missingVersion() {
        return badRequest("태그 버전이 필요합니다.");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> invalidVersion() {
        return badRequest("태그 버전은 0 이상의 정수여야 합니다.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> invalidValue(ResponseStatusException exception) {
        return badRequest(exception.getReason());
    }

    @ExceptionHandler(TagValidationException.class)
    public ResponseEntity<ErrorResponse> invalidTag(TagValidationException exception) {
        return badRequest(exception.getMessage());
    }

    @ExceptionHandler(TagNotFoundException.class)
    public ResponseEntity<ErrorResponse> notFound() {
        return error(HttpStatus.NOT_FOUND, "TAG_NOT_FOUND", "태그를 찾을 수 없습니다.", null);
    }

    @ExceptionHandler(TagNameConflictException.class)
    public ResponseEntity<ErrorResponse> duplicateName() {
        return error(HttpStatus.CONFLICT, "TAG_NAME_CONFLICT", "같은 이름의 태그가 이미 있습니다.", null);
    }

    @ExceptionHandler(TagVersionConflictException.class)
    public ResponseEntity<ErrorResponse> versionConflict(TagVersionConflictException exception) {
        return tagConflict(exception.getCurrentVersion());
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<ErrorResponse> optimisticLockConflict() {
        return tagConflict(null);
    }

    private ResponseEntity<ErrorResponse> tagConflict(Long currentVersion) {
        return error(HttpStatus.CONFLICT, "TAG_VERSION_CONFLICT", "태그가 변경되었습니다. 최신 상태를 확인한 후 다시 시도하세요.",
            currentVersion);
    }

    private ResponseEntity<ErrorResponse> badRequest(String message) {
        return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", message, null);
    }

    private ResponseEntity<ErrorResponse> error(HttpStatus status, String code, String message, Long currentVersion) {
        return ResponseEntity.status(status).body(new ErrorResponse(status.value(), message, code, currentVersion));
    }

    public record ErrorResponse(int status, String message, String code,
                                @JsonInclude(JsonInclude.Include.NON_NULL) Long currentVersion) {
    }
}
