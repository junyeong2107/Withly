package com.withly.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Single private workspace. Never resolve scope from an HTTP input.
@Component
public record Workspace(@Value("${withly.workspace}") String id) {}
