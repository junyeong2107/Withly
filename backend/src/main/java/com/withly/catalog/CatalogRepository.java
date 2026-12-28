package com.withly.catalog;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface CatalogRepository extends Repository<CatalogItem,String> {
    String MATCH = """
        select i from CatalogItem i where i.released=true
        and (:type is null or i.itemType=:type)
        and (locate(:q,i.name)>0 or locate(:q,i.version)>0)
        """;

    @Query(MATCH + " and i.id=:id")
    Optional<CatalogItem> findVisible(String id, String type, String q);

    @Query(MATCH + """
        and (:cursor is null or (:sort='id' and i.id>:cursor)
          or (:sort='name' and (i.name>:anchor or (i.name=:anchor and i.id>:cursor))))
        order by case when :sort='name' then i.name else i.id end, i.id
        """)
    List<CatalogItem> search(String type,String q,String sort,String cursor,String anchor,Pageable page);
}
