package com.align.domain.share.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import com.align.domain.share.service.ScheduleShareService.PreviewChangedException;

@RestControllerAdvice(assignableTypes = ScheduleShareController.class)
public class ScheduleShareErrorHandler {

    @ExceptionHandler(PreviewChangedException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public ErrorResponse previewChanged(PreviewChangedException exception) {
        return new ErrorResponse(409, "SHARE_PREVIEW_CHANGED", exception.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalidField(MethodArgumentNotValidException exception) {
        return invalid(exception.getBindingResult().getAllErrors().getFirst().getDefaultMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalidBody() {
        return invalid("요청 본문의 JSON 형식과 필드 값을 확인하세요.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalidHttpValue(ResponseStatusException exception) {
        return invalid(exception.getReason());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalidShare(IllegalArgumentException exception) {
        return invalid(exception.getMessage());
    }

    private static ErrorResponse invalid(String message) {
        return new ErrorResponse(400, "INVALID_REQUEST", message);
    }

    public record ErrorResponse(int status, String code, String message) {
    }
}
