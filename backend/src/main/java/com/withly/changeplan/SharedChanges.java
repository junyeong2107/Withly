package com.withly.changeplan;

import com.withly.environment.CurrentConfiguration;
import com.withly.environment.EnvironmentService;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Explain only the one-hop facts already used by Snapshot.matches. Never decide validity here. */
public final class SharedChanges {
    private SharedChanges() {}

    public record Target(String assetId,String assetName,String environmentId,String environmentName,
                         String neighborId,String neighborName) {}
    public record Value(String text,EnvironmentService.Task task,EnvironmentService.Relation relation) {}
    public record Detail(Target target,String field,String action,Value before,Value after) {}

    public static List<Detail> between(Comparison.Snapshot saved,Map<String,List<CurrentConfiguration.SharedUse>> live) {
        var changes=new ArrayList<Detail>();
        var names=new HashMap<String,String>();
        saved.input().tools().forEach(a->names.put(a.id(),a.name()));
        saved.candidates().forEach(a->names.put(a.id(),a.name()));
        if(saved.directSharing()==null) {
            // Earlier snapshots have only display labels, not a verifiable environment/asset pairing.
            changes.add(new Detail(new Target(null,null,null,null,null,null),"sharing","unrecorded",null,null));
            return List.copyOf(changes);
        }
        var ids=new TreeSet<>(saved.directSharing().keySet());
        ids.addAll(live.keySet());
        for(String id:ids) {
            var old=byRoom(saved.directSharing().getOrDefault(id,List.of()));
            var current=byRoom(live.getOrDefault(id,List.of()));
            var rooms=new TreeSet<>(old.keySet());
            rooms.addAll(current.keySet());
            for(String room:rooms){
                var previous=old.get(room);
                var next=current.get(room);
                if(Objects.equals(previous,next)) continue;
                var usage=(next==null?previous:next).usage();
                var target=new Target(id,names.get(id),room,usage.name(),null,null);
                new Scope(target,changes).compare(previous,next);
            }
        }
        return List.copyOf(changes);
    }

    private static Map<String,CurrentConfiguration.SharedUse> byRoom(List<CurrentConfiguration.SharedUse> uses){
        return uses.stream().collect(Collectors.toMap(use->use.usage().environmentId(),Function.identity()));
    }

    private record Scope(Target target,List<Detail> output) {
        void emit(String field,Value before,Value after) {
            String action=before==null?"added":after==null?"removed":"changed";
            output.add(new Detail(target,field,action,before,after));
        }

        void text(String field,String before,String after) {
            if(!Objects.equals(before,after)) emit(field,new Value(before,null,null),new Value(after,null,null));
        }

        void compare(CurrentConfiguration.SharedUse before,CurrentConfiguration.SharedUse after) {
            if(before==null || after==null){
                emit("environment",before==null?null:new Value(before.usage().name(),null,null),
                        after==null?null:new Value(after.usage().name(),null,null));
                emit("role",before==null?null:new Value(before.usage().role(),null,null),
                        after==null?null:new Value(after.usage().role(),null,null));
            }else{
                text("environment",before.usage().name(),after.usage().name());
                text("role",before.usage().role(),after.usage().role());
            }
            tasks(before==null?List.of():before.tasks(),after==null?List.of():after.tasks());
            var saved=neighbors(before);
            var live=neighbors(after);
            var peers=new TreeSet<>(saved.keySet());
            peers.addAll(live.keySet());
            for(String peer:peers){
                var old=saved.getOrDefault(peer,List.of());
                var now=live.getOrDefault(peer,List.of());
                var representative=(now.isEmpty()?old:now).getFirst();
                var scope=new Target(target.assetId(),target.assetName(),target.environmentId(),
                        target.environmentName(),peer,representative.name());
                new Scope(scope,output).peer(old,now);
            }
        }

