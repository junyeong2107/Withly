package com.withly.environment;

import com.withly.asset.AssetService;
import com.withly.analysis.Assessment;
import com.withly.common.*;
import org.springframework.dao.DataIntegrityViolationException;
import java.util.List;
import java.util.Set;
import java.util.HashSet;
import tools.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class EnvironmentService {
    public record Setup(String purpose, String name) {}
    public record Link(String assetId,String role) {}
    public record Task(String name,List<String> conditions,List<String> assetIds) {}
    public record Relation(String fromAssetId,String toAssetId,String kind) {}
    public record Configuration(String purpose,String name,List<Task> tasks,List<Relation> relations,List<Link> roles) {}
    public record Proof(String target,String requirement,String outcome,String note,
                        Source source,String nextCheck,String ruleVersion,Map<String,Assessment.Scope> coverage) {}
    public record Evidence(long environmentRevision,Map<String,Long> assetRevisions,List<Proof> proofs) {}
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    public record View(String id,String name,String purpose,long revision,List<Link> assets,
                       List<Task> tasks,List<Relation> relations,Evidence evidence) {}

    private final EnvironmentRepository environments;
    private final PurposeRepository purposes;
    private final AssetService assets;
    private final Workspace scope;
    private final Receipts receipts;
    private final ObjectMapper json;

    public EnvironmentService(EnvironmentRepository environments, PurposeRepository purposes,
                              AssetService assets, Workspace scope, Receipts receipts, ObjectMapper json) {
        this.json=json;
        this.environments=environments;
        this.purposes=purposes;
        this.assets=assets;
        this.scope=scope;
        this.receipts=receipts;
    }

    @Transactional
    public View create(Setup input,String key) {
        String purpose=Checks.text(input.purpose(),120);
        String name=Checks.text(input.name(),100);
        return receipts.once("create",key,input,View.class,()->{
            purposes.ensure(scope.id(),purpose);
            Purpose goal=purposes.findByWorkspaceIdAndName(scope.id(),purpose);
            var created = environments.save(new Environment(scope.id(),name,goal));
            flush();
            return view(created);
        });
    }

    Map<String,View> sharedViews(List<String> ids) {
        return environments.findByWorkspaceIdAndIdIn(scope.id(),ids).stream().map(this::view)
                .collect(java.util.stream.Collectors.toMap(View::id,entry->entry));
    }

    public View get(String id) {
        return environments.findByWorkspaceIdAndId(scope.id(),Checks.id(id))
                .map(this::view).orElseThrow(Problem::missing);
    }

    public List<View> list(Listing listing) {
        String anchor=listing.cursor()==null?"":get(listing.cursor()).name();
        var ids=environments.search(scope.id(),listing.q(),listing.cursor(),anchor,listing.sort(),
                PageRequest.of(0,listing.limit()+1)).stream().map(e->e.id).toList();
        if(ids.isEmpty())return List.of();
        Map<String,View> byId=environments.findByWorkspaceIdAndIdIn(scope.id(),ids)
                .stream().map(this::view).collect(Collectors.toMap(View::id,v->v));
        return ids.stream().map(byId::get).toList();
    }

    private void flush() {
        try {
            environments.flush();
        } catch (DataIntegrityViolationException failure) {
            if (failure.getMostSpecificCause() instanceof java.sql.SQLException sql && sql.getErrorCode()==1062) {
                throw Problem.conflict("INVALID_STATE","다른 환경 이름을 입력하세요.",null);
            }
            throw failure;
        }
    }

    private List<Task> tasks(Environment e) {
        return List.of(json.readValue(e.taskData,Task[].class));
    }

    private List<Relation> relations(Environment e) {
        return List.of(json.readValue(e.relationData,Relation[].class));
    }

    private List<Link> links(Environment e) {
        return e.links.stream().map(m->new Link(m.assetId,m.roleName)).toList();
    }

    private View view(Environment e) {
        var links=links(e);
        return new View(e.id,e.name,e.purpose.name(),e.revision,links,tasks(e),relations(e),
                e.evidence==null?null:json.readValue(e.evidence,Evidence.class));
    }

    @Transactional
    public View link(String id, Link input,String key,long version) {
        String assetId=Checks.id(input.assetId());
        String role=Checks.text(input.role(),80);
        return receipts.once("link/"+id,key,List.of(input,version),View.class,()->
                modify(id,version,env->{
                    assets.requireActive(assetId);
                    env.add(assetId,role);
                }));
    }

    @Transactional
    public void detach(String id,String assetId,long version) {
        String target=Checks.id(assetId);
        modify(id,version,env->{
            env.remove(target);
            var remaining=tasks(env).stream().map(t->new Task(t.name(),t.conditions(),
                    t.assetIds().stream().filter(a->!a.equals(target)).toList())).toList();
            env.taskData=json.writeValueAsString(remaining);
            env.relationData=json.writeValueAsString(relations(env).stream()
                    .filter(r->!r.fromAssetId().equals(target) && !r.toAssetId().equals(target)).toList());
        });
    }

    private String member(Environment env,String input) {
        String id=Checks.id(input);
        if (env.links.stream().noneMatch(m->m.assetId.equals(id))) throw Problem.missing();
        return id;
    }

    private Task task(Environment env,Task input) {
        if (input==null || input.conditions()==null || input.assetIds()==null) throw Problem.invalid();
        var conditions=input.conditions().stream().map(s->Checks.text(s,200)).toList();
        var ids=input.assetIds().stream().map(id->member(env,id)).toList();
        if (new HashSet<>(ids).size()!=ids.size()) throw Problem.invalid();
        return new Task(Checks.text(input.name(),100),conditions,ids);
    }

    private Relation relation(Environment env,Relation input) {
        if (input==null || input.kind()==null ||
                !Set.of("installed","connected","depends","uses").contains(input.kind())) throw Problem.invalid();
        String from=member(env,input.fromAssetId()), to=member(env,input.toAssetId());
        if (from.equals(to)) throw Problem.invalid();
        return new Relation(from,to,input.kind());
    }

    private void roles(Environment env,List<Link> roles) {
        if (roles==null) return;
        Set<String> seen=new HashSet<>();
        for (var link:roles) {
            if (link==null) throw Problem.invalid();
            String id=member(env,link.assetId());
            if (!seen.add(id)) throw Problem.invalid();
            var row=env.links.stream().filter(m->m.assetId.equals(id)).findFirst().orElseThrow();
            row.roleName=Checks.text(link.role(),80);
        }
    }

    @Transactional
    public View recordEvidence(String id,long revision,Evidence input,String name,String purpose) {
        return modify(id,revision,env->{
            var view=view(env);
            if (!view.name().equals(name) || !view.purpose().equals(purpose) || input.environmentRevision()!=revision
                    || input.proofs()==null || input.proofs().size()>500 || input.assetRevisions()==null) throw Problem.invalid();
            var ids=view.assets().stream().map(Link::assetId).toList();
            var versions=assets.referenced(ids).stream().collect(Collectors.toMap(AssetService.View::id,AssetService.View::revision));
            if (!versions.equals(input.assetRevisions())) throw Problem.conflict("STALE_BASE","자산 정보를 다시 조회하세요.",revision);
            Set<String> allowed=new HashSet<>();
            for (int i=0;i<view.relations().size();i++) allowed.add("R:"+i);
            for (int i=0;i<view.tasks().size();i++) {
                var t=view.tasks().get(i);
                for (int j=0;j<t.conditions().size();j++)
                    for (String asset:t.assetIds()) allowed.add("T:"+i+":"+j+":"+asset);
            }
            for (var proof:input.proofs()) {
                if (proof==null || proof.target()==null || !allowed.contains(proof.target()) ||
                        proof.outcome()==null || !Set.of("pass","fail","conditional","excluded","ended","unknown","success","failure")
                                .contains(proof.outcome()) || proof.source()==null) throw Problem.invalid();
                var coverage=proof.coverage();
                if (coverage!=null) {
                    if (coverage.size()>2) throw Problem.invalid();
                    for (var spec:coverage.entrySet()) {
                        if (!versions.containsKey(spec.getKey()) || spec.getValue()==null) throw Problem.invalid();
                        var scope=spec.getValue();
                        if (scope.model()!=null) Checks.text(scope.model(),100);
                        if (scope.versions()!=null) Checks.text(scope.versions(),100);
                    }
                }
                Checks.text(proof.requirement(),200);
                Checks.text(proof.note(),400);
                Checks.text(proof.ruleVersion(),50);
                if (proof.nextCheck()!=null) Checks.text(proof.nextCheck(),200);
                if (proof.outcome().equals("conditional") && proof.nextCheck()==null) throw Problem.invalid();
            }
            if (input.proofs().isEmpty() && env.evidence==null) return;
            env.revision++;
            env.evidence=input.proofs().isEmpty()?null:
                    json.writeValueAsString(new Evidence(env.revision,versions,input.proofs()));
        });
    }

    @Transactional
    public View configure(String id,Configuration input,long version) {
        return modify(id,version,env->{
            var old=view(env);
            String goal=Checks.text(input.purpose(),120);
            String name=Checks.text(input.name(),100);
            if (!old.purpose().equals(goal)) {
                purposes.ensure(scope.id(),goal);
                env.purpose=purposes.findByWorkspaceIdAndName(scope.id(),goal);
            }
            roles(env,input.roles());
            var tasks=input.tasks()==null ? old.tasks() : input.tasks().stream().map(t->task(env,t)).toList();
            var edges=input.relations()==null ? old.relations() : input.relations().stream().map(r->relation(env,r)).toList();
            if (new HashSet<>(edges).size()!=edges.size()) throw Problem.invalid();

            // Lock only new references, in stable order. Existing archived links can remain.
            var added=new java.util.TreeSet<String>();
            var previous=new java.util.ArrayList<>(old.tasks());
            for (var task:tasks) {
                var prior=previous.stream().filter(t->t.name().equals(task.name())).findFirst().orElse(null);
                previous.remove(prior);
                for (String asset:task.assetIds()) {
                    if (prior==null || !prior.assetIds().contains(asset)) added.add(asset);
                }
            }
            for (var edge:edges) {
                if (!old.relations().contains(edge)) {
                    added.add(edge.fromAssetId());
                    added.add(edge.toAssetId());
                }
            }
            added.forEach(assets::requireActive);
            env.name=name;
            if (!tasks.equals(old.tasks())) env.taskData=json.writeValueAsString(tasks);
            if (!edges.equals(old.relations())) env.relationData=json.writeValueAsString(edges);
            if (!old.name().equals(name) || !old.purpose().equals(goal) || !old.assets().equals(links(env))
                    || !tasks.equals(old.tasks()) || !edges.equals(old.relations())) env.revision++;
        });
    }

    private View modify(String id,long expected, Consumer<Environment> change) {
        var env=environments.lock(scope.id(),id).orElseThrow(Problem::missing);
        if(env.revision!=expected){
            throw Problem.conflict("STALE_BASE","환경 구성이 변경되었습니다. 다시 조회하세요.",env.revision);
        }
        change.accept(env);
        flush();
        return view(env);
    }
}
