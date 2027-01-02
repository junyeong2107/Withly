package com.withly.environment;

import com.withly.analysis.Assessment;
import com.withly.analysis.Costs;
import com.withly.common.Listing;
import com.withly.common.Problem;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class EnvironmentAnalysis {
    private final CurrentConfiguration current;
    public EnvironmentAnalysis(CurrentConfiguration current) {
        this.current=current;
    }

    private static String uuid(String value) {
        return UUID.nameUUIDFromBytes(value.getBytes(StandardCharsets.UTF_8)).toString();
    }

    public static List<String> describe(String id,String name,List<CurrentConfiguration.SharedUse> uses) {
        return uses.stream().map(context->{
            var use=context.usage();
            String tasks=context.tasks().stream().map(t->t.name()+" ("+String.join(", ",t.conditions())+")")
                    .collect(Collectors.joining(", "));
            String edges=context.neighbors().stream().map(n->{
                var r=n.edge();
                String peer=n.name()+" ("+n.role()+")";
                String arrow=" → "+Assessment.kind(r.kind())+" → ";
                return r.fromAssetId().equals(id)?name+arrow+peer:peer+arrow+name;
            }).collect(Collectors.joining(", "));
            return "공유 환경 · "+use.name()+" · "+use.role()+" · 작업 "+(tasks.isEmpty()?"미연결":tasks)
                    +(edges.isEmpty()?"":" · 직접 관계 "+edges);
        }).toList();
    }

    public Assessment.Input input(CurrentConfiguration.State state,boolean direct) {
        return input(state,direct?current.directUses(state.references()):Map.of());
    }

    public Assessment.Input input(CurrentConfiguration.State state,Map<String,List<CurrentConfiguration.SharedUse>> uses) {
        var env=state.environment();
        var tools=state.references().stream().map(ref->{
            var a=ref.asset();
            var shared=describe(a.id(),a.name(),uses.getOrDefault(a.id(),List.of()));
            return new Assessment.Tool(a.id(),a.name(),a.model(),a.version(),a.revision(),ref.role(),shared,
                    a.charges()==null?List.of():a.charges());
        }).toList();
        var edges=env.relations().stream().map(r->new Assessment.Edge(r.fromAssetId(),r.toAssetId(),r.kind())).toList();
        var tasks=env.tasks().stream().map(t->new Assessment.Task(t.name(),t.conditions(),t.assetIds())).toList();
        var basis=env.evidence();
        var revisions=tools.stream().collect(Collectors.toMap(Assessment.Tool::id,Assessment.Tool::revision));
        boolean stale=basis!=null && (basis.environmentRevision()!=env.revision() || !basis.assetRevisions().equals(revisions));
        var evidence=basis==null?List.<Assessment.Proof>of():basis.proofs().stream()
                .map(p->new Assessment.Proof(p.target(),p.requirement(),p.outcome(),p.note(),p.source(),p.nextCheck(),p.ruleVersion(),p.coverage()))
                .toList();
        return new Assessment.Input(tools,edges,tasks,evidence,stale);
    }

    static String basis(CurrentConfiguration.State state) {
        var revisions=state.references().stream().map(r->r.asset().id()+":"+r.asset().revision())
                .sorted().collect(Collectors.joining(","));
        return uuid(state.environment().id()+":"+state.environment().revision()+":"+revisions);
    }

    public ResponseEntity<List<Assessment.Finding>> findings(String id,Listing page,boolean direct) {
        var state=current.read(id);
        String base=basis(state);
        var analysis=new Assessment(input(state,direct));
        var results=direct?analysis.fulfillment():analysis.compatibility();
        record Entry(String id,Assessment.Finding finding) {}
        List<Entry> rows=new ArrayList<>();
        String q=page.q().toLowerCase(Locale.ROOT);
        for (int i=0;i<results.size();i++){
            var row=results.get(i);
            if ((row.target()+" "+row.status()+" "+row.reason()).toLowerCase(Locale.ROOT).contains(q))
                rows.add(new Entry(uuid(base+":"+direct+":"+page.sort()+":"+q+":"+i),row));
        }
        if ("name".equals(page.sort())) rows.sort(Comparator.comparing(e->e.finding().target()));
        int start=0;
        if (page.cursor()!=null) {
            while (start<rows.size() && !rows.get(start).id().equals(page.cursor())) start++;
            if (start==rows.size()) throw Problem.missing();
            start++;
        }
        var response=ResponseEntity.ok().header("Analysis-Base",base).cacheControl(org.springframework.http.CacheControl.noStore());
        int end=Math.min(start+page.limit(),rows.size());
        if (end<rows.size()) response.header("Next-Cursor",rows.get(end-1).id());
        return response.body(rows.subList(start,end).stream().map(Entry::finding).toList());
    }

    public ResponseEntity<Costs.Total> costs(String id,LocalDate start,LocalDate endExclusive) {
        var state=current.read(id);
        var charges=state.references().stream().collect(Collectors.toMap(
                r->r.asset().name()+" · "+r.asset().id(),r->r.asset().charges()==null?
                        List.<com.withly.common.Charge>of():r.asset().charges(),(a,b)->a,LinkedHashMap::new));
        return ResponseEntity.ok().header("Analysis-Base",basis(state)).cacheControl(org.springframework.http.CacheControl.noStore())
                .body(Costs.calculate(charges,start,endExclusive));
    }
}
