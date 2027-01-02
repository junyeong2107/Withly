package com.withly.changeplan;

import com.withly.analysis.Assessment;
import com.withly.analysis.Costs;
import com.withly.asset.AssetService;
import com.withly.common.Charge;
import com.withly.common.Problem;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

import static com.withly.changeplan.Comparison.*;

/** Projection only. No service capable of applying a change is supplied here. */
final class ComparisonEngine {
    static final String RULE="P05-P08/09.7.7";
    private final Snapshot snapshot;
    private final Period period;
    private final List<String> impacts=new ArrayList<>();
    private final Set<String> checks=new LinkedHashSet<>();
    private final List<String> differences=new ArrayList<>();
    private final Map<String,List<Charge>> baseline=new LinkedHashMap<>();
    private final Map<String,List<Charge>> proposed=new LinkedHashMap<>();
    private final Map<String,Assessment.Tool> current=new LinkedHashMap<>();
    private final Map<String,Assessment.Tool> virtual=new LinkedHashMap<>();
    private final Set<String> changed=new HashSet<>();
    private final Map<String,String> substitution=new HashMap<>();
    private final Set<String> remaining;
    private boolean unresolved;

    ComparisonEngine(Snapshot snapshot,Period period) {
        this.snapshot=snapshot;
        this.period=period;
        this.remaining=new HashSet<>(period.endedPayments());
    }

    private String key(Assessment.Tool a) { return a.name()+" · "+a.id(); }

    private void project(int index) {
        var change=snapshot.changes().get(index);
        var line=snapshot.lines().get(index);
        var old=current.get(change.targetId());
        String label=switch(change.kind()) {
            case "remove" -> "제거";
            case "add" -> "추가";
            case "replace" -> "교체";
            case "update" -> "업데이트";
            default -> throw Problem.invalid();
        };
        String before=old==null?"새 연결":old.name()+" · "+old.role();
        String changeLabel=label+" · "+before;
        if(old!=null) {
            changed.add(old.id());
            virtual.remove(old.id());
            impacts.add(changeLabel+" · 직접 작업 "+String.join(", ",line.tasks())+" · 관계 "+line.relations().size()+"개");
            for(String shared:old.shared()) impacts.add(old.name()+" · "+shared+
                    (change.kind().equals("update")?" · 자산 자체 변경 검토":" · 여기서만 연결 변경"));
            if(!change.kind().equals("update")){
                List<Charge> retained=new ArrayList<>();
                for(var charge:old.charges()) {
                    boolean recurring=Set.of("monthly","yearly").contains(charge.kind());
                    if(recurring && old.shared().isEmpty() && period.endedPayments().contains(charge.paymentKey())){
                        remaining.remove(charge.paymentKey());
                        impacts.add(old.name()+" · 기간 시작 전 종료 확인 · "+charge.paymentKey());
                    } else {
                        retained.add(charge);
                        if(recurring) impacts.add(old.name()+" · 기존 계약 유지 · "+charge.paymentKey());
                    }
                }
                if(!old.charges().isEmpty() && retained.isEmpty()) proposed.remove(key(old));
                else if(retained.isEmpty()) { checks.add(old.name()+" · 제거해도 기존 계약 종료는 별도 확인"); proposed.put(key(old),retained); }
                else proposed.put(key(old),retained);
            }
        }
        if(change.kind().equals("remove")){
            differences.add(changeLabel);
            return;
        }

        var c=change.candidate();
        boolean update=change.kind().equals("update");
        String id=update?old.id():change.existingId()!=null?change.existingId():"draft-"+index;
        Assessment.Tool next;
        if(c==null) {
            var owned=snapshot.candidates().stream().filter(a->a.id().equals(id)).findFirst().orElseThrow(Problem::missing);
            var charges=new ArrayList<Charge>();
            if(owned.charges()!=null) charges.addAll(owned.charges());
            if(change.proposedCharges()!=null) charges.addAll(change.proposedCharges());
            next=new Assessment.Tool(id,owned.name(),owned.model(),owned.version(),owned.revision(),change.role(),
                    snapshot.candidateSharing().getOrDefault(id,List.of()),charges);
        } else {
            var charges=new ArrayList<Charge>();
            if(update) {
                charges.addAll(old.charges());
                proposed.remove(key(old));
            }
            if(c.charges()!=null) charges.addAll(c.charges());
            next=new Assessment.Tool(id,c.name(),c.model()!=null?c.model():update?old.model():null,
                    c.version()!=null?c.version():update?old.version():null,update?old.revision():0,
                    change.role(),update?old.shared():List.of(),charges);
        }
        virtual.put(id,next);
        if(update && !old.shared().isEmpty() && !old.charges().equals(next.charges()))
            impacts.add(old.name()+" · 공유 결제 조건은 다른 환경에서도 확인하세요.");
        proposed.put(key(next),next.charges());
        changed.add(id);
        if(old!=null) substitution.put(old.id(),id);
        differences.add(changeLabel+" → "+next.name()+" · "+next.role());
        impacts.add(next.name()+" · "+next.role()+" · "+label);
        if(change.conditions()!=null) for(String condition:change.conditions()){
            checks.add(next.name()+" · "+condition+" · 후보 조건 근거 확인");
            unresolved=true;
        }
    }

