package com.withly.catalog;

import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
class CatalogRepository {
    private final EntityManager database;

    CatalogRepository(EntityManager database) {
        this.database=database;
    }

    private static final String TEXT = """
        AND (LOCATE(:term, REGEXP_REPLACE(i.name,'[[:space:]]+',''))>0
          OR LOCATE(:term, REGEXP_REPLACE(i.version,'[[:space:]]+',''))>0
          OR EXISTS (SELECT 1 FROM catalog_term t WHERE t.item_id=i.id
                     AND LOCATE(:term, REGEXP_REPLACE(t.term,'[[:space:]]+',''))>0))
        """;

    Optional<CatalogItem> findVisible(String id,CatalogQuery filter) {
        return rows(filter,id,null,1).stream().findFirst();
    }

    List<CatalogItem> search(CatalogQuery filter,CatalogItem anchor) {
        return rows(filter,null,anchor,filter.page().limit()+1);
    }

    @SuppressWarnings("unchecked")
    private List<CatalogItem> rows(CatalogQuery filter,String id,CatalogItem anchor,int limit) {
        // Only fixed SQL fragments are appended. All data, including lists, is bound.
        var sql=new StringBuilder("SELECT i.* FROM catalog_item i WHERE i.released=1 ");
        var values=new HashMap<String,Object>();
        if (id!=null) {
            sql.append("AND i.id=:identifier ");
            values.put("identifier",id);
        }
        var page=filter.page();
        if (!page.q().isEmpty()) {
            sql.append(TEXT);
            values.put("term",page.q());
        }
        if (!filter.types().isEmpty()) {
            sql.append(" AND i.item_type IN (:types)");
            values.put("types",filter.types());
        }
        if (!filter.kinds().isEmpty()) {
            sql.append(" AND EXISTS (SELECT 1 FROM catalog_item_kind k WHERE k.item_id=i.id AND k.kind_id IN (:kinds))");
            values.put("kinds",filter.kinds());
        }
        if (!filter.purposes().isEmpty()) {
            sql.append(" AND EXISTS (SELECT 1 FROM catalog_item_purpose p WHERE p.item_id=i.id AND p.purpose_id IN (:purposes))");
            values.put("purposes",filter.purposes());
        }
        boolean names=page.sort().equals("name");
        if (anchor!=null) {
            sql.append(names ? " AND (i.name>:anchor OR (i.name=:anchor AND i.id>:cursor))" : " AND i.id>:cursor");
            if (names) values.put("anchor",anchor.name);
            values.put("cursor",anchor.id);
        }
        sql.append(names ? " ORDER BY i.name,i.id" : " ORDER BY i.id");
        var query=database.createNativeQuery(sql.toString(),CatalogItem.class);
        values.forEach(query::setParameter);
        return query.setMaxResults(limit).getResultList();
    }

    List<CatalogOptions.Kind> visibleKinds() {
        var result=new ArrayList<CatalogOptions.Kind>();
        for (var row:database.createNativeQuery("""
            SELECT k.id,k.name,k.item_type FROM catalog_kind k WHERE EXISTS (
             SELECT 1 FROM catalog_item_kind x JOIN catalog_item i ON i.id=x.item_id
             WHERE x.kind_id=k.id AND i.released=1) ORDER BY k.name,k.id
            """,Object[].class).getResultList()) {
            Object[] r=(Object[])row;
            result.add(new CatalogOptions.Kind((String)r[0],(String)r[1],(String)r[2]));
        }
        return result;
    }

    List<CatalogOptions.Label> visiblePurposes() {
        var result=new ArrayList<CatalogOptions.Label>();
        for (var row:database.createNativeQuery("""
            SELECT p.id,p.name FROM catalog_purpose p WHERE EXISTS (
             SELECT 1 FROM catalog_item_purpose x JOIN catalog_item i ON i.id=x.item_id
             WHERE x.purpose_id=p.id AND i.released=1) ORDER BY p.name,p.id
            """,Object[].class).getResultList()) {
            Object[] r=(Object[])row;
            result.add(new CatalogOptions.Label((String)r[0],(String)r[1]));
        }
        return result;
    }

    List<String> examples() {
        return database.createNativeQuery("""
            SELECT DISTINCT t.term FROM catalog_term t JOIN catalog_item i ON i.id=t.item_id
            WHERE i.released=1 AND t.term IN ('노트북','카메라','영상 편집','문서 작성','AI 코딩','클라우드 저장소')
            """,String.class).getResultList().stream().map(String.class::cast).toList();
    }
}
