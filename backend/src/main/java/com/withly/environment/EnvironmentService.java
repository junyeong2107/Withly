package com.withly.environment;

import com.withly.asset.AssetService;
import com.withly.common.*;
import org.springframework.dao.DataIntegrityViolationException;
import java.util.List;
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
    public record View(String id,String name,String purpose,long revision,List<Link> assets,
                       List<String> tasks,List<String> relations) {}

    private final EnvironmentRepository environments;
    private final PurposeRepository purposes;
    private final AssetService assets;
    private final Workspace scope;
    private final Receipts receipts;

    public EnvironmentService(EnvironmentRepository environments, PurposeRepository purposes,
                              AssetService assets, Workspace scope, Receipts receipts) {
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
            try {
                // Resolve the workspace/name race before recording the successful response.
                environments.flush();
            } catch (DataIntegrityViolationException failure) {
                if (failure.getMostSpecificCause() instanceof java.sql.SQLException sql && sql.getErrorCode()==1062) {
                    throw Problem.conflict("INVALID_STATE","다른 환경 이름을 입력하세요.",null);
                }
                throw failure;
            }
            return view(created);
        });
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

    private View view(Environment e) {
        var links=e.links.stream().map(m->new Link(m.assetId,m.roleName)).toList();
        return new View(e.id,e.name,e.purpose.name(),e.revision,links,List.of(),List.of());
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
        modify(id,version,env->env.remove(Checks.id(assetId)));
    }

    private View modify(String id,long expected, Consumer<Environment> change) {
        var env=environments.lock(scope.id(),id).orElseThrow(Problem::missing);
        if(env.revision!=expected){
            throw Problem.conflict("STALE_BASE","환경 구성이 변경되었습니다. 다시 조회하세요.",env.revision);
        }
        change.accept(env);
        return view(env);
    }
}
