package com.manaforge.web;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;

/** An error the API answers with a fixed status and the {message, errors?, unresolved?} body. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final Map<String, List<String>> errors;
    private final List<String> unresolved;

    private ApiException(HttpStatus status, String message, Map<String, List<String>> errors, List<String> unresolved) {
        super(message);
        this.status = status;
        this.errors = errors;
        this.unresolved = unresolved;
    }

    public static ApiException of(HttpStatus status, String message) {
        return new ApiException(status, message, null, null);
    }

    public static ApiException forbidden(String message) {
        return of(HttpStatus.FORBIDDEN, message);
    }

    public static ApiException notFound(String message) {
        return of(HttpStatus.NOT_FOUND, message);
    }

    public static ApiException conflict(String message) {
        return of(HttpStatus.CONFLICT, message);
    }

    /** A 422 about one field. */
    public static ApiException invalid(String field, String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, message, Map.of(field, List.of(message)), null);
    }

    public static ApiException unprocessable(String message, Map<String, List<String>> errors) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, message, errors, null);
    }

    public HttpStatus status() {
        return status;
    }

    public Map<String, List<String>> errors() {
        return errors;
    }

    public List<String> unresolved() {
        return unresolved;
    }
}
