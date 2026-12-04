package com.manaforge.web;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import jakarta.validation.ConstraintViolationException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.validation.FieldError;

@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ApiError> apiException(ApiException ex) {
        return respond(ex.status(), ex.getMessage(), ex.errors(), ex.unresolved());
    }

    @ExceptionHandler(MatchNotFound.class)
    ResponseEntity<ApiError> matchNotFound(MatchNotFound ex) {
        return respond(HttpStatus.NOT_FOUND, ex.getMessage(), null, null);
    }

    @ExceptionHandler(StaleChoice.class)
    ResponseEntity<ApiError> staleChoice(StaleChoice ex) {
        return respond(HttpStatus.CONFLICT, ex.getMessage(), null, null);
    }

    @ExceptionHandler(IllegalChoice.class)
    ResponseEntity<ApiError> illegalChoice(IllegalChoice ex) {
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), null, null);
    }

    @ExceptionHandler(UnsupportedDeck.class)
    ResponseEntity<ApiError> unsupportedDeck(UnsupportedDeck ex) {
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), null, ex.unresolved());
    }

    @ExceptionHandler(EngineUnavailable.class)
    ResponseEntity<ApiError> engineUnavailable(EngineUnavailable ex) {
        return respond(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage(), null, null);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> invalidBody(MethodArgumentNotValidException ex) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.computeIfAbsent(Names.snake(error.getField()), k -> new ArrayList<>())
                    .add(error.getDefaultMessage());
        }
        return validation(errors);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<ApiError> invalidParameters(HandlerMethodValidationException ex) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        ex.getAllValidationResults().forEach(result -> errors.put(
                Names.snake(result.getMethodParameter().getParameterName()),
                result.getResolvableErrors().stream().map(e -> e.getDefaultMessage()).toList()));
        return validation(errors);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    ResponseEntity<ApiError> constraintViolation(ConstraintViolationException ex) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        ex.getConstraintViolations().forEach(v -> errors.computeIfAbsent(
                Names.snake(v.getPropertyPath().toString()), k -> new ArrayList<>()).add(v.getMessage()));
        return validation(errors);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    ResponseEntity<ApiError> missingParameter(MissingServletRequestParameterException ex) {
        return validation(Map.of(ex.getParameterName(), List.of("This parameter is required.")));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ApiError> unreadableBody(HttpMessageNotReadableException ex) {
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, "The request body is not valid JSON.", null, null);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ApiError> typeMismatch(MethodArgumentTypeMismatchException ex) {
        MethodParameter parameter = ex.getParameter();
        if (parameter.hasParameterAnnotation(PathVariable.class)) {
            return respond(HttpStatus.NOT_FOUND, "Not found.", null, null);
        }
        return validation(Map.of(Names.snake(ex.getName()), List.of("This value has the wrong type.")));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ApiError> notFound(NoResourceFoundException ex) {
        return respond(HttpStatus.NOT_FOUND, "Not found.", null, null);
    }

    @ExceptionHandler(AuthenticationException.class)
    ResponseEntity<ApiError> unauthenticated(AuthenticationException ex) {
        return respond(HttpStatus.UNAUTHORIZED, "Not signed in.", null, null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiError> denied(AccessDeniedException ex) {
        return respond(HttpStatus.FORBIDDEN, "This action is not allowed.", null, null);
    }

    /**
     * The client closed the connection while the response was still streaming, as a match stream does when the
     * browser leaves. Nobody is left to read an answer, and an ApiError body cannot be written to that stream.
     */
    @ExceptionHandler(AsyncRequestNotUsableException.class)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void clientGone(AsyncRequestNotUsableException ex) {
        log.debug("Client closed the connection before the response ended: {}", ex.getMessage());
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> unexpected(Exception ex) {
        log.error("Unhandled error", ex);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong on the server.", null, null);
    }

    private static ResponseEntity<ApiError> validation(Map<String, List<String>> errors) {
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, "The given data was invalid.", errors, null);
    }

    private static ResponseEntity<ApiError> respond(
            HttpStatus status, String message, Map<String, List<String>> errors, List<String> unresolved) {
        return ResponseEntity.status(status).body(new ApiError(message, errors, unresolved));
    }
}
