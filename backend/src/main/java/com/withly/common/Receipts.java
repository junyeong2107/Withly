package com.withly.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class Receipts {
    private static final String MATCH = " WHERE workspace_id=? AND action_name=? AND request_key=?";
    private static final Pattern KEY = Pattern.compile("[a-zA-Z0-9_-]{1,80}");
    private final Workspace scope;
    private final JdbcTemplate sql;
    private final ObjectMapper json;

    public Receipts(Workspace scope, JdbcTemplate sql, ObjectMapper json) {
        this.scope = scope;
        this.sql = sql;
        this.json = json;
    }

    // Lock this operation key before checking the environment revision.
    @Transactional(propagation = Propagation.MANDATORY)
    public <T> T once(String action, String key, Object body, Class<T> type, Supplier<T> write) {
        if (!KEY.matcher(key).matches()) throw Problem.invalid();
        try {
            String payload = json.writeValueAsString(body);
            sql.update("""
                INSERT INTO request_receipt (workspace_id,action_name,request_key,payload)
                VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE request_key=request_key
                """, scope.id(), action, key, payload);
            var row = sql.queryForMap("SELECT payload,response_json FROM request_receipt" + MATCH + " FOR UPDATE",
                    scope.id(), action, key);
            if (!payload.equals(row.get("payload"))) {
                throw Problem.conflict("KEY_REUSED", "다른 입력에 사용한 요청 키입니다.", null);
            }
            if (row.get("response_json") instanceof String previous) return json.readValue(previous, type);
            T result = write.get();
            sql.update("UPDATE request_receipt SET response_json=?" + MATCH,
                    json.writeValueAsString(result), scope.id(), action, key);
            return result;
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Receipt conversion failed", exception);
        }
    }
}
