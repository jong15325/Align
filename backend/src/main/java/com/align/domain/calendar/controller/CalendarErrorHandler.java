package com.align.domain.calendar.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import com.align.domain.calendar.service.CalendarQueryService.InvalidWeekException;

@RestControllerAdvice(assignableTypes = CalendarController.class)
public class CalendarErrorHandler {

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<CalendarErrorResponse> missingParameter() {
        return invalidRequest(HttpStatus.BAD_REQUEST, "조회 날짜를 YYYY-MM-DD 형식으로 입력하세요.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<CalendarErrorResponse> invalidInput(ResponseStatusException exception) {
        return invalidRequest(exception.getStatusCode(), exception.getReason());
    }

    @ExceptionHandler(InvalidWeekException.class)
    public ResponseEntity<CalendarErrorResponse> invalidWeek(InvalidWeekException exception) {
        return invalidRequest(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    private ResponseEntity<CalendarErrorResponse> invalidRequest(HttpStatusCode status, String message) {
        return ResponseEntity.status(status).body(new CalendarErrorResponse(status.value(), message, "INVALID_REQUEST"));
    }

    public record CalendarErrorResponse(int status, String message, String code) {
    }
}
