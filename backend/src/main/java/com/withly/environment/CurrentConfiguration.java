package com.withly.environment;

import com.withly.asset.AssetService;
import com.withly.common.Problem;
import com.withly.common.Workspace;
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
