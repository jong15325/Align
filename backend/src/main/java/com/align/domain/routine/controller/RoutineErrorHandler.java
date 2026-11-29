package com.align.domain.routine.controller;

import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import com.align.domain.routine.service.RoutineService.RoutineNotFoundException;
import com.align.domain.routine.service.RoutineService.RoutineValidationException;
import com.align.domain.routine.service.RoutineService.RoutineVersionConflictException;
import com.align.domain.schedule.service.ScheduleService.ScheduleNotFoundException;
import com.align.domain.schedule.service.ScheduleService.ScheduleValidationException;
import com.align.domain.schedule.service.ScheduleService.ScheduleVersionConflictException;
import com.align.domain.tag.service.TagService.TagValidationException;
import com.fasterxml.jackson.annotation.JsonInclude;

@RestControllerAdvice(assignableTypes = {RoutineController.class, RoutineOccurrenceController.class})
public class RoutineErrorHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> invalidField(MethodArgumentNotValidException exception) {
        return badRequest(exception.getBindingResult().getAllErrors().getFirst().getDefaultMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> invalidBody() {
        return badRequest("요청 본문의 JSON 형식과 필드 값을 확인하세요.");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> invalidParameter(MethodArgumentTypeMismatchException exception) {
        if ("version".equals(exception.getName())) {
            return badRequest("루틴 버전은 0 이상의 정수여야 합니다.");
        }
        return badRequest("루틴 또는 회차 ID는 정수여야 합니다.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> invalidInput(ResponseStatusException exception) {
        return error(exception.getStatusCode(), "INVALID_REQUEST", exception.getReason(), null);
    }

    @ExceptionHandler({RoutineValidationException.class, ScheduleValidationException.class, TagValidationException.class})
    public ResponseEntity<ErrorResponse> validation(RuntimeException exception) {
        return badRequest(exception.getMessage());
    }

    @ExceptionHandler(RoutineNotFoundException.class)
    public ResponseEntity<ErrorResponse> routineNotFound() {
        return error(HttpStatus.NOT_FOUND, "ROUTINE_NOT_FOUND", "루틴을 찾을 수 없습니다.", null);
    }

    @ExceptionHandler(ScheduleNotFoundException.class)
    public ResponseEntity<ErrorResponse> occurrenceNotFound() {
        return error(HttpStatus.NOT_FOUND, "OCCURRENCE_NOT_FOUND", "루틴 회차를 찾을 수 없습니다.", null);
    }

    @ExceptionHandler(RoutineVersionConflictException.class)
    public ResponseEntity<ErrorResponse> routineConflict(RoutineVersionConflictException exception) {
        return error(HttpStatus.CONFLICT, "ROUTINE_VERSION_CONFLICT", "루틴이 변경되었습니다. 최신 상태를 확인한 후 다시 시도하세요.",
            exception.getCurrentVersion());
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<ErrorResponse> occurrenceConflict(OptimisticLockingFailureException exception) {
        Long currentVersion = exception instanceof ScheduleVersionConflictException conflict
            ? conflict.getCurrentVersion() : null;
        return error(HttpStatus.CONFLICT, "SCHEDULE_VERSION_CONFLICT", "회차가 변경되었습니다. 최신 상태를 확인한 후 다시 시도하세요.",
            currentVersion);
    }

    private ResponseEntity<ErrorResponse> badRequest(String message) {
        return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", message, null);
    }

    private ResponseEntity<ErrorResponse> error(HttpStatusCode status, String code, String message, Long currentVersion) {
        return ResponseEntity.status(status).body(new ErrorResponse(status.value(), message, code, currentVersion));
    }

    public record ErrorResponse(int status, String message, String code,
                                @JsonInclude(JsonInclude.Include.NON_NULL) Long currentVersion) {
    }
}
