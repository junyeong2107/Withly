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
            assertEquals(get(path),get(path+"?sort=id&limit=100"));
            for(String sort:List.of("id","name")){
                var ids=new LinkedHashSet<String>();
                String cursor="";
                var all=get(path+"?sort="+sort);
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
    void unreleasedEvidenceIsNotDiscoverable() throws Exception {
        assertEquals("withly_test",db.queryForObject("SELECT DATABASE()",String.class));
        String id=UUID.randomUUID().toString();
        db.update("""
            INSERT INTO catalog_item(id,name,item_type,known_conditions,source_kind,edition,rights)
            VALUES(?,?,'ai',JSON_ARRAY(),'unknown','draft','unknown')
            """,id,id);
        try {
            assertTrue(get(ITEMS+"?q="+id).isEmpty());
            read(ITEMS+"/"+id,404);
            read(ITEMS+"?cursor="+id,404);
            var rejected=assertThrows(org.springframework.dao.DataAccessException.class,
                    ()->db.update("UPDATE catalog_item SET released=1 WHERE id=?",id));
            assertEquals(3819,((java.sql.SQLException)rejected.getMostSpecificCause()).getErrorCode());
        } finally {
            db.update("DELETE FROM catalog_item WHERE id=?",id);
        }
    }
}
