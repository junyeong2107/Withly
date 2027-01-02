package com.withly.environment;

import com.withly.asset.AssetService;
import com.withly.common.Problem;
import com.withly.common.Workspace;
import java.util.Comparator;
import java.util.TreeMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Read the persisted configuration and its references in one MySQL snapshot. */
@Service
public class CurrentConfiguration {
    public record Usage(String environmentId,String name,String role) {}
    public record Reference(AssetService.View asset,String role,List<Usage> shared) {}
    public record State(EnvironmentService.View environment,List<Reference> references) {}

    public record Neighbor(EnvironmentService.Relation edge,String name,String role,
                           String model,String version,String status) {}
    public record SharedUse(Usage usage,List<EnvironmentService.Task> tasks,List<Neighbor> neighbors) {}

    public Map<String,List<SharedUse>> directUses(List<Reference> references) {
        var ids=references.stream().flatMap(ref->ref.shared().stream()).map(Usage::environmentId).distinct().toList();
        if(ids.isEmpty()) return Map.of();
        var environments=rooms.sharedViews(ids);
        if(environments.size()!=ids.size()) throw Problem.missing();
        var sharedIds=references.stream().map(ref->ref.asset().id()).collect(Collectors.toSet());
        var peers=environments.values().stream().flatMap(room->room.relations().stream())
                .filter(edge->sharedIds.contains(edge.fromAssetId()) || sharedIds.contains(edge.toAssetId()))
                .flatMap(edge->java.util.stream.Stream.of(edge.fromAssetId(),edge.toAssetId())).distinct().toList();
        var byId=assets.referenced(peers).stream().collect(Collectors.toMap(AssetService.View::id,asset->asset));
        if(byId.size()!=peers.size()) throw Problem.missing();
        var result=new TreeMap<String,List<SharedUse>>();
        for(var ref:references) {
            if(ref.shared().isEmpty()) continue;
            String id=ref.asset().id();
            var uses=ref.shared().stream().sorted(Comparator.comparing(Usage::environmentId)).map(use->{
                var room=environments.get(use.environmentId());
                var tasks=room.tasks().stream().filter(t->t.assetIds().contains(id))
                        .sorted(Comparator.comparing(EnvironmentService.Task::name)).toList();
                var edges=room.relations().stream().filter(r->r.fromAssetId().equals(id)||r.toAssetId().equals(id))
                        .sorted(Comparator.comparing(EnvironmentService.Relation::fromAssetId)
                                .thenComparing(EnvironmentService.Relation::toAssetId)
                                .thenComparing(EnvironmentService.Relation::kind)).toList();
                var neighbors=edges.stream().map(r->{
                    String peer=r.fromAssetId().equals(id)?r.toAssetId():r.fromAssetId();
                    var link=room.assets().stream().filter(l->l.assetId().equals(peer)).findFirst().orElseThrow(Problem::missing);
                    var asset=byId.get(peer);
                    return new Neighbor(r,asset.name(),link.role(),asset.model(),asset.version(),asset.status());
                }).toList();
                return new SharedUse(use,tasks,neighbors);
            }).toList();
            result.put(id,uses);
        }
        return result;
    }

    private final EnvironmentService rooms;
    private final EnvironmentRepository repository;
    private final AssetService assets;
    private final Workspace scope;

    public CurrentConfiguration(EnvironmentService rooms,EnvironmentRepository repository,
                                AssetService assets,Workspace scope) {
        this.rooms=rooms;
        this.repository=repository;
        this.assets=assets;
        this.scope=scope;
    }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public State read(String id) {
        var room=rooms.get(id);
        var ids=room.assets().stream().map(EnvironmentService.Link::assetId).toList();
        if (ids.isEmpty()) return new State(room,List.of());
        var rows=assets.referenced(ids).stream()
                .collect(Collectors.toMap(AssetService.View::id,a->a));
        var shared=usage(room.id(),ids);
        var references=room.assets().stream().map(link->{
            var asset=rows.get(link.assetId());
            if (asset==null) throw Problem.missing();
            return new Reference(asset,link.role(),shared.getOrDefault(asset.id(),List.of()));
        }).toList();
        return new State(room,references);
    }

    public Map<String,List<Usage>> usage(String roomId,List<String> ids) {
        if(ids.isEmpty()) return Map.of();
        return repository.shared(scope.id(),roomId,ids).stream()
                .collect(Collectors.groupingBy(EnvironmentRepository.Usage::getAssetId,
                        Collectors.mapping(row->new Usage(row.getEnvironmentId(),row.getName(),row.getRole()),
                                Collectors.toUnmodifiableList())));
    }
}
