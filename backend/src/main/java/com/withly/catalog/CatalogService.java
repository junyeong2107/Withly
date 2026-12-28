package com.withly.catalog;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.withly.common.Checks;
import com.withly.common.Listing;
import com.withly.common.Problem;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import org.springframework.data.domain.PageRequest;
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

    public List<Item> search(Listing query,String type) {
        if (type!=null) category(type);
        String anchor=query.cursor()==null ? "" : visible(query.cursor(),type,query.q()).name;
        return repository.search(type,query.q(),query.sort(),query.cursor(),anchor,
                PageRequest.of(0,query.limit()+1)).stream().map(this::view).toList();
    }

    public Item item(String id) {
        return view(visible(Checks.id(id),null,""));
    }

    private CatalogItem visible(String id,String type,String q) {
        return repository.findVisible(id,type,q).orElseThrow(Problem::missing);
    }

    private Item view(CatalogItem row) {
        var source=new Source(row.sourceKind,row.rights,row.checkedOn,row.edition,row.region);
        return new Item(row.id,row.name,row.itemType,row.version,List.copyOf(row.knownConditions),source);
    }
}
