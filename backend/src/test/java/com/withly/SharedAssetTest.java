package com.withly;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.withly.asset.AssetService;
import com.withly.environment.EnvironmentService;
import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.stream.Stream;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class SharedAssetTest {
    @Autowired JdbcTemplate sql;
    @Autowired AssetService assets;
    @Autowired EnvironmentService spaces;
    @Autowired ObjectMapper json;
    @Autowired TransactionTemplate tx;
    @LocalServerPort int port;
    final HttpClient client=HttpClient.newHttpClient();

    @BeforeEach
    void isolated(){
        assertEquals("withly_test",sql.queryForObject("SELECT DATABASE()",String.class));
    }

    private String key(){ return UUID.randomUUID().toString(); }
    private String createAsset(){
        return assets.register(new AssetService.Input("공용 의자 🎶","physical"),key()).id();
    }
    private String createRoom(){
        return spaces.create(new EnvironmentService.Setup("독서",key()),key()).id();
    }

    private HttpResponse<String> call(String verb,String path,String body,String key,int version) throws Exception {
        var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/v1"+path))
                .header("Content-Type","application/json")
                .header("Idempotency-Key",key)
                .header("If-Match","\""+version+"\"")
                .method(verb,HttpRequest.BodyPublishers.ofString(body)).build();
        return client.send(request,HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void contractsAndErrors() throws Exception {
        String first=key();
        String body="{\"name\":\"한글 의자 🪑\",\"type\":\"physical\"}";
        var created=call("POST","/assets",body,first,0);
        assertEquals(201,created.statusCode(),created.body());
        assertEquals(created.body(),call("POST","/assets",body,first,0).body());
        assertEquals(409,call("POST","/assets",body.replace("의자","화분"),first,0).statusCode());
        var result=json.readTree(created.body());
        var found=call("GET","/assets/"+result.get("id").asText(),"",key(),0);
        assertEquals(result,json.readTree(found.body()));
        assertEquals("한글 의자 🪑",result.get("name").asText());
        for(String invalid:List.of("{}","{","null",body.replace("physical","etc"),
                body.replace("한글 의자 🪑","   "),body.replace("한글 의자 🪑","x".repeat(101)),
                body.replace("name","owner"),body.replace("\"한글 의자 🪑\"","123"))){
            var error=call("POST","/assets",invalid,key(),0);
            assertEquals(400,error.statusCode(),error.body());
            assertEquals("INVALID_INPUT",json.readTree(error.body()).path("code").asText());
            assertTrue(error.headers().firstValue("X-Request-Id").isPresent());
        }
        assertEquals(400,call("GET","/assets?limit=0","",key(),0).statusCode());
        assertEquals(400,call("GET","/assets?sort=xxx","",key(),0).statusCode());
        assertEquals(404,call("GET","/assets/"+key(),"",key(),0).statusCode());
        assertEquals(400,call("POST","/environments","{}",key(),0).statusCode());
        var rows=call("GET","/assets?limit=1&sort=name","",key(),0);
        assertEquals(1,json.readTree(rows.body()).size());
    }

    @Test
    void sharedRoleAndDetach() throws Exception {
        String asset=createAsset(), a=createRoom(), b=createRoom();
        String prefix="/environments/"+a;
        String changes=prefix+"/assets";
        String body=json.writeValueAsString(new EnvironmentService.Link(asset,"독서 의자"));
        String token=key();
        var reply=call("POST",changes,body,token,0);
        assertEquals(201,reply.statusCode(),reply.body());
        assertEquals("\"1\"",reply.headers().firstValue("ETag").orElseThrow());
        assertEquals(reply.body(),call("POST",changes,body,token,0).body());
        assertEquals(409,call("POST",changes,body,key(),1).statusCode());
        assertEquals(409,call("DELETE",changes+"/"+asset,"",key(),0).statusCode());
        assertEquals(400,call("POST",changes,body.replace("독서 의자"," "),key(),1).statusCode());
        assertEquals(404,call("POST",changes,body.replace(asset,key()),key(),1).statusCode());
        spaces.link(b,new EnvironmentService.Link(asset,"촬영 소품"),key(),0);
        assertEquals(204,call("DELETE",changes+"/"+asset,"",key(),1).statusCode());
        assertEquals(404,call("DELETE",changes+"/"+asset,"",key(),2).statusCode());
        assertTrue(spaces.get(a).assets().isEmpty());
        assertEquals(2,spaces.get(a).revision());
        assertEquals("촬영 소품",spaces.get(b).assets().getFirst().role());
        assertEquals(asset,assets.get(asset).id());
        assertThrows(Exception.class,()->sql.update("DELETE FROM asset WHERE id=?",asset));
    }

    @Test
    void ownerAndConstraints() throws Exception {
        String other=key(), space=createRoom(), asset=key();
        sql.update("INSERT INTO workspace(id) VALUES (?)",other);
        sql.update("INSERT INTO asset(id,workspace_id,name,kind) VALUES(?,?,?,?)",asset,other,"private","ai");
        var result=call("GET","/assets/"+asset,"",key(),0);
        assertEquals(404,result.statusCode());
        assertFalse(result.body().contains("private"));
        assertEquals(404,call("POST","/environments/"+space+"/assets",
                json.writeValueAsString(new EnvironmentService.Link(asset,"hidden")),key(),0).statusCode());
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class,()->sql.update(
                "INSERT INTO membership VALUES(UUID(),'local',?,?,?)",space,asset,"foreign"));
        assertThrows(org.springframework.dao.DataAccessException.class,()->sql.update(
                "INSERT INTO asset(id,workspace_id,name,kind) VALUES(UUID(),'local','  ','physical')"));
        assertThrows(org.springframework.dao.DataAccessException.class,()->sql.update(
                "INSERT INTO asset(id,workspace_id,name,kind) VALUES(UUID(),'local',NULL,'physical')"));
        assertEquals(0,spaces.get(space).revision());
    }

    @Test
    void rollbackAndReplay(){
        String room=createRoom(),id=createAsset(),token=key();
        var request=new EnvironmentService.Link(id,"재시도");
        assertThrows(IllegalStateException.class,()->tx.executeWithoutResult(status->{
            spaces.link(room,request,token,0);
            assertEquals(1,spaces.get(room).assets().size());

            throw new IllegalStateException("rollback");
        }));
        assertEquals(0,spaces.get(room).revision());
        assertTrue(spaces.get(room).assets().isEmpty());
        assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM request_receipt WHERE request_key=?",Integer.class,token));
        assertEquals(1,spaces.link(room,request,token,0).revision());
    }

    @Test
    void concurrentLinks() throws Exception {
        String id=createAsset();
        for(boolean sameKey:List.of(true,false)){
            String room=createRoom(),token=key();
            var barrier=new CyclicBarrier(2);
            try(var pool=Executors.newFixedThreadPool(2)){
                Callable<Integer> send=()->{
                    barrier.await(10,TimeUnit.SECONDS);
                    return call("POST","/environments/"+room+"/assets",
                            json.writeValueAsString(new EnvironmentService.Link(id,"독서")),sameKey?token:key(),0).statusCode();
                };
                var x=pool.submit(send);
                var y=pool.submit(send);
                assertEquals(sameKey?List.of(201,201):List.of(201,409),
                        Stream.of(x.get(30,TimeUnit.SECONDS),y.get(30,TimeUnit.SECONDS)).sorted().toList());
            }
            assertEquals(1,spaces.get(room).assets().size());
            assertEquals(1,spaces.get(room).revision());
        }
    }
}
