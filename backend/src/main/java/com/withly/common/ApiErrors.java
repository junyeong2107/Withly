package com.withly.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletResponse;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class ApiErrors {
    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Body(String code, String message, Long currentRevision) {}

    @ExceptionHandler(Exception.class)
    ResponseEntity<Body> handle(Exception e, HttpServletResponse response) {
        String trace = UUID.randomUUID().toString();
        response.setHeader("X-Request-Id", trace);
        Problem error;
        if (e instanceof Problem p) error = p;
        else if (e instanceof org.springframework.beans.BeanInstantiationException && (e.getCause() instanceof Problem || e.getCause() instanceof IllegalArgumentException)) error = Problem.invalid();
        else if (e instanceof org.springframework.http.converter.HttpMessageNotReadableException) error = Problem.invalid();
        else if (e instanceof ErrorResponse web && web.getStatusCode().is4xxClientError()) {
            error = web.getStatusCode().value() == 404 ? Problem.missing() : Problem.invalid();
        } else error = Problem.failure();
        log.warn("request={} code={} exception={}", trace, error.code, e.getClass().getSimpleName());
        return ResponseEntity.status(error.status).body(new Body(error.code, error.getMessage(), error.revision));
    }
}
