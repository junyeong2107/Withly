package com.withly;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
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

    @Test
    void archivedAssetKeepsSharedRolesAndRejectsNewLinks() throws Exception {
        String id=createAsset(), path="/assets/"+id;
        var link=new EnvironmentService.Link(id,"camera");
        String first=createRoom(), second=createRoom(), third=createRoom();
        for (String room : List.of(first,second)) spaces.link(room,link,key(),0);
        assertEquals(400,call("PATCH",path,"{}",key(),0).statusCode());
        assertEquals(400,call("PATCH",path,"{\"type\":null}",key(),0).statusCode());
        assertEquals(200,call("PATCH",path,"{\"model\":\"M\"}",key(),0).statusCode());
        assertEquals(409,call("DELETE",path,null,key(),0).statusCode());
        assertEquals(204,call("DELETE",path,null,key(),1).statusCode());
        assertEquals(409,call("DELETE",path,null,key(),1).statusCode());
        assertEquals(204,call("DELETE",path,null,key(),2).statusCode());
        assertEquals(2,assets.get(id).revision());
        assertEquals("archived",assets.get(id).status());
        assertEquals("M",assets.get(id).model());
        for (String room : List.of(first,second)) assertEquals(List.of(link),spaces.get(room).assets());
        assertEquals(409,call("POST","/environments/"+third+"/assets",json.writeValueAsString(link),key(),0).statusCode());
        assertEquals(409,call("PATCH",path,"{\"name\":\"blocked\"}",key(),2).statusCode());
        spaces.detach(first,id,1);
        assertTrue(spaces.get(first).assets().isEmpty());
        assertEquals(List.of(link),spaces.get(second).assets());
    }

    @Test
    void oldRegistrationReceiptReplaysWithoutOptionalFields() {
        String token=key(), id=createAsset();
        String payload="{\"name\":\"legacy\",\"type\":\"physical\"}";
        String response="{\"id\":\""+id+"\",\"name\":\"legacy\",\"type\":\"physical\",\"revision\":0,\"status\":\"owned\"}";
        sql.update("INSERT INTO request_receipt(workspace_id,action_name,request_key,payload,response_json) VALUES('local','register',?,?,?)",
                token,payload,response);
        try {
            assertEquals(id,assets.register(new AssetService.Input("legacy","physical"),token).id());
            assertThrows(com.withly.common.Problem.class,()->assets.register(new AssetService.Input(
                    "legacy","physical",null,null,"different",null,null,null,null,null),token));
        } finally {
            sql.update("DELETE FROM request_receipt WHERE workspace_id='local' AND action_name='register' AND request_key=?",token);
        }
    }

    @Test
    void privateCatalogItemAndWrongTypeCannotBeRegistered() throws Exception {
        String id=key();
        sql.update("""
            INSERT INTO catalog_item(id,name,item_type,known_conditions,source_kind,edition,rights)
            VALUES(?,?,'ai',JSON_ARRAY(),'unknown','draft','unknown')
            """,id,id);
        try {
            var input=Map.of("name",key(),"type","ai","itemId",id);
            assertEquals(404,call("POST","/assets",json.writeValueAsString(input),key(),0).statusCode());
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM asset WHERE item_id=?",Integer.class,id));
        } finally {
            sql.update("DELETE FROM catalog_item WHERE id=?",id);
        }
        var item=sql.queryForMap("SELECT id,item_type FROM catalog_item WHERE released=1 LIMIT 1");
        var body=Map.of("name",key(),"type","ai".equals(item.get("item_type"))?"physical":"ai","itemId",item.get("id"));
        assertEquals(400,call("POST","/assets",json.writeValueAsString(body),key(),0).statusCode());
    }

    private String route(String id) { return "/environments/"+id; }

    @Test
    void configurationIsScopedAndDetachIsLocal() throws Exception {
        String a=createAsset(), b=createAsset(), first=createRoom(), second=createRoom();
        var link=new EnvironmentService.Link(a,"first");
        spaces.link(first,link,key(),0);
        spaces.link(first,new EnvironmentService.Link(b,"target"),key(),1);
        var shared=spaces.link(second,new EnvironmentService.Link(a,"other"),key(),0);
        var task=new EnvironmentService.Task("read",List.of(),List.of(a,b));
        var kinds=List.of("installed","connected","depends","uses");
        var edges=kinds.stream().map(k->new EnvironmentService.Relation(a,b,k)).toList();
        var role=new EnvironmentService.Link(a,"reader");
        var data=new EnvironmentService.Configuration(key(),key(),List.of(task),edges,List.of(role));
        var reply=call("PATCH",route(first),json.writeValueAsString(data),key(),2);
        assertEquals(200,reply.statusCode(),reply.body());
        assertEquals("\"3\"",reply.headers().firstValue("ETag").orElseThrow());
        var result=spaces.get(first);
        assertEquals(data.purpose(),result.purpose());
        assertEquals(data.name(),result.name());
        assertEquals(edges,result.relations());
        assertTrue(result.assets().contains(role));
        assertEquals(List.of(task),result.tasks());
        assertEquals(result,json.readValue(call("GET",route(first),null,key(),0).body(),EnvironmentService.View.class));
        assertEquals(200,call("PATCH",route(first),json.writeValueAsString(data),key(),3).statusCode());
        assertEquals(3,spaces.get(first).revision());

        String duplicate=json.writeValueAsString(new EnvironmentService.Configuration(key(),key(),List.of(),
                List.of(edges.get(0),edges.get(0)),List.of(link)));
        assertEquals(400,call("PATCH",route(first),duplicate,key(),3).statusCode());
        assertEquals(result,spaces.get(first));
        var duplicateName=new EnvironmentService.Configuration(key(),shared.name(),List.of(),List.of(),List.of(link));
        assertEquals(409,call("PATCH",route(first),json.writeValueAsString(duplicateName),key(),3).statusCode());
        assertEquals(result,spaces.get(first));
        assets.archive(a,0);
        var extra=new EnvironmentService.Configuration(data.purpose(),data.name(),List.of(task,
                new EnvironmentService.Task("new",List.of(),List.of(a))),edges,List.of());
        assertEquals(409,call("PATCH",route(first),json.writeValueAsString(extra),key(),3).statusCode());
        assertEquals(result,spaces.get(first));
        spaces.detach(first,a,3);
        var remaining=spaces.get(first);
        assertEquals(4,remaining.revision());
        assertEquals(List.of(b),remaining.tasks().get(0).assetIds());
        assertTrue(remaining.relations().isEmpty());
        assertEquals(shared,spaces.get(second));
        assertEquals("archived",assets.get(a).status());
    }

    @Test
    void configurationRejectsOtherWorkspacesAndUnlinkedReferences() throws Exception {
        String id=createRoom(), other=key(), asset=key(), goal=key(), foreign=key();
        sql.update("INSERT INTO workspace(id) VALUES (?)",other);
        sql.update("INSERT INTO asset(id,workspace_id,name,kind) VALUES(?,?,?,?)",asset,other,"private","ai");
        sql.update("INSERT INTO purpose(id,workspace_id,name) VALUES(?,?,?)",goal,other,"private");
        sql.update("INSERT INTO environment(id,workspace_id,purpose_id,name) VALUES(?,?,?,?)",foreign,other,goal,"private");
        String base="{\"name\":\"safe\",\"purpose\":\"test\"";
        assertEquals(400,call("PATCH",route(id),base+",\"tasks\":null}",key(),0).statusCode());
        assertEquals(404,call("PATCH",route(foreign),base+"}",key(),0).statusCode());
        for(String target:List.of(asset,createAsset())){
            for(String field:List.of(
                    "\"tasks\":[{\"name\":\"x\",\"conditions\":[],\"assetIds\":[\""+target+"\"]}]",
                    "\"roles\":[{\"assetId\":\""+target+"\",\"role\":\"x\"}]",
                    "\"relations\":[{\"fromAssetId\":\""+target+"\",\"toAssetId\":\""+key()+"\",\"kind\":\"uses\"}]")){
                assertEquals(404,call("PATCH",route(id),base+","+field+"}",key(),0).statusCode());
            }
        }
        assertEquals(0,spaces.get(id).revision());
    }

    @Test
    void simultaneousConfigurationUsesOneRevision() throws Exception {
        String room=createRoom();
        var start=new CountDownLatch(1);
        try(var pool=Executors.newFixedThreadPool(2)){
            Callable<Integer> run=()->{
                start.await();
                return call("PATCH",route(room),json.writeValueAsString(new EnvironmentService.Setup(key(),key())),key(),0).statusCode();
            };
            var a=pool.submit(run);
            var b=pool.submit(run);
            start.countDown();
            assertEquals(List.of(200,409),Stream.of(a.get(10,TimeUnit.SECONDS),b.get(10,TimeUnit.SECONDS)).sorted().toList());
        }
        assertEquals(1,spaces.get(room).revision());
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
                .method(verb,body==null?HttpRequest.BodyPublishers.noBody():HttpRequest.BodyPublishers.ofString(body)).build();
        return client.send(request,HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void assetIdentifiersInEnvironmentRequests() throws Exception {
        String room=createRoom(), id=createAsset(), path="/environments/"+room;
        String link="{\"assetId\":%s,\"role\":\"reader\"}";
        for(String value:List.of("null","\"\"","\"bad-id\"","\"1-2-3-4-5\"")){
            var result=call("POST",path+"/assets",link.formatted(value),key(),0);
            assertEquals(400,result.statusCode(),result.body());
            assertEquals("INVALID_INPUT",json.readTree(result.body()).path("code").asText());
        }
        var ok=call("POST",path+"/assets",link.formatted("\""+id.toUpperCase(Locale.ROOT)+"\""),key(),0);
        assertEquals(201,ok.statusCode(),ok.body());
        assertEquals(id,spaces.get(room).assets().getFirst().assetId());

        String base="{\"name\":\""+room+"\",\"purpose\":\"reading\",";
        for(String field:List.of(
                "\"roles\":["+link.formatted("null")+"]",
                "\"tasks\":[{\"name\":\"read\",\"conditions\":[],\"assetIds\":[null]}]",
                "\"relations\":[{\"fromAssetId\":null,\"toAssetId\":\""+id+"\",\"kind\":\"uses\"}]",
                "\"relations\":[{\"fromAssetId\":\""+id+"\",\"toAssetId\":null,\"kind\":\"uses\"}]")){
            var result=call("PATCH",path,base+field+"}",key(),1);
            assertEquals(400,result.statusCode(),result.body());
            assertEquals("INVALID_INPUT",json.readTree(result.body()).path("code").asText());
        }
        assertEquals(1,spaces.get(room).revision());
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
    void sameNameIndependentRequests() throws Exception {
        String name=key();
        int count=6;
        var barrier=new CyclicBarrier(count);
        var codes=new ArrayList<Integer>();
        try(var pool=Executors.newFixedThreadPool(count)){
            var responses=new ArrayList<Future<HttpResponse<String>>>();
            for(int i=0;i<count;i++){
                String input=json.writeValueAsString(new EnvironmentService.Setup(key(),name));
                responses.add(pool.submit(()->{
                    barrier.await(10,TimeUnit.SECONDS);
                    return call("POST","/environments",input,key(),0);
                }));
            }
            for(var future:responses){
                var reply=future.get(30,TimeUnit.SECONDS);
                codes.add(reply.statusCode());
                if(reply.statusCode()==409){
                    assertEquals("INVALID_STATE",json.readTree(reply.body()).path("code").asText());
                    assertTrue(reply.headers().firstValue("X-Request-Id").isPresent());
                }
            }
        }
        assertEquals(1,sql.queryForObject("SELECT COUNT(*) FROM environment WHERE workspace_id='local' AND name=?",Integer.class,name));
        assertEquals(1,Collections.frequency(codes,201),codes.toString());
        assertEquals(count-1,Collections.frequency(codes,409),codes.toString());
    }

    private com.withly.environment.CurrentConfiguration.State currentState(String room) throws Exception {
        var reply=call("GET",route(room)+"?view=current",null,key(),0);
        assertEquals(200,reply.statusCode(),reply.body());
        assertEquals("no-store",reply.headers().firstValue("Cache-Control").orElseThrow());
        assertTrue(reply.headers().firstValue("ETag").isEmpty());
        return json.readValue(reply.body(),com.withly.environment.CurrentConfiguration.State.class);
    }

    @Test
    void currentStateTracksSharedAssetRevisions() throws Exception {
        String first=createRoom(), second=createRoom(), a=createAsset(), b=createAsset();
        var empty=currentState(first);
        assertEquals(spaces.get(first),empty.environment());
        assertTrue(empty.references().isEmpty());
        assertEquals(400,call("GET",route(first)+"?view=draft",null,key(),0).statusCode());
        spaces.link(first,new EnvironmentService.Link(a,"reader"),key(),0);
        spaces.link(first,new EnvironmentService.Link(b,"screen"),key(),1);
        var other=spaces.link(second,new EnvironmentService.Link(a,"writer"),key(),0);
        var task=new EnvironmentService.Task("edit",List.of(),List.of(a));
        var edge=new EnvironmentService.Relation(a,b,"uses");
        var saved=spaces.configure(first,new EnvironmentService.Configuration(key(),key(),List.of(task),
                List.of(edge),null),2);
        var base=currentState(first);
        assertEquals(saved,base.environment());
        assertEquals(2,base.references().size());
        var shared=base.references().stream().filter(r->r.asset().id().equals(a)).findFirst().orElseThrow();
        assertEquals("reader",shared.role());
        assertEquals(List.of(new com.withly.environment.CurrentConfiguration.Usage(second,other.name(),"writer")),shared.shared());
        assertNull(shared.asset().model());
        assertNull(shared.asset().subscription());
        assertEquals(0,shared.asset().revision());

        String patch=json.writeValueAsString(Map.of("model","M1","version","2","possession","nearby","subscription",false));
        assertEquals(200,call("PATCH","/assets/"+a,patch,key(),0).statusCode());
        for (String id:List.of(first,second)) {
            var snapshot=currentState(id);
            assertEquals(id.equals(first)?saved:other,snapshot.environment());
            var latest=snapshot.references().stream().filter(r->r.asset().id().equals(a)).findFirst().orElseThrow().asset();
            assertEquals(assets.get(a),latest);
            assertEquals(1,latest.revision());
            assertEquals("M1",latest.model());
            assertEquals("2",latest.version());
            assertEquals("nearby",latest.possession());
            assertEquals(Boolean.FALSE,latest.subscription());
        }
        assets.archive(b,0);
        var current=currentState(first);
        assertEquals(saved,current.environment());
        var archived=current.references().stream().filter(r->r.asset().id().equals(b)).findFirst().orElseThrow();
        assertEquals("archived",archived.asset().status());
        assertEquals(1,archived.asset().revision());
        assertTrue(archived.shared().isEmpty());
        var ordinary=call("GET",route(first),null,key(),0);
        assertEquals("\"3\"",ordinary.headers().firstValue("ETag").orElseThrow());
        assertEquals(saved,json.readValue(ordinary.body(),EnvironmentService.View.class));
    }

    @Test
    void savedAnalysisUsesCurrentSharedRevisionsAndOnlyDirectReferences() throws Exception {
        String id=createRoom(), other=createRoom(), path=route(id);
        String a=createAsset(), b=createAsset(), c=createAsset();
        for (String asset:List.of(a,b,c)) {
            assertEquals(200,call("PATCH","/assets/"+asset,"{\"model\":\"m\",\"version\":\"v1\"}",key(),0).statusCode());
            spaces.link(id,new EnvironmentService.Link(asset,"tool"),key(),spaces.get(id).revision());
        }
        var shared=spaces.link(other,new EnvironmentService.Link(a,"remote"),key(),0);
        var sharedTask=new EnvironmentService.Task("direct task",List.of(),List.of(a));
        spaces.configure(other,new EnvironmentService.Configuration(shared.purpose(),shared.name(),List.of(sharedTask),null,null),1);
        var task=new EnvironmentService.Task("compose",List.of("file"),List.of(a,b));
        var view=spaces.configure(id,new EnvironmentService.Configuration(key(),key(),List.of(task),
                List.of(new EnvironmentService.Relation(a,b,"uses"),new EnvironmentService.Relation(b,c,"depends")),null),3);
        var source=new com.withly.common.Source("user","internal",null,java.time.LocalDate.of(2024,1,1),"v1","KR");
        var bound=new com.withly.analysis.Assessment.Scope("m","[1,2)");
        var proofs=List.of("R:0","T:0:0:"+a,"T:0:0:"+b).stream().map(target->
                new EnvironmentService.Proof(target,"edition","pass","checked",source,null,"1",
                        target.equals("R:0")?Map.of(a,bound,b,bound):Map.of(target.endsWith(a)?a:b,bound))).toList();
        var basis=new EnvironmentService.Evidence(4,Map.of(a,1L,b,1L,c,1L),proofs);
        var payload=json.writeValueAsString(Map.of("name",view.name(),"purpose",view.purpose(),"evidence",basis));
        var record=call("PATCH",path,payload,key(),4);
        assertEquals(200,record.statusCode(),record.body());
        var edges=call("GET",path+"/compatibility?limit=1",null,key(),0);
        assertEquals(200,edges.statusCode(),edges.body());
        assertEquals("호환",json.readTree(edges.body()).get(0).path("status").asText());
        String cursor=edges.headers().firstValue("Next-Cursor").orElseThrow();
        var page=call("GET",path+"/compatibility?cursor="+cursor,null,key(),0);
        assertEquals("미확인",json.readTree(page.body()).get(0).path("status").asText());
        var jobs=call("GET",path+"/fulfillment",null,key(),0);
        var list=json.readTree(jobs.body());
        assertEquals("충족",list.get(0).path("status").asText());
        var impact=list.valueStream().filter(v->v.path("target").asText().contains(a.substring(0,6))).findFirst().orElseThrow();
        assertTrue(impact.path("reason").asText().contains("direct task"));
        assertFalse(impact.path("reason").asText().contains(c.substring(0,6)));
        String due=path+"/costs?start=2025-01-01&endExclusive=2025-04-01";
        var missing=call("GET",due,null,key(),0);
        assertEquals("partial",json.readTree(missing.body()).path("status").asText());
        var charge=new com.withly.common.Charge(key(),"monthly","KRW",source,"100",java.time.LocalDate.of(2025,1,31),null,null);
        String update=json.writeValueAsString(Map.of("charges",List.of(charge),"version","v2"));
        var changed=call("PATCH","/assets/"+a,update,key(),1);
        assertEquals(200,changed.statusCode(),changed.body());
        assertEquals(List.of(charge),assets.get(a).charges());
        assertEquals(5,spaces.get(id).revision());
        var latest=call("GET",path+"/compatibility",null,key(),0);
        assertNotEquals(edges.headers().firstValue("Analysis-Base"),latest.headers().firstValue("Analysis-Base"));
        assertEquals("미확인",json.readTree(latest.body()).get(0).path("status").asText());
        assertEquals("미확인",json.readTree(call("GET",path+"/fulfillment",null,key(),0).body()).get(0).path("status").asText());
        for (String room : List.of(id,other)) {
            var result=call("GET",due.replace(id,room),null,key(),0);
            assertEquals(300,json.readTree(result.body()).path("knownKRW").asInt());
        }
        assertEquals(400,call("GET",path+"/costs?start=2025-02-30&endExclusive=2025-03-01",null,key(),0).statusCode());
        assertEquals(409,call("PATCH",path,payload.replace("environmentRevision\":4","environmentRevision\":5"),key(),5).statusCode());
    }

    private JsonNode planReply(HttpResponse<String> reply,int code) throws Exception {
        assertEquals(code,reply.statusCode(),reply.body());
        var data=json.readTree(reply.body());
        assertEquals("\""+data.path(data.has("planRevision")?"planRevision":"revision").asLong()+"\"",reply.headers().firstValue("ETag").orElseThrow());
        return data;
    }

    @Test
    void planIsVirtualAndSnapshotsSurviveOrdinaryChanges() throws Exception {
        var id=createRoom();
        var shared=createRoom();
        String a=createAsset(), b=createAsset(), extra=createAsset();
        spaces.link(id,new EnvironmentService.Link(a,"source"),key(),0);
        spaces.link(id,new EnvironmentService.Link(b,"target"),key(),1);
        spaces.link(shared,new EnvironmentService.Link(a,"also"),key(),0);
        var room=spaces.configure(id,new EnvironmentService.Configuration("author",key(),
                List.of(new EnvironmentService.Task("export",List.of("file"),List.of(a))),
                List.of(new EnvironmentService.Relation(a,b,"uses")),null),2);
        var original=spaces.get(shared);
        var tool=assets.get(a);
        var blank=Map.of("kind","add","role","edit","existingId",extra);
        var replace=Map.of("kind","replace","targetId",a,"role","future","candidate",Map.of("name","tool","type","software"));
        var draft=Map.of("baseRevision",3,"changes",List.of(replace,blank));
        String body=json.writeValueAsString(draft), receipt=key(), list=route(id)+"/plans";
        var created=planReply(call("POST",list,body,receipt,0),201);
        var path="/plans/"+created.path("id").asText();
        assertEquals("comparable",created.path("state").asText());
        assertEquals("export",created.path("lines").get(0).path("tasks").get(0).asText());
        assertEquals(1,created.path("lines").get(0).path("relations").size());
        assertFalse(created.path("changes").get(0).path("candidate").has("evidence"));
        var defer=Map.of("action","defer","reason","verify","nextCheck","edition");
        String action=path+"/decisions", payload=json.writeValueAsString(defer), token=key();
        var deferred=planReply(call("POST",action,payload,token,0),200);
        assertEquals(deferred,planReply(call("POST",action,payload,token,0),200));
        assertEquals(409,call("POST",action,payload,token,1).statusCode());
        assertEquals(409,call("POST",list,body.replace("future","other"),receipt,0).statusCode());
        assertEquals(409,call("POST",action,"{\"action\":\"keep\"}",key(),1).statusCode());
        assertEquals(room,spaces.get(id));
        assertEquals(original,spaces.get(shared));
        assertEquals(tool,assets.get(a));
        for(String asset:List.of(a,extra)) {
            assertEquals(200,call("PATCH","/assets/"+asset,"{\"version\":\"v96\"}",key(),0).statusCode());
        }
        var stale=planReply(call("GET",path,null,key(),0),200);
        assertEquals("stale",stale.path("state").asText());
        assertEquals(2,stale.path("differences").size());
        assertEquals(1,stale.path("revision").asInt());
        assertEquals(409,call("POST",action,"{\"action\":\"resume\"}",key(),1).statusCode());
        var edit=planReply(call("PATCH",path,body,key(),1),200);
        assertEquals(created.path("base"),edit.path("base"));
        assertEquals(created.path("lines"),edit.path("lines"));
        assertEquals(deferred.path("decisions"),edit.path("decisions"));
        assertEquals("stale",edit.path("state").asText());
        var revisions=Map.of(a,1,b,0,extra,1);
        String refresh=json.writeValueAsString(Map.of("baseRevision",3,"changes",List.of(replace,blank),
                "refreshBase",true,"assetRevisions",revisions));
        var renewed=planReply(call("PATCH",path,refresh,key(),2),200);
        assertEquals("deferred",renewed.path("state").asText());
        assertEquals(1,renewed.path("lines").get(1).path("existing").path("revision").asInt());
        var resumed=planReply(call("POST",action,"{\"action\":\"resume\"}",key(),3),200);
        assertEquals("comparable",resumed.path("state").asText());
        assertEquals(2,resumed.path("decisions").size());
        assertEquals(created,planReply(call("POST",list,body,receipt,0),201));
        assertEquals(deferred,planReply(call("POST",action,payload,token,0),200));
        assertEquals(409,call("DELETE",path,null,key(),4).statusCode());
        var cancelled=planReply(call("POST",action,"{\"action\":\"cancel\"}",key(),4),200);
        assertEquals("cancelled",cancelled.path("state").asText());
        assertEquals(409,call("PATCH",path,body,key(),5).statusCode());
        assertEquals(409,call("POST",action,"{\"action\":\"resume\"}",key(),5).statusCode());
        assertEquals(room,spaces.get(id));
        assertEquals(original,spaces.get(shared));
    }

    @Test
    void planConflictsAreAtomicAndOwned() throws Exception {
        String room=createRoom(), list=route(room)+"/plans", id=key(), other=key(), privateRoom=key(), goal=key(), otherAsset=key();
        sql.update("INSERT INTO workspace(id) VALUES (?)",other);
        sql.update("INSERT INTO purpose(id,workspace_id,name) VALUES(?,?,?)",goal,other,"hidden");
        sql.update("INSERT INTO environment(id,workspace_id,purpose_id,name) VALUES(?,?,?,?)",privateRoom,other,goal,"private");
        sql.update("INSERT INTO asset(id,workspace_id,name,kind) VALUES(?,?,?,?)",otherAsset,other,"private","ai");
        sql.update("INSERT INTO change_plan(id,workspace_id,environment_id,name,body) VALUES(?,?,?,?,JSON_OBJECT())",
                id,other,privateRoom,"inaccessible");
        String hidden="/plans/"+id;
        assertEquals(404,call("POST",hidden+"/analysis",
                "{\"start\":\"2027-01-01\",\"endExclusive\":\"2027-07-01\"}",key(),0).statusCode());
        String body="{\"baseRevision\":0,\"changes\":[]}";
        for(var reply:List.of(call("GET",hidden,null,key(),0),call("DELETE",hidden,null,key(),0),
                call("PATCH",hidden,body,key(),0),call("POST",hidden+"/decisions","{\"action\":\"cancel\"}",key(),0),
                call("POST",route(privateRoom)+"/plans",body,key(),0),call("GET",route(privateRoom)+"/plans",null,key(),0),
                call("POST",list,json.writeValueAsString(Map.of("baseRevision",0,"changes",List.of(Map.of(
                        "kind","add","existingId",otherAsset,"role","private")))),key(),0)))
            assertEquals(404,reply.statusCode(),reply.body());
        String once=key();
        try(var pool=Executors.newFixedThreadPool(2)){
            var gate=new CountDownLatch(1);
            Callable<String> add=()->{
                gate.await();
                return planReply(call("POST",list,body,once,0),201).path("id").asText();
            };
            var one=pool.submit(add);
            var two=pool.submit(add);
            gate.countDown();
            String path="/plans/"+one.get(10,TimeUnit.SECONDS);
            assertEquals(path,"/plans/"+two.get(10,TimeUnit.SECONDS));
            assertEquals(1,sql.queryForObject("SELECT COUNT(*) FROM change_plan WHERE environment_id=?",Integer.class,room));
            var start=new CountDownLatch(1);
            Callable<Integer> edit=()->{
                start.await();
                return call("PATCH",path,body,key(),0).statusCode();
            };
            var first=pool.submit(edit);
            var second=pool.submit(edit);
            start.countDown();
            assertEquals(List.of(200,409),Stream.of(first.get(10,TimeUnit.SECONDS),second.get(10,TimeUnit.SECONDS)).sorted().toList());
            assertEquals(409,call("DELETE",path,null,key(),0).statusCode());
            assertEquals(204,call("DELETE",path,null,key(),1).statusCode());
        }
        // Force failure after INSERT but before storing the receipt to exercise rollback.
        String failedKey=key();
        sql.execute("CREATE TRIGGER fail_plan_receipt BEFORE UPDATE ON request_receipt FOR EACH ROW "+
                "BEGIN IF NEW.request_key='"+failedKey+"' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='QA receipt'; END IF; END");
        try {
            assertEquals(500,call("POST",list,body,failedKey,0).statusCode());
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM change_plan WHERE environment_id=?",Integer.class,room));
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM request_receipt WHERE request_key=?",Integer.class,failedKey));
        } finally {
            sql.execute("DROP TRIGGER fail_plan_receipt");
        }
        assertEquals(201,call("POST",list,body,failedKey,0).statusCode());
    }

    @Test
    void hiddenCatalogAndInvalidPlanTargetsDoNotAllocateRecords() throws Exception {
        String hidden=key(),room=createRoom(), path=route(room)+"/plans",token=key();
        sql.update("""
            INSERT INTO catalog_item(id,name,item_type,known_conditions,source_kind,edition,rights)
            VALUES(?,?,'ai',JSON_ARRAY(),'unknown','draft','unknown')

            """,hidden,hidden);
        try {
            var candidate=Map.of("name",hidden,"type","ai","itemId",hidden);
            var change=Map.of("kind","add","role","private","candidate",candidate);
            var draft=Map.of("baseRevision",0,"changes",List.of(change));
            var result=call("POST",path,json.writeValueAsString(draft),token,0);
            assertEquals(404,result.statusCode(),result.body());
            assertFalse(result.body().contains(hidden));
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM change_plan WHERE environment_id=?",Integer.class,room));
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM request_receipt WHERE request_key=?",Integer.class,token));
        } finally {
            sql.update("DELETE FROM catalog_item WHERE id=?",hidden);
        }
        var link=createAsset();
        var plan=planReply(call("POST",path,"{\"baseRevision\":0,\"changes\":[]}",token,0),201);
        spaces.link(room,new EnvironmentService.Link(link,"actor"),key(),0);
        var draftPath="/plans/"+plan.path("id").asText();
        assertEquals("stale",planReply(call("GET",draftPath,null,key(),0),200).path("state").asText());
        assertEquals(409,call("DELETE",draftPath,null,key(),0).statusCode());
        var remove=Map.of("kind","remove","targetId",link);
        var refresh=Map.of("baseRevision",1,"refreshBase",true,"changes",List.of(remove),
                "assetRevisions",Map.of(link,0));
        var saved=planReply(call("PATCH",draftPath,json.writeValueAsString(refresh),key(),0),200);
        assertEquals("comparable",saved.path("state").asText());
        spaces.detach(room,link,1);
        var stale=planReply(call("GET",draftPath,null,key(),0),200);
        assertEquals("stale",stale.path("state").asText());
        assertEquals(saved.path("lines"),stale.path("lines"));
        assertEquals(404,call("PATCH",draftPath,json.writeValueAsString(Map.of("changes",List.of(remove),
                "baseRevision",2,"refreshBase",true,"assetRevisions",Map.of())),key(),1).statusCode());
        assertEquals(stale,planReply(call("GET",draftPath,null,key(),0),200));
    }

    @Test
    void ownerAndConstraints() throws Exception {
        String other=key(), space=createRoom(), asset=key();
        sql.update("INSERT INTO workspace(id) VALUES (?)",other);
        sql.update("INSERT INTO asset(id,workspace_id,name,kind) VALUES(?,?,?,?)",asset,other,"private","ai");
        String goal=key(), foreign=key(), route="/environments/"+foreign;
        sql.update("INSERT INTO purpose(id,workspace_id,name) VALUES(?,?,?)",goal,other,"hidden");
        sql.update("INSERT INTO environment(id,workspace_id,purpose_id,name) VALUES(?,?,?,?)",foreign,other,goal,"hidden");
        sql.update("INSERT INTO membership VALUES(UUID(),?,?,?,?)",other,foreign,asset,"hidden");
        String link=json.writeValueAsString(new EnvironmentService.Link(createAsset(),"new"));
        for(var reply:List.of(call("GET",route,"",key(),0),
                call("GET",route+"?view=current",null,key(),0),
                call("GET",route+"/compatibility",null,key(),0),
                call("GET",route+"/fulfillment",null,key(),0),
                call("GET",route+"/costs?start=2025-01-01&endExclusive=2026-01-01",null,key(),0),
                call("GET","/environments?cursor="+foreign,"",key(),0),
                call("POST",route+"/assets",link,key(),0),
                call("DELETE",route+"/assets/"+asset,"",key(),0))){
            assertEquals(404,reply.statusCode(),reply.body());
            assertEquals("NOT_FOUND",json.readTree(reply.body()).path("code").asText());
            assertFalse(reply.body().contains("hidden"));
        }
        assertEquals(0,sql.queryForObject("SELECT revision FROM environment WHERE id=?",Integer.class,foreign));
        assertEquals("hidden",sql.queryForObject("SELECT role_name FROM membership WHERE environment_id=?",String.class,foreign));
        var result=call("GET","/assets/"+asset,"",key(),0);
        assertEquals(404,result.statusCode());
        assertFalse(result.body().contains("private"));
        assertEquals(404,call("PATCH","/assets/"+asset,"{\"name\":\"foreign\"}",key(),0).statusCode());
        assertEquals(404,call("DELETE","/assets/"+asset,null,key(),0).statusCode());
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
    void unreadableReceiptFailsClosed() throws Exception {
        // This fixture belongs only to this test. A broken receipt cannot authorize a second write.
        String token=key(), name=key();
        String input=json.writeValueAsString(new AssetService.Input(name,"physical"));
        sql.update("INSERT INTO request_receipt(workspace_id,action_name,request_key,payload,response_json) VALUES('local','register',?,?,'{')",
                token,input);
        try {
            var error=call("POST","/assets",input,token,0);
            assertEquals(500,error.statusCode(),error.body());
            var body=json.readTree(error.body());
            assertEquals("SAVE_FAILED",body.path("code").asText());
            assertFalse(body.path("message").asText().isBlank());
            UUID.fromString(error.headers().firstValue("X-Request-Id").orElseThrow());
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM asset WHERE name=?",Integer.class,name));
        } finally {
            sql.update("DELETE FROM request_receipt WHERE workspace_id='local' AND action_name='register' AND request_key=?",token);
        }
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

    @Test
    void comparisonReceiptsRollbackAndCompete() throws Exception {
        String room=createRoom(), asset=createAsset();
        spaces.link(room,new EnvironmentService.Link(asset,"기준"),key(),0);
        var plan=planReply(call("POST",route(room)+"/plans",json.writeValueAsString(Map.of(
            "baseRevision",1,"changes",List.of(Map.of("kind","remove","targetId",asset)))),key(),0),201);
        String route="/plans/"+plan.path("id").asText(), url=route+"/analysis", token=key();
        String period="{\"start\":\"2027-01-01\",\"endExclusive\":\"2027-07-01\"}";
        String count="SELECT COUNT(*) FROM plan_comparison WHERE plan_id=?";
        String id=plan.path("id").asText();
        sql.execute("CREATE TRIGGER fail_compare_receipt BEFORE UPDATE ON request_receipt FOR EACH ROW "+
            "BEGIN IF NEW.request_key='"+token+"' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='QA compare'; END IF; END");
        try {
            assertEquals(500,call("POST",url,period,token,0).statusCode());
            assertEquals(0,sql.queryForObject(count,Integer.class,id));
            assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM request_receipt WHERE request_key=?",Integer.class,token));
            assertEquals(0,planReply(call("GET",route,null,key(),0),200).path("revision").asLong());
        } finally {
            sql.execute("DROP TRIGGER fail_compare_receipt");
        }
        var first=planReply(call("POST",url,period,token,0),201);
        assertEquals(first,planReply(call("POST",url,period,token,0),201));
        assertEquals(409,call("POST",url,period.replace("07-01","08-01"),token,0).statusCode());
        try(var pool=Executors.newFixedThreadPool(2)){
            var start=new CountDownLatch(1);
            Callable<Integer> compare=()->{
                start.await();
                return call("POST",url,period,key(),1).statusCode();
            };
            var a=pool.submit(compare);
            var b=pool.submit(compare);
            start.countDown();
            assertEquals(List.of(201,409),Stream.of(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS)).sorted().toList());
        }
        assertEquals(2,sql.queryForObject(count,Integer.class,id));
        assertEquals(first,planReply(call("POST",url,period,token,0),201));
        assertEquals(2,planReply(call("GET",route,null,key(),0),200).path("revision").asLong());
    }
}
