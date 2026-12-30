package com.withly.analysis;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.withly.common.Charge;
import com.withly.common.Source;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Pure evaluation of inputs supplied by the environment module. */
public final class Assessment {
    public record Tool(String id,String name,String model,String version,long revision,
                       String role,List<String> shared,List<Charge> charges) {
        String label() { return name+" · "+role+" ["+id.substring(0,6)+"]"; }
        String scope() { return label()+" ("+Objects.requireNonNullElse(model,"모델 미입력")+
                " / "+Objects.requireNonNullElse(version,"버전 미입력")+")"; }
    }
    public record Edge(String from,String to,String kind) {}
    public record Task(String name,List<String> conditions,List<String> assets) {}
    public record Scope(String model,String versions) {
        boolean covers(Tool tool) {
            return model!=null && tool.model()!=null && !model.isBlank()
                    && !Set.of("unknown","미확인","미입력","N/A","-","*").contains(model.strip())
                    && model.strip().equals(tool.model().strip()) && VersionRange.covers(tool.version(),versions);
        }
    }
    public record Proof(String target,String requirement,String outcome,String note,
                        Source source,String nextCheck,String ruleVersion,Map<String,Scope> coverage) {}
    public record Input(List<Tool> tools,List<Edge> edges,List<Task> tasks,List<Proof> proofs,boolean stale) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Finding(String target,String status,String reason,Source source,String nextCheck,
                          String category,List<Proof> evidence) {}
    private record Decision(boolean failed,boolean uncertain,boolean conditional,
                            List<String> reasons,List<String> checks,List<Proof> evidence) {}

    private final Input input;
    private final Map<String,Tool> tools;
    private final Map<String,List<Proof>> facts;

    public Assessment(Input input) {
        this.input=input;
        this.tools=input.tools().stream().collect(Collectors.toMap(Tool::id,Function.identity()));
        this.facts=input.proofs().stream().collect(Collectors.groupingBy(Proof::target));
    }

    private boolean confirmed(Proof proof,List<String> ids) {
        var coverage=proof.coverage();
        if (coverage==null || coverage.size()!=ids.size()) return false;
        for (String id:ids) {
            var scope=coverage.get(id);
            if (scope==null || !scope.covers(tools.get(id))) return false;
        }
        var src=proof.source();
        return src.checkedOn()!=null && src.edition()!=null && src.region()!=null &&
                Set.of("official","observed","user").contains(src.kind());
    }

    private Decision assess(String key,List<String> ids,String label) {
        var proofs=facts.getOrDefault(key,List.of());
        List<String> reasons=new ArrayList<>(), checks=new ArrayList<>();
        if (proofs.isEmpty()) checks.add(label+" · 필수 조건별 근거 확인");
        if (input.stale() && !proofs.isEmpty()) checks.add("구성 또는 자산 변경 · 근거 재확인");
        for (String id:ids) {
            var item=tools.get(id);
            if (item.model()==null || item.version()==null) checks.add(item.label()+" 모델·버전 확인");
        }
        boolean failed=false, uncertain=!checks.isEmpty(), conditional=false;
        if (!uncertain) {
            var rules=proofs.stream().collect(Collectors.groupingBy(Proof::requirement,LinkedHashMap::new,Collectors.toList()));
            for (var rule:rules.entrySet()) {
                Set<String> decisions=new HashSet<>();
                for (var proof:rule.getValue()) {
                    var source=proof.source();
                    if (!confirmed(proof,ids)) {
                        uncertain=true;
                        checks.add(rule.getKey()+" · 자산별 모델·버전 범위와 확인일·적용 판본·지역·출처 확인 ("+source.kind()+")");
                        continue;
                    }
                    String state=proof.outcome();
                    reasons.add(rule.getKey()+" · "+proof.note());
                    if (proof.nextCheck()!=null) checks.add(proof.nextCheck());
                    switch(state) {
                        case "ended" -> reasons.add("지원 종료 · 실행 가능 여부 별도 확인");
                        case "excluded" -> { reasons.add("공식 지원 제외 · 실행 불가 미판정"); decisions.add("excluded"); }
                        case "success","failure" -> reasons.add("실행 관찰 · "+(state.equals("success")?"성공":"실패"));
                        default -> decisions.add(state);
                    }
                }
                if (decisions.size()!=1 || decisions.contains("unknown")) {
                    uncertain=true;
                    checks.add(rule.getKey()+(decisions.size()>1?" · 근거 충돌 확인":" · 조건 확인 필요"));
                } else {
                    String state=decisions.iterator().next();
                    failed|=state.equals("fail") || state.equals("excluded");
                    conditional|=state.equals("conditional");
                }
            }
        }
        return new Decision(failed,uncertain,conditional,reasons,checks,proofs);
    }

