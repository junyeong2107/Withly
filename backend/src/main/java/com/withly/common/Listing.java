package com.withly.common;

import java.util.List;
import java.util.function.Function;
import org.springframework.http.ResponseEntity;

public record Listing(String q, String cursor, Integer limit, String sort) {
    public Listing {
        if (q != null && q.length()>100) throw Problem.invalid();
        q = q == null ? "" : q.strip();
        sort = sort == null ? "id" : sort;
        limit = limit == null ? 20 : limit;
        if (limit < 1 || limit > 100 || !List.of("id","name").contains(sort)) {
            throw Problem.invalid();
        }
        if (cursor != null) cursor = Checks.id(cursor);
    }

    public <T> ResponseEntity<List<T>> respond(List<T> rows, Function<T,String> identify) {
        var response = ResponseEntity.ok();
        if (rows.size()>limit) response.header("Next-Cursor", identify.apply(rows.get(limit-1)));
        return response.body(rows.stream().limit(limit).toList());
    }
}
