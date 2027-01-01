package com.withly.asset;

import com.withly.common.*;
import com.withly.catalog.CatalogService;
import com.fasterxml.jackson.annotation.JsonInclude;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class AssetService {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Input(String name, String type, String itemId, String manufacturer, String model,
                        String version, String edition, String planName, String possession, Boolean subscription,List<Charge> charges) {
        public Input(String name,String type,String itemId,String manufacturer,String model,String version,
                     String edition,String planName,String possession,Boolean subscription) {
            this(name,type,itemId,manufacturer,model,version,edition,planName,possession,subscription,null);
        }
        public Input(String name,String type) {
            this(name,type,null,null,null,null,null,null,null,null);
        }
    }
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record View(String id,String name,String type,long revision,String status,String itemId,
                       String manufacturer,String model,String version,String edition,String planName,
                       String possession,Boolean subscription,List<Charge> charges) {}
    private final ObjectMapper json;
    private final CatalogService catalog;
    private final AssetRepository repository;
    private final Workspace workspace;
    private final Receipts receipts;

    public AssetService(AssetRepository repository, Workspace workspace, Receipts receipts, CatalogService catalog, ObjectMapper json) {
        this.json=json;
        this.catalog=catalog;
        this.repository=repository;
        this.workspace=workspace;
        this.receipts=receipts;
    }

    @Transactional
    public View register(Input input, String key) {
        return receipts.once("register",key,input,View.class,() -> {
            Asset row=new Asset(workspace.id(),input.name(),input.type());
            apply(row,input);
            return view(repository.saveAndFlush(row));
        });
    }

    private String optional(String value) {
        return value==null ? null : Checks.text(value,100);
    }

    private void apply(Asset row,Input input) {
        row.name=Checks.text(input.name(),100);
        row.kind=Checks.text(input.type(),16);
        if (!Set.of("physical","software","service","ai").contains(row.kind)) throw Problem.invalid();
        if (input.itemId()!=null) {
            var item=catalog.item(input.itemId());
            if (!item.type().equals(row.kind)) throw Problem.invalid();
            row.itemId=item.id();
        }
        row.manufacturer=optional(input.manufacturer());
        row.model=optional(input.model());
        row.version=optional(input.version());
        row.edition=optional(input.edition());
        row.planName=optional(input.planName());
        row.possession=optional(input.possession());
        row.subscription=input.subscription();
        if (input.charges()!=null) {
            if (input.charges().size()>100 || input.charges().stream().anyMatch(java.util.Objects::isNull))
                throw Problem.invalid();
            row.charges=json.writeValueAsString(input.charges());
        }
    }

    private Asset lock(String id) {
        return repository.findLockedByWorkspaceIdAndId(workspace.id(),Checks.id(id)).orElseThrow(Problem::missing);
    }

    @Transactional
    public void requireActive(String id) {
        active(lock(id));
    }

    private void active(Asset row) {
        if (row.archived) throw Problem.conflict("INVALID_STATE","보관한 자산입니다.",row.revision);
    }

    private Asset current(String id,long revision) {
        Asset row=lock(id);
        if (row.revision!=revision) throw Problem.conflict("STALE_BASE","자산을 다시 조회하세요.",row.revision);
        return row;
    }

    @Transactional
    public void archive(String id,long revision) {
        current(id,revision).archived=true;
    }

    private String field(JsonNode patch,String key,String previous) {
        if (!patch.has(key)) return previous;
        var value=patch.get(key);
        if (value.isNull()) return null;
        if (!value.isString()) throw Problem.invalid();
        return value.asString();
    }

    @Transactional
    public View edit(String id,long revision,JsonNode patch) {
        var row=current(id,revision);
        active(row);
        if (!patch.isObject() || patch.isEmpty() || !Set.of("name","type","itemId","manufacturer",
                "model","version","edition","planName","possession","subscription","charges").containsAll(patch.propertyNames()))
            throw Problem.invalid();
        List<Charge> charges=null;
        if (patch.has("charges")) {
            if (!patch.get("charges").isArray()) throw Problem.invalid();
            try {
                charges=java.util.Arrays.asList(json.treeToValue(patch.get("charges"),Charge[].class));
            } catch (tools.jackson.core.JacksonException failure) {
                throw Problem.invalid();
            }
        }
        Boolean subscription=row.subscription;
        if (patch.has("subscription")) {
            var value=patch.get("subscription");
            if (!value.isNull() && !value.isBoolean()) throw Problem.invalid();
            subscription=value.isNull()?null:value.asBoolean();
        }
        String type=field(patch,"type",row.kind);
        String itemId=field(patch,"itemId",row.itemId);
        // An unchanged private reference survives withdrawal without reading catalog metadata.
        boolean retain=row.itemId!=null && row.itemId.equals(itemId) && row.kind.equals(type);
        if (!retain) row.itemId=null;
        apply(row,new Input(field(patch,"name",row.name),type,retain?null:itemId,
                field(patch,"manufacturer",row.manufacturer),field(patch,"model",row.model),
                field(patch,"version",row.version),field(patch,"edition",row.edition),
                field(patch,"planName",row.planName),field(patch,"possession",row.possession),subscription,charges));
        return view(repository.saveAndFlush(row));
    }

    public record Origin(String kind,String rights,java.time.LocalDate checkedOn,String edition,String region,
                         List<String> conditions) {}
    public record Preview(Input input,Origin source) {}

    public boolean sameListing(Input previous,Origin saved) {
        var visible=catalog.visibleItem(previous.itemId());
        if (visible.isEmpty()) return false;
        var item=visible.get();
        return item.name().equals(previous.name()) && item.type().equals(previous.type())
                && java.util.Objects.equals(item.version(),previous.version()) && saved.equals(origin(item));
    }

    public Origin visibleOrigin(String id) {
        return id==null?null:catalog.visibleItem(id).map(this::origin).orElse(null);
    }

    private Origin origin(CatalogService.Item item) {
        var s=item.source();
        return new Origin(s.kind(),s.rights(),s.checkedOn(),s.edition(),s.region(),item.conditions());
    }

    // Same validation as registration, without persisting or creating a receipt.
    public Preview preview(Input input) {
        var row=new Asset(workspace.id(),input.name(),input.type());
        apply(row,input);
        Origin source=null;
        if (row.itemId!=null) {
            var item=catalog.item(row.itemId);
            if (!item.name().equals(row.name) || row.version!=null && !row.version.equals(item.version()))
                throw Problem.invalid();
            row.version=item.version();
            source=origin(item);
        }
        return new Preview(new Input(row.name,row.kind,row.itemId,row.manufacturer,row.model,row.version,
                row.edition,row.planName,row.possession,row.subscription,input.charges()),source);
    }

    public View get(String id) {
        return repository.findByWorkspaceIdAndId(workspace.id(),Checks.id(id))
                .map(this::view).orElseThrow(Problem::missing);
    }

    public List<View> referenced(List<String> ids) {
        if (ids.isEmpty()) return List.of();
        return repository.findByWorkspaceIdAndIdIn(workspace.id(),ids).stream().map(this::view).toList();
    }

    public List<View> list(Listing query) {
        String anchor=query.cursor()==null?"":get(query.cursor()).name();
        return repository.search(workspace.id(),query.q(),query.cursor(),anchor,query.sort(),
                PageRequest.of(0,query.limit()+1)).stream().map(this::view).toList();
    }

    private View view(Asset row) {
        return new View(row.id,row.name,row.kind,row.revision,row.archived?"archived":"owned",row.itemId,
                row.manufacturer,row.model,row.version,row.edition,row.planName,row.possession,row.subscription,
                row.charges==null?null:List.of(json.readValue(row.charges,Charge[].class)));
    }
}
