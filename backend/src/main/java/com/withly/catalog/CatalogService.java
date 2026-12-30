package com.withly.catalog;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.withly.common.Checks;
import com.withly.common.Listing;
import com.withly.common.Problem;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class CatalogService {
    public record Category(String id, String name) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Source(String kind, String rights, LocalDate checkedOn, String edition, String region) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Item(String id,String name,String type,String version,List<String> conditions,Source source) {}

    private static final List<Category> TYPES=List.of(
            new Category("physical","물리적 제품"), new Category("software","일반 소프트웨어"),
            new Category("ai","AI 도구"), new Category("service","디지털 서비스"));

    private final CatalogRepository repository;

    CatalogService(CatalogRepository repository) {
        this.repository=repository;
    }

    public List<Category> categories(Listing query,String cursor) {
        var order=Comparator.comparing(Category::id);
        if (query.sort().equals("name")) order=Comparator.comparing(Category::name).thenComparing(order);
        var rows=TYPES.stream()
                .filter(c->c.name().contains(query.q()) || c.id().contains(query.q().toLowerCase(java.util.Locale.ROOT)))
                .sorted(order).toList();
        if (cursor==null) return rows;
        var anchor=category(cursor);
        int index=rows.indexOf(anchor);
        if (index<0) throw Problem.missing();
        return rows.subList(index+1,rows.size());
    }

    private Category category(String id) {
        return TYPES.stream().filter(c->c.id().equals(id)).findFirst().orElseThrow(Problem::invalid);
    }

    public CatalogOptions explore() {
        var kinds=repository.visibleKinds();
        return new CatalogOptions(typesFor(kinds),kinds,repository.visiblePurposes(),repository.examples());
    }

    private List<CatalogOptions.Label> typesFor(List<CatalogOptions.Kind> kinds) {
        return TYPES.stream().filter(t->kinds.stream().anyMatch(k->k.parent().equals(t.id())))
                .map(t->new CatalogOptions.Label(t.id(),t.name())).toList();
    }

    public List<Item> search(CatalogQuery query) {
        var branches = query.types().isEmpty() && query.kinds().isEmpty()
                ? List.<CatalogOptions.Kind>of() : repository.visibleKinds();
        var goals = query.purposes().isEmpty() ? List.<CatalogOptions.Label>of() : repository.visiblePurposes();
        query.validate(typesFor(branches),branches,goals);
        var cursor=query.page().cursor();
        var anchor=cursor==null ? null : repository.findVisible(cursor,query).orElseThrow(Problem::missing);
        return repository.search(query,anchor).stream().map(this::view).toList();
    }

    public Item item(String id) {
        return visibleItem(id).orElseThrow(Problem::missing);
    }

    public java.util.Optional<Item> visibleItem(String id) {
        var plain=CatalogQuery.parse(new org.springframework.util.LinkedMultiValueMap<>(),true);
        return repository.findVisible(Checks.id(id),plain).map(this::view);
    }

    private Item view(CatalogItem row) {
        var source=new Source(row.sourceKind,row.rights,row.checkedOn,row.edition,row.region);
        return new Item(row.id,row.name,row.itemType,row.version,List.copyOf(row.knownConditions),source);
    }
}
