package com.withly.asset;

import com.withly.common.*;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class AssetService {
    public record Input(String name, String type) {}
    public record View(String id, String name, String type, long revision, String status) {}
    private final AssetRepository repository;
    private final Workspace workspace;
    private final Receipts receipts;

    public AssetService(AssetRepository repository, Workspace workspace, Receipts receipts) {
        this.repository=repository;
        this.workspace=workspace;
        this.receipts=receipts;
    }

    @Transactional
    public View register(Input input, String key) {
        String name=Checks.text(input.name(),100);
        String type=Checks.text(input.type(),16);
        if (!Set.of("physical","software","service","ai").contains(type)) throw Problem.invalid();
        return receipts.once("register",key,input,View.class,
                () -> view(repository.save(new Asset(workspace.id(),name,type))));
    }

    public View get(String id) {
        return repository.findByWorkspaceIdAndId(workspace.id(),Checks.id(id))
                .map(this::view).orElseThrow(Problem::missing);
    }

    public List<View> list(Listing query) {
        String anchor=query.cursor()==null?"":get(query.cursor()).name();
        return repository.search(workspace.id(),query.q(),query.cursor(),anchor,query.sort(),
                PageRequest.of(0,query.limit()+1)).stream().map(this::view).toList();
    }

    private View view(Asset row) {
        return new View(row.id,row.name,row.kind,row.revision,"owned");
    }
}
