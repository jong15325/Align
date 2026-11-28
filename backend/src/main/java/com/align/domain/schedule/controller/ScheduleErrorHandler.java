package com.align.domain.schedule.controller;

import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import com.align.domain.schedule.service.ScheduleService.ScheduleNotFoundException;
import com.align.domain.schedule.service.ScheduleService.ScheduleValidationException;
import com.align.domain.schedule.service.ScheduleService.ScheduleVersionConflictException;
import com.align.domain.tag.service.TagService.TagValidationException;
import com.fasterxml.jackson.annotation.JsonInclude;

@RestControllerAdvice(assignableTypes = ScheduleController.class)
public class ScheduleErrorHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ScheduleErrorResponse> invalidField(MethodArgumentNotValidException exception) {
        String message = exception.getBindingResult().getAllErrors().getFirst().getDefaultMessage();
        return badRequest(message);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ScheduleErrorResponse> invalidBody() {
        return badRequest("요청 본문의 JSON 형식과 필드 값을 확인하세요.");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ScheduleErrorResponse> missingParameter(MissingServletRequestParameterException exception) {
        return badRequest(exception.getParameterName().equals("version")
            ? "일정 버전이 필요합니다."
            : "조회 날짜를 YYYY-MM-DD 형식으로 입력하세요.");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ScheduleErrorResponse> invalidParameter(MethodArgumentTypeMismatchException exception) {
        return badRequest(exception.getName().equals("version")
            ? "일정 버전은 0 이상의 정수여야 합니다."
            : "일정 ID는 정수여야 합니다.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ScheduleErrorResponse> invalidInput(ResponseStatusException exception) {
        return error(exception.getStatusCode(), "INVALID_REQUEST", exception.getReason(), null);
    }

    @ExceptionHandler({ScheduleValidationException.class, TagValidationException.class})
    public ResponseEntity<ScheduleErrorResponse> invalidSchedule(RuntimeException exception) {
        return badRequest(exception.getMessage());
    }

    @ExceptionHandler(ScheduleNotFoundException.class)
    public ResponseEntity<ScheduleErrorResponse> scheduleNotFound() {
        return error(HttpStatus.NOT_FOUND, "SCHEDULE_NOT_FOUND", "일정을 찾을 수 없습니다.", null);
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<ScheduleErrorResponse> scheduleConflict(OptimisticLockingFailureException exception) {
        Long currentVersion = exception instanceof ScheduleVersionConflictException conflict
            ? conflict.getCurrentVersion() : null;
        return error(HttpStatus.CONFLICT, "SCHEDULE_VERSION_CONFLICT", "일정이 변경되었습니다. 최신 상태를 확인한 후 다시 시도하세요.",
            currentVersion);
    }

    private ResponseEntity<ScheduleErrorResponse> badRequest(String message) {
        return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", message, null);
    }

    private ResponseEntity<ScheduleErrorResponse> error(HttpStatusCode status, String code, String message,
                                                        Long currentVersion) {
        return ResponseEntity.status(status).body(new ScheduleErrorResponse(status.value(), message, code, currentVersion));
    }

    public record ScheduleErrorResponse(int status, String message, String code,
                                        @JsonInclude(JsonInclude.Include.NON_NULL) Long currentVersion) {
    }
}