    private Finding finding(String target,String status,String category,Decision d) {
        String message=d.reasons().isEmpty()?"판정 가능한 근거 없음":String.join(" / ",d.reasons());
        return new Finding(target,status,message,d.evidence().size()==1?d.evidence().getFirst().source():null,
                d.checks().isEmpty()?null:String.join(" / ",new LinkedHashSet<>(d.checks())),category,d.evidence());
    }

    private static String kind(String kind) {
        return switch(kind) {
            case "installed" -> "설치됨";
            case "connected" -> "연결됨";
            case "depends" -> "의존함";
            case "uses" -> "사용함";
            default -> throw new IllegalArgumentException("Unsupported saved relation");
        };
    }

    public List<Finding> compatibility() {
        List<Finding> result=new ArrayList<>();
        for(int i=0;i<input.edges().size();i++){
            var edge=input.edges().get(i);
            String label=tools.get(edge.from()).scope()+" → "+kind(edge.kind())+" → "+tools.get(edge.to()).scope();
            var decision=assess("R:"+i,List.of(edge.from(),edge.to()),label);
            String status=decision.failed()?"비호환":decision.uncertain()?"미확인":decision.conditional()?"조건부 호환":"호환";
            result.add(finding(label,status,"relation",decision));
        }
        return result;
    }

    private Finding task(int index,Task task,List<Finding> compatibility) {
        boolean failed=task.assets().isEmpty();
        boolean unknown=task.conditions().isEmpty();
        List<String> reasons=new ArrayList<>(), checks=new ArrayList<>();
        List<Proof> evidence=new ArrayList<>();
        if (failed) reasons.add("필수 역할의 사용 자산이 없습니다.");
        if (unknown) checks.add("작업 조건을 입력하세요.");
        for(int j=0;j<task.conditions().size();j++){
            for(String id:task.assets()) {
                String condition=task.conditions().get(j)+" · "+tools.get(id).label();
                var d=assess("T:"+index+":"+j+":"+id,List.of(id),condition);
                reasons.add(condition);
                reasons.addAll(d.reasons());
                checks.addAll(d.checks());
                evidence.addAll(d.evidence());
                failed|=d.failed();
                unknown|=d.uncertain() || d.conditional();
            }
        }
        for(int i=0;i<input.edges().size();i++) {
            var edge=input.edges().get(i);
            if (!task.assets().contains(edge.from()) || !task.assets().contains(edge.to())) continue;
            var result=compatibility.get(i);
            reasons.add(result.target()+" · "+result.status());
            if (result.nextCheck()!=null) checks.add(result.nextCheck());
            evidence.addAll(result.evidence());
            failed|=result.status().equals("비호환");
            unknown|=!result.status().equals("호환");
        }
        if (!failed && !unknown) reasons.add("확인한 조건 충족 · 실제 작업 성공은 별도 확인");
        return finding(task.name(),failed?"미충족":unknown?"미확인":"충족","task",
                new Decision(failed,unknown,false,reasons,checks,evidence));
    }

    public List<Finding> fulfillment() {
        var compatibility=compatibility();
        List<Finding> result=new ArrayList<>();
        for (int i=0;i<input.tasks().size();i++) result.add(task(i,input.tasks().get(i),compatibility));
        for (var tool:input.tools()) {
            var lines=new ArrayList<String>();
            for(var edge:input.edges()){
                if (edge.from().equals(tool.id()) || edge.to().equals(tool.id()))
                    lines.add(tools.get(edge.from()).label()+" → "+kind(edge.kind())+" → "+tools.get(edge.to()).label());
            }
            for (var task:input.tasks()) if (task.assets().contains(tool.id())) lines.add("필수 작업 · "+task.name());
            lines.addAll(tool.shared());
            result.add(new Finding(tool.label(),"직접 연결","이 환경의 역할 · "+tool.role()+
                    (lines.isEmpty()?"":" / "+String.join(" / ",lines)),null,null,"impact",List.of()));
        }
        return result;
    }
}
