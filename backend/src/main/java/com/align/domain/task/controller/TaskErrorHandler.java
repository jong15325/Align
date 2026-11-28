package com.align.domain.task.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import com.align.domain.tag.service.TagService.TagValidationException;
import com.align.domain.task.service.TaskService.TaskNotFoundException;
import com.align.domain.task.service.TaskService.TaskParentConflictException;
import com.align.domain.task.service.TaskService.TaskValidationException;
import com.align.domain.task.service.TaskService.TaskVersionConflictException;
import com.fasterxml.jackson.annotation.JsonInclude;

@RestControllerAdvice(assignableTypes = TaskController.class)
public class TaskErrorHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<TaskErrorResponse> invalidField(MethodArgumentNotValidException exception) {
        return badRequest(exception.getBindingResult().getAllErrors().getFirst().getDefaultMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<TaskErrorResponse> invalidBody() {
        return badRequest("요청 본문의 JSON 형식과 필드 값을 확인하세요.");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<TaskErrorResponse> invalidNumber(MethodArgumentTypeMismatchException exception) {
        return badRequest("version".equals(exception.getName()) ? "할 일 버전은 정수여야 합니다." : "할 일 ID는 정수여야 합니다.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<TaskErrorResponse> invalidInput(ResponseStatusException exception) {
        return error(exception.getStatusCode(), "INVALID_REQUEST", exception.getReason(), null);
    }

    @ExceptionHandler(TaskValidationException.class)
    public ResponseEntity<TaskErrorResponse> invalidTask(TaskValidationException exception) {
        return badRequest(exception.getMessage());
    }

    @ExceptionHandler(TagValidationException.class)
    public ResponseEntity<TaskErrorResponse> invalidTags(TagValidationException exception) {
        return badRequest(exception.getMessage());
    }

    @ExceptionHandler(TaskNotFoundException.class)
    public ResponseEntity<TaskErrorResponse> taskNotFound() {
        return error(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "할 일을 찾을 수 없습니다.", null);
    }

    @ExceptionHandler(TaskVersionConflictException.class)
    public ResponseEntity<TaskErrorResponse> taskConflict(TaskVersionConflictException exception) {
        return error(HttpStatus.CONFLICT, "TASK_VERSION_CONFLICT", "할 일이 변경되었습니다. 최신 상태를 확인한 후 다시 시도하세요.",
            exception.getCurrentVersion());
    }

    @ExceptionHandler(TaskParentConflictException.class)
    public ResponseEntity<TaskErrorResponse> parentConflict(TaskParentConflictException exception) {
        Long parentId = exception.getParentId();
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new TaskErrorResponse(HttpStatus.CONFLICT.value(),
            "연결 일정이 변경되었습니다. 최신 상태를 확인한 후 다시 시도하세요.", "TASK_PARENT_CONFLICT",
            exception.getCurrentVersion(), parentId == null ? null : parentId.toString()));
    }

    private ResponseEntity<TaskErrorResponse> badRequest(String message) {
        return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", message, null);
    }

    private ResponseEntity<TaskErrorResponse> error(HttpStatusCode status, String code, String message, Long currentVersion) {
        return ResponseEntity.status(status).body(new TaskErrorResponse(status.value(), message, code, currentVersion, null));
    }

    public record TaskErrorResponse(int status, String message, String code,
                                    @JsonInclude(JsonInclude.Include.NON_NULL) Long currentVersion,
                                    @JsonInclude(JsonInclude.Include.NON_NULL) String parentId) {
    }
}