        private Map<String,List<CurrentConfiguration.Neighbor>> neighbors(CurrentConfiguration.SharedUse use) {
            if(use==null) return Map.of();
            return use.neighbors().stream().collect(Collectors.groupingBy(n->{
                var r=n.edge();
                return target.assetId().equals(r.fromAssetId())?r.toAssetId():r.fromAssetId();
            }));
        }

        void peer(List<CurrentConfiguration.Neighbor> old,List<CurrentConfiguration.Neighbor> now) {
            if(!old.isEmpty() && !now.isEmpty()){
                var from=old.getFirst();
                var to=now.getFirst();
                text("name",from.name(),to.name());
                text("neighborRole",from.role(),to.role());
                if(from.status()==null){
                    // 09.7.7 had the endpoints, name and role but no peer details.
                    missing("model",to.model());
                    missing("version",to.version());
                    missing("status",to.status());
                }else{
                    text("model",from.model(),to.model());
                    text("version",from.version(),to.version());
                    text("status",from.status(),to.status());
                }
            }
            var left=new ArrayList<>(old.stream().map(CurrentConfiguration.Neighbor::edge).toList());
            var right=new ArrayList<>(now.stream().map(CurrentConfiguration.Neighbor::edge).toList());
            cancelEqual(left,right);
            // Pair only unambiguous edges between the same two IDs.
            pair(left,right,EnvironmentService.Relation::fromAssetId,this::edge);
            pair(left,right,EnvironmentService.Relation::kind,this::edge);
            if(left.size()==1 && right.size()==1)edge(left.removeFirst(),right.removeFirst());
            left.forEach(r->edge(r,null));
            right.forEach(r->edge(null,r));
        }

        void missing(String field,String live) {
            output.add(new Detail(target,field,"unrecorded",null,new Value(live,null,null)));
        }

        void edge(EnvironmentService.Relation from,EnvironmentService.Relation to) {
            emit("relation",from==null?null:new Value(null,null,from),to==null?null:new Value(null,null,to));
        }

        void tasks(List<EnvironmentService.Task> old,List<EnvironmentService.Task> now){
            var left=new ArrayList<>(old);
            var right=new ArrayList<>(now);
            cancelEqual(left,right);
            if(left.isEmpty() && right.isEmpty()){
                for(int i=0;i<old.size();i++) if(!old.get(i).equals(now.get(i)))
                    emit("taskOrder",new Value(String.valueOf(i+1),old.get(i),null),
                            new Value(String.valueOf(i+1),now.get(i),null));
                return;
            }
            // Tasks have no persistent ID. Match a unique participant set or unique conditions
            // within one name. Never infer ambiguous edits from array position.
            pair(left,right,t->List.of(t.name(),new TreeSet<>(t.assetIds())),this::task);
            pair(left,right,t->List.of(t.name(),t.conditions()),this::task);
            pair(left,right,EnvironmentService.Task::name,this::task);
            left.forEach(t->task(t,null));
            right.forEach(t->task(null,t));
        }

        void task(EnvironmentService.Task before,EnvironmentService.Task after){
            var a=before==null?null:new Value(null,before,null);
            var b=after==null?null:new Value(null,after,null);
            if(before==null||after==null) emit("task",a,b);
            else{
                if(!before.conditions().equals(after.conditions())) emit("conditions",a,b);
                if(!before.assetIds().equals(after.assetIds())) emit("participants",a,b);
            }
        }
    }

    private static <T> void cancelEqual(List<T> left,List<T> right) {
        left.removeIf(right::remove);
    }

    private static <T,K> void pair(List<T> left,List<T> right,Function<T,K> key,
                                   java.util.function.BiConsumer<T,T> report) {
        var saved=left.stream().collect(Collectors.groupingBy(key));
        var current=right.stream().collect(Collectors.groupingBy(key));
        for(var a:List.copyOf(left)){
            var id=key.apply(a);
            var matches=current.getOrDefault(id,List.of());
            if(saved.get(id).size()!=1 || matches.size()!=1)continue;
            var b=matches.getFirst();
            left.remove(a);
            right.remove(b);
            report.accept(a,b);
        }
    }
}
