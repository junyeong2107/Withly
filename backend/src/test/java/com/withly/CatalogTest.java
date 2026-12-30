package com.withly;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class CatalogTest {
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @LocalServerPort int port;
    final HttpClient client=HttpClient.newHttpClient();
    static final String ITEMS="/items";

    private HttpResponse<String> read(String path,int expected) throws Exception {
        var uri=URI.create("http://127.0.0.1:"+port+"/api/v1/catalog"+path);
        var result=client.send(HttpRequest.newBuilder(uri).GET().build(),HttpResponse.BodyHandlers.ofString());
        assertEquals(expected,result.statusCode(),path+" "+result.body());
        if (expected>=400) {
            UUID.fromString(result.headers().firstValue("X-Request-Id").orElseThrow());
            assertEquals(expected==400 ? "INVALID_INPUT":"NOT_FOUND",json.readTree(result.body()).path("code").asString());
        }
        return result;
    }

    private JsonNode get(String path) throws Exception {
        return json.readTree(read(path,200).body());
    }

    private String search(String term){
        return "?q="+URLEncoder.encode(term,StandardCharsets.UTF_8);
    }

    @Test
    void fixtureContractAndUnknowns() throws Exception {
        var expected=new HashSet<>(List.of("physical","software","ai","service"));
        assertEquals(4,get("/categories").size());
        for(var category:get("/categories")){
            String type=category.path("id").asString();
            assertTrue(expected.remove(type));
            var rows=get(ITEMS+"?type="+type);
            assertFalse(rows.isEmpty());
            for(var row:rows){
                assertEquals(type,row.path("type").asString());
                assertEquals("fixture",row.at("/source/kind").asString());
                assertTrue(row.at("/source/rights").asString().contains("가상"));
                assertEquals(row,get(ITEMS+"/"+row.path("id").asString()));
                assertTrue(get(ITEMS+search(row.path("name").asString())+"&type="+type).size()>0);
                assertFalse(row.has("workspaceId"));
            }
        }
        assertTrue(expected.isEmpty());
        assertEquals(1,get(ITEMS+search("sl-3")).size());
        assertFalse(get(ITEMS+"?type=ai").get(0).has("version"));
        var service=get(ITEMS+"?type=service").get(0);
        assertTrue(service.path("conditions").isEmpty());
        assertFalse(service.path("source").has("checkedOn"));
        for(String term:List.of("없는 모델","%","_","a'b","x".repeat(100))) {
            assertEquals(0,get(ITEMS+search(term)).size());
        }
    }

    @Test
    void traversalAndTies() throws Exception {
        for(String path:List.of(ITEMS,"/categories")){
            assertEquals(get(path+"?sort=id&limit=20"),get(path));
            for(String sort:List.of("id","name")){
                var ids=new LinkedHashSet<String>();
                String cursor="";
                var all=get(path+"?limit=100&sort="+sort);
                for(var row:all){
                    var reply=read(path+"?sort="+sort+"&limit=1"+cursor,200);
                    var page=json.readTree(reply.body());
                    assertEquals(1,page.size());
                    assertEquals(row,page.get(0));
                    String id=row.path("id").asString();
                    assertTrue(ids.add(id));
                    cursor="&cursor="+id;
                    assertEquals(ids.size()<all.size()?Optional.of(id):Optional.empty(),
                            reply.headers().firstValue("Next-Cursor"));
                }
                assertTrue(get(path+"?sort="+sort+cursor).isEmpty());
            }
            for(String bad:List.of("limit=0","limit=101","limit=-1","limit=1.2","limit=","limit=1&limit=2",
                    "sort=cost","sort=","cursor=invalid","q=%20","q="+"a".repeat(101),"owner=other")){
                read(path+"?"+bad,400);
            }
        }
        var first=read(ITEMS+search("솔잎")+"&type=physical&sort=name&limit=1",200);
        var anchor=first.headers().firstValue("Next-Cursor").orElseThrow();
        read(ITEMS+"?type=ai&cursor="+anchor,404);
        read(ITEMS+"?q=SL-3&cursor="+anchor,404);
        read("/categories?q=ai&cursor=physical",404);
        var second=get(ITEMS+search("솔잎")+"&type=physical&sort=name&limit=1&cursor="+anchor);
        assertEquals("SL-3",second.get(0).path("version").asString());
        assertNotEquals(anchor,second.get(0).path("id").asString());
        assertEquals(1,get("/categories"+search("도구")).size());
        assertTrue(get("/categories?q=zzz").isEmpty());
        read("/categories?type=ai",400);
        read(ITEMS+"?type=other",400);
        read(ITEMS+"/bad",400);
        read(ITEMS+"/"+UUID.randomUUID(),404);
        read(ITEMS+"?cursor="+UUID.randomUUID(),404);
    }

    @Test
    void categoryCursorIsOneNonBlankCategoryCode() throws Exception {
        var rows=get("/categories?sort=id");
        var first=read("/categories?sort=id&limit=1",200);
        var code=first.headers().firstValue("Next-Cursor").orElseThrow();
        assertEquals(rows.get(0).path("id").asString(),code);
        assertEquals(rows.get(1),get("/categories?sort=id&limit=1&cursor="+code).get(0));
        for (String bad:List.of("cursor=","cursor=%20","cursor=unknown","cursor="+UUID.randomUUID(),
                "cursor="+code+"&cursor="+code,"cursor="+code+"&cursor=software",
                "cursor="+code+"&cursor=","cursor=&cursor="+code)) {
            read("/categories?"+bad,400);
        }
        read("/categories?q=ai&cursor=physical",404);
    }

    @Test
    void unreleasedEvidenceIsNotDiscoverable() throws Exception {
        assertEquals("withly_test",db.queryForObject("SELECT DATABASE()",String.class));
        String id=UUID.randomUUID().toString();
        String kind="k-"+id;
        String purpose="p-"+id;
        String alias="alias-"+id;
        String shared=ITEMS+search("SL-3");
        var publicRows=get(shared);
        assertEquals(1,publicRows.size());
        db.update("""
            INSERT INTO catalog_item(id,name,item_type,known_conditions,source_kind,edition,rights)
            VALUES(?,?,'ai',JSON_ARRAY(),'unknown','draft','unknown')
            """,id,id);
        try {
            db.update("INSERT INTO catalog_kind(id,name,item_type) VALUES(?,?,'ai')",kind,kind);
            db.update("INSERT INTO catalog_purpose(id,name) VALUES(?,?)",purpose,purpose);
            db.update("INSERT INTO catalog_item_kind(item_id,kind_id,item_type) VALUES(?,?,'ai')",id,kind);
            db.update("INSERT INTO catalog_item_purpose(item_id,purpose_id) VALUES(?,?)",id,purpose);
            db.update("INSERT INTO catalog_term(item_id,term) VALUES(?,?),(?,?)",id,alias,id,"SL-3");

            assertTrue(get(ITEMS+search(id)).isEmpty());
            assertTrue(get(ITEMS+search(alias)).isEmpty());
            assertEquals(publicRows,get(shared));
            var menu=get("/categories?view=explore");
            for(var option:menu.path("kinds")) assertNotEquals(kind,option.path("id").asString());
            for(var option:menu.path("purposes")) assertNotEquals(purpose,option.path("id").asString());
            for(var example:menu.path("examples")) assertNotEquals(alias,example.asString());
            read(ITEMS+"?kind="+kind,400);
            read(ITEMS+"?purpose="+purpose,400);
            read(ITEMS+"/"+id,404);
            read(ITEMS+"?cursor="+id,404);
            read(shared+"&cursor="+id,404);
            var rejected=assertThrows(org.springframework.dao.DataAccessException.class,
                    ()->db.update("UPDATE catalog_item SET released=1 WHERE id=?",id));
            assertEquals(3819,((java.sql.SQLException)rejected.getMostSpecificCause()).getErrorCode());
        } finally {
            db.update("DELETE FROM catalog_term WHERE item_id=?",id);
            db.update("DELETE FROM catalog_item_kind WHERE item_id=?",id);
            db.update("DELETE FROM catalog_item_purpose WHERE item_id=?",id);
            db.update("DELETE FROM catalog_kind WHERE id=?",kind);
            db.update("DELETE FROM catalog_purpose WHERE id=?",purpose);
            db.update("DELETE FROM catalog_item WHERE id=?",id);
        }
    }

    @Test
    void discoveryFiltersAndPaginationUseTheWholePublicSet() throws Exception {
        var menu=get("/categories?view=explore");
        assertEquals(4,menu.path("types").size());
        assertEquals(20,menu.path("kinds").size());
        assertEquals(6,menu.path("purposes").size());
        assertEquals(6,menu.path("examples").size());
        for(var example:menu.path("examples")) assertFalse(get(ITEMS+search(example.asString())).isEmpty());
        for(var kind:menu.path("kinds")) {
            String parent=kind.path("parent").asString();
            var hits=get(ITEMS+"?kind="+kind.path("id").asString());
            assertFalse(hits.isEmpty());
            for(var hit:hits) assertEquals(parent,hit.path("type").asString());
        }
        for(var purpose:menu.path("purposes")) {
            assertFalse(get(ITEMS+"?purpose="+purpose.path("id").asString()).isEmpty());
        }
        assertEquals(get(ITEMS+search("영상 편집")),get(ITEMS+search(" 영상   편 집 ")));
        assertEquals(get(ITEMS+search("CloudStorage")),get(ITEMS+search("cLOud  storage")));
        assertFalse(get(ITEMS+search("CloudStorage")).isEmpty());
        assertEquals(1,get(ITEMS+search("NT-1")).size());
        assertTrue(get(ITEMS+"?kind=camera&purpose=living").isEmpty());
        var types=new HashSet<String>();
        var ids=new HashSet<String>();
        for (var i:get(ITEMS+"?purpose=media&limit=100")) {
            assertTrue(ids.add(i.path("id").asString()));
            types.add(i.path("type").asString());
        }
        assertEquals(Set.of("physical","software","ai","service"),types);
        String filter="?type=physical&type=software&kind=camera&kind=editor&purpose=music&purpose=media";
        for(var order:List.of("id","name")) {
            String first=ITEMS+filter+"&sort="+order;
            var whole=get(first);
            assertTrue(whole.size()>=4);
            int position=0;
            String key="";
            do {
                var response=read(first+"&limit=2"+key,200);
                for(var item:json.readTree(response.body())) assertEquals(whole.get(position++),item);
                key=response.headers().firstValue("Next-Cursor").map(id->"&cursor="+id).orElse("");
                assertTrue(position<=whole.size());
            } while(!key.isEmpty());
            assertEquals(whole.size(),position);
        }
        for(String bad:List.of("type=missing","type=ai&type=","kind=no-such","purpose=unknown","purpose=",
                "type=ai&kind=editor","q=a&q=b","type=ai,software","kind=CAMERA","kind=%25","kind=camera&sort=price")) {
            read(ITEMS+"?"+bad,400);
        }
        assertEquals(get(ITEMS+"?kind=camera"),get(ITEMS+"?kind=camera&kind=camera"));
        read("/categories?view=explore&sort=id",400);
        read("/categories?view=hidden",400);
        String hiddenAnchor=get(ITEMS+"?kind=camera").get(0).path("id").asString();
        read(ITEMS+"?purpose=study&cursor="+hiddenAnchor,404);
    }
}
