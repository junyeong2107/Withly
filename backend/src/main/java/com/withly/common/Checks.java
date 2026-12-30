package com.withly.common;

import java.util.UUID;

public final class Checks {
    private Checks() {}

    public static String id(String input) {
        if (input == null) throw Problem.invalid();
        try {
            String canonical = UUID.fromString(input).toString();
            if (canonical.equalsIgnoreCase(input)) return canonical;
        } catch (IllegalArgumentException ignored) {
            // All malformed identifiers use the same public error.
        }
        throw Problem.invalid();
    }

    public static String text(String input, int max) {
        if (input == null || input.isBlank() || input.length()>max ||
                input.chars().anyMatch(Character::isISOControl)) throw Problem.invalid();
        return input.strip();
    }

    public static long revision(String header) {
        if (!header.matches("\"[0-9]{1,18}\"")) throw Problem.invalid();
        return Long.parseLong(header.substring(1, header.length()-1));
    }
}
