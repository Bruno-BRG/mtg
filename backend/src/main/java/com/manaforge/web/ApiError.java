package com.manaforge.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.Map;

/** The error body of every failed API call. errors and unresolved appear only when they have content. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(String message, Map<String, List<String>> errors, List<String> unresolved) {}