    private Assessment.Input projectInput() {
        var base=snapshot.input();
        var edges=base.edges().stream().map(edge->new Assessment.Edge(
            substitution.getOrDefault(edge.from(),edge.from()),substitution.getOrDefault(edge.to(),edge.to()),edge.kind())).toList();
        var tasks=base.tasks().stream().map(t->new Assessment.Task(t.name(),t.conditions(),
            t.assets().stream().map(id->substitution.getOrDefault(id,id)).toList())).toList();
        // Preserve the original indexes of requirements. Even an identical model
        // cannot re-use proof from another device or a previous installation.
        var proofs=base.proofs().stream().filter(p->p.coverage()!=null &&
                Collections.disjoint(p.coverage().keySet(),changed)).toList();
        for(var edge:base.edges()) {
            if(changed.contains(edge.from()) || changed.contains(edge.to()))
                impacts.add(current.get(edge.from()).name()+" → "+Assessment.kind(edge.kind())+" → "+current.get(edge.to()).name()+" · 양쪽 연결 조건 재확인");
        }
        var tools=new ArrayList<>(virtual.values());
        for(var tool:current.values()) if(!virtual.containsKey(tool.id()) && !substitution.containsKey(tool.id()))
            tools.add(new Assessment.Tool(tool.id(),tool.name()+" (제거)",null,null,tool.revision(),tool.role(),List.of(),List.of()));
        return new Assessment.Input(tools,edges,tasks,proofs,base.stale());
    }

    private Report evaluate(Assessment.Input input,Map<String,Assessment.Tool> active,
                            Map<String,List<Charge>> payments,List<String> impact){
        var assessment=new Assessment(input);
        var edges=new ArrayList<>(assessment.compatibility());
        var findings=assessment.fulfillment();
        var tasks=new ArrayList<>(findings.stream().filter(r->r.category().equals("task")).toList());
        for(int i=0;i<input.edges().size();i++){
            var edge=input.edges().get(i);
            var row=edges.get(i);
            if(!active.containsKey(edge.from()) || !active.containsKey(edge.to()))
                edges.set(i,absent(row,"필수 연결의 한쪽 역할이 제거됐습니다.","비호환"));
        }
        for(int i=0;i<input.tasks().size();i++){
            var needed=input.tasks().get(i);
            if(!active.keySet().containsAll(needed.assets()))
                tasks.set(i,absent(tasks.get(i),"작업에 필요한 구성 요소가 제거됐습니다.","미충족"));
        }
        var direct=new ArrayList<>(impact);
        for(var row:findings) if(row.category().equals("impact"))
            direct.add(row.target()+" · "+row.reason());
        if(direct.isEmpty()) direct.add("확인 범위에서 직접 영향 없음");
        direct.add("간접 영향은 평가하지 않았습니다.");
        var cost=Costs.calculate(payments,period.start(),period.endExclusive(),Boolean.TRUE.equals(period.deductRecovery()),
                active.size()!=0 && payments.isEmpty() && !period.endedPayments().isEmpty());
        return new Report(List.copyOf(active.values()),edges,tasks,direct,cost);
    }

    private Assessment.Finding absent(Assessment.Finding row,String reason,String status){
        return new Assessment.Finding(row.target(),status,reason+" "+row.reason(),row.source(),row.nextCheck(),row.category(),row.evidence());
    }

    private void check(List<Assessment.Finding> rows,String expected,String side){
        for(var row:rows) if(!expected.equals(row.status())){
            checks.add(side+" · "+row.target()+" · "+row.status()+" · "+Objects.toString(row.nextCheck(),row.reason()));
            if(side.equals("변경안")) unresolved=true;
        }
    }

    Comparison run(long revision) {
        for(var tool:snapshot.input().tools()){
            current.put(tool.id(),tool);
            baseline.put(key(tool),tool.charges());
        }
        virtual.putAll(current);
        proposed.putAll(baseline);
        for(int i=0;i<snapshot.changes().size();i++) project(i);
        if(!remaining.isEmpty()) throw Problem.invalid();
        // A user-confirmed end can leave a known empty schedule.
        var left=evaluate(snapshot.input(),current,baseline,List.of());
        var right=evaluate(projectInput(),virtual,proposed,impacts);
        for(var report:List.of(left,right)){
            String side=report==left?"유지안":"변경안";
            check(report.compatibility(),"호환",side);
            check(report.tasks(),"충족",side);
            for(String issue:report.cost().missing()) checks.add(side+" · "+issue);
        }
        boolean full=left.cost().status().equals("complete") && right.cost().status().equals("complete");
        boolean suspended=left.cost().status().equals("suspended") || right.cost().status().equals("suspended");
        String delta=new BigDecimal(left.cost().exactKRW()).subtract(new BigDecimal(right.cost().exactKRW()))
                .setScale(0,RoundingMode.HALF_UP).toPlainString();
        return new Comparison(UUID.randomUUID().toString(),revision,period,left,right,!unresolved,RULE,
                Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS),snapshot,differences,List.copyOf(checks),
                full?delta:null,full||suspended?null:delta);
    }
}
