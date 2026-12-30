package com.withly.catalog;

import com.withly.common.Listing;
import com.withly.common.Problem;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.util.MultiValueMap;

record CatalogQuery(Listing page, String categoryCursor, Set<String> types, Set<String> kinds, Set<String> purposes) {
    private static final Pattern SPACE = Pattern.compile("(?U)\\s+");
    static CatalogQuery parse(MultiValueMap<String,String> params, boolean items) {
        for (var key : params.keySet()) {
            if (!List.of("q","cursor","limit","sort").contains(key) &&
                    !(items && List.of("type","kind","purpose").contains(key))) throw Problem.invalid();
        }
        String limit = single(params,"limit");
        if (limit != null && !limit.matches("[0-9]{1,3}")) throw Problem.invalid();
        String q = single(params,"q");
        if (q != null && q.length()>100) throw Problem.invalid();
        if (items && q != null) {
            q = SPACE.matcher(q).replaceAll("");
            if (q.isEmpty()) throw Problem.invalid();
        }
        // Validate cardinality once. Listing accepts item UUIDs, not category codes.
        String cursor = single(params,"cursor");
        var page = new Listing(q,items ? cursor : null,
                limit==null ? null : Integer.valueOf(limit),single(params,"sort"));
        return new CatalogQuery(page,items ? null : cursor,filters(params,"type"),filters(params,"kind"),filters(params,"purpose"));
    }

    private static String single(MultiValueMap<String,String> params,String key) {
        if (!params.containsKey(key)) return null;
        if (params.get(key).size()!=1 || params.getFirst(key).isBlank()) throw Problem.invalid();
        return params.getFirst(key);
    }

    private static Set<String> filters(MultiValueMap<String,String> params,String key) {
        var values=params.getOrDefault(key,List.of());
        if (values.size()>40 || values.stream().anyMatch(v->!v.matches("[a-z][a-z0-9-]{0,39}"))) {
            throw Problem.invalid();
        }
        return Set.copyOf(values);
    }

    void validate(List<CatalogOptions.Label> typesAvailable, List<CatalogOptions.Kind> branches, List<CatalogOptions.Label> goals) {
        for (String id:types) {
            if (typesAvailable.stream().noneMatch(t->t.id().equals(id))) throw Problem.invalid();
        }
        for (String id:kinds) {
            if (branches.stream().noneMatch(k->k.id().equals(id) &&
                    (types.isEmpty() || types.contains(k.parent())))) throw Problem.invalid();
        }
        for (String id:purposes) {
            if (goals.stream().noneMatch(p->p.id().equals(id))) throw Problem.invalid();
        }
    }
}
