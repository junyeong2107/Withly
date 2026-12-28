package com.withly.common;

public class Problem extends RuntimeException {
    final int status;
    final String code;
    final Long revision;

    private Problem(int status, String code, String message, Long revision) {
        super(message);
        this.status = status;
        this.code = code;
        this.revision = revision;
    }

    public static Problem missing() {
        return new Problem(404, "NOT_FOUND", "요청한 항목을 찾지 못했습니다.", null);
    }

    public static Problem invalid() {
        return new Problem(400, "INVALID_INPUT", "항목과 요청 형식을 확인하세요.", null);
    }

    public static Problem conflict(String code, String message, Long revision) {
        return new Problem(409, code, message, revision);
    }

    public static Problem failure() {
        return new Problem(500, "SAVE_FAILED", "처리하지 못했습니다. 같은 요청으로 다시 시도하세요.", null);
    }
}
