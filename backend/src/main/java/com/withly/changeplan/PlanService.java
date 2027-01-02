package com.withly.changeplan;

import com.withly.asset.AssetService;
import com.withly.common.*;
import com.withly.environment.CurrentConfiguration;
import com.withly.environment.EnvironmentAnalysis;
import org.springframework.transaction.annotation.Isolation;
import com.withly.environment.EnvironmentService;
import static com.withly.changeplan.Plan.*;
import static com.withly.changeplan.PlanRepository.Row;
import java.util.*;
import java.util.stream.Collectors;
import java.time.Instant;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly=true)
public class PlanService {
    private final CurrentConfiguration current;
    private final AssetService assets;
    private final PlanRepository repository;
    private final Receipts receipts;
    private final EnvironmentAnalysis analysis;

    public PlanService(CurrentConfiguration current,AssetService assets,
                       PlanRepository repository,Receipts receipts,EnvironmentAnalysis analysis) {
        this.analysis=analysis;
        this.current=current;
        this.assets=assets;
        this.repository=repository;
        this.receipts=receipts;
    }

    private Subject subject(AssetService.View a,String role) {
        return new Subject(a.id(),a.name(),a.type(),a.manufacturer(),a.model(),a.version(),a.edition(),a.planName(),
                a.possession(),a.subscription(),a.itemId(),a.status(),a.revision(),role);
    }

    private Base snapshot(String id) {
        return base(current.read(id));
    }

    private Map<String,Subject> index(List<Subject> rows) {
        return rows.stream().collect(Collectors.toMap(Subject::id,a->a));
    }

    private void compare(Subject old,Subject fresh,List<Difference> diff) {
        if (fresh==null) {
            diff.add(new Difference(old.id(),old.name(),old.revision(),null,List.of("연결 해제")));
            return;
        }
        if (old.equals(fresh)) return;
        var fields=new ArrayList<String>();
        if (!old.name().equals(fresh.name())) fields.add("이름");
        if (!old.type().equals(fresh.type())) fields.add("유형");
        if (!Objects.equals(old.role(),fresh.role())) fields.add("역할");
        if (!old.status().equals(fresh.status())) fields.add("보관 상태");
        if (!Objects.equals(old.version(),fresh.version())) fields.add("버전");
        if (!Objects.equals(old.model(),fresh.model())) fields.add("모델");
        if (!Objects.equals(old.edition(),fresh.edition())) fields.add("판본");
        if (!Objects.equals(old.planName(),fresh.planName())) fields.add("요금제");
        if (fields.isEmpty()) fields.add("자산 정보 또는 결제 기준");
        diff.add(new Difference(old.id(),old.name(),old.revision(),fresh.revision(),fields));
    }

    private List<Difference> differences(Row row,Base live) {
        var body=row.content();
        var saved=body.base();
        var result=new ArrayList<Difference>();
        if (saved.revision()!=live.revision()) {
            var fields=new ArrayList<String>();
            if (!saved.name().equals(live.name())) fields.add("이름");
            if (!saved.purpose().equals(live.purpose())) fields.add("목적");
            if (!saved.tasks().equals(live.tasks())) fields.add("필수 작업");
            if (!saved.relations().equals(live.relations())) fields.add("방향 관계");
            if (!saved.assets().stream().map(a->new EnvironmentService.Link(a.id(),a.role())).toList()
                    .equals(live.assets().stream().map(a->new EnvironmentService.Link(a.id(),a.role())).toList()))
                fields.add("구성 자산·역할");
            if (fields.isEmpty()) fields.add("구성 수정 번호 또는 판정 근거");
            result.add(new Difference(row.environmentId(),saved.name(),saved.revision(),live.revision(),fields));
        }
        var remaining=index(live.assets());
        for (var a:saved.assets()) compare(a,remaining.remove(a.id()),result);
        for (var added:remaining.values())
            result.add(new Difference(added.id(),added.name(),null,added.revision(),List.of("새 연결")));
        var ids=body.lines().stream().map(Line::existing).filter(Objects::nonNull).map(Subject::id).toList();
        var selected=index(assets.referenced(ids).stream().map(a->subject(a,null)).toList());
        for (int i=0;i<body.lines().size();i++) {
            var line=body.lines().get(i);
            var candidate=body.changes().get(i).candidate();
            if(line.existing()!=null) compare(line.existing(),selected.get(line.existing().id()),result);
            if(line.catalog()!=null && !assets.sameListing(candidate,line.catalog()))
                result.add(new Difference(candidate.itemId(),candidate.name(),null,null,List.of("카탈로그 공개 범위 또는 원자료 변경")));
        }
        return result;
    }

    private Comparison.Snapshot inputs(Row row,CurrentConfiguration.State state) {
        var data=row.content();
        var ids=data.changes().stream().map(Change::existingId).filter(Objects::nonNull).toList();
        var candidates=assets.referenced(ids).stream().sorted(Comparator.comparing(AssetService.View::id)).toList();
        var items=new TreeSet<String>();
        for(var ref:state.references()) if(ref.asset().itemId()!=null) items.add(ref.asset().itemId());
        for(var asset:candidates) if(asset.itemId()!=null) items.add(asset.itemId());
        for(var change:data.changes()) if(change.candidate()!=null && change.candidate().itemId()!=null)
            items.add(change.candidate().itemId());
        var origins=new TreeMap<String,AssetService.Origin>();
        for(String id:items) origins.put(id,assets.visibleOrigin(id));
        var sharing=new TreeMap<String,List<String>>();
        var direct=sharedInputs(state,candidates);
        for(var candidate:candidates)
            sharing.put(candidate.id(),EnvironmentAnalysis.describe(candidate.id(),candidate.name(),direct.getOrDefault(candidate.id(),List.of())));
        return new Comparison.Snapshot(base(state),data.changes(),data.lines(),analysis.input(state,direct),candidates,sharing,origins,direct);
    }

    private Map<String,List<CurrentConfiguration.SharedUse>> sharedInputs(CurrentConfiguration.State state,List<AssetService.View> candidates) {
        var ids=candidates.stream().map(AssetService.View::id).toList();
        var links=current.usage(state.environment().id(),ids);
        var references=new ArrayList<>(state.references());
        for(var candidate:candidates)
            references.add(new CurrentConfiguration.Reference(candidate,"보유 후보",links.getOrDefault(candidate.id(),List.of())));
        return current.directUses(references);
    }

    private static boolean closed(String state) {
        return state.equals("cancelled") || state.equals("kept");
    }

    private View view(Row row,Base live) {
        var body=row.content();
        var drift=closed(body.state())?List.<Difference>of():differences(row,live);
        var result=repository.latest(row.id());
        String validity="none";
        boolean inputsChanged=false;
        var details=List.<SharedChanges.Detail>of();
        var reasons=new ArrayList<String>();
        if(result!=null){
            if(closed(body.state())) validity="historical";
            else {
                if(!drift.isEmpty()) reasons.add("저장한 기준과 현재 구성이 다릅니다.");
                if(!ComparisonEngine.RULE.equals(result.ruleVersion())) reasons.add("분석 규칙이 바뀌었습니다.");
                boolean paused=body.state().equals("deferred") && row.revision()==result.planRevision()+1;
                if(row.revision()!=result.planRevision() && !paused) reasons.add("계획 편집, 재개 또는 기준 갱신 후 재비교가 필요합니다.");
                // A refreshed or edited draft has no current saved analysis until the next comparison.
                boolean samePlan=row.revision()==result.planRevision() || paused;
                if(drift.isEmpty()){
                    var liveInputs=inputs(row,current.read(row.environmentId()));
                    inputsChanged=!result.snapshot().matches(liveInputs);
                    if(samePlan && inputsChanged)
                        details=SharedChanges.between(result.snapshot(),liveInputs.directSharing());
                }else if(samePlan){
                    // A local change can coexist with a shared change. Do not require an expired listing.
                    var candidates=assets.referenced(result.snapshot().candidates().stream().map(AssetService.View::id).toList());
                    details=SharedChanges.between(result.snapshot(),sharedInputs(current.read(row.environmentId()),candidates));
                }
                if(inputsChanged)
                    reasons.add("작업·근거·결제·공유 범위 또는 후보 자료가 달라졌습니다.");
                validity=reasons.isEmpty()?"valid":"expired";
            }
        }
        boolean changedInputs=result!=null && row.revision()==result.planRevision() && inputsChanged;
        String state=closed(body.state()) || (drift.isEmpty() && !changedInputs)?body.state():"stale";
        return new View(row.id(),row.environmentId(),row.name(),row.revision(),body.base().revision(),state,
                body.changes(),body.base(),body.lines(),body.decisions(),drift,body.state(),result,validity,List.copyOf(reasons),details);
    }

    private Row editable(String id,long expected) {
        var row=repository.find(Checks.id(id),true);
        if (row.revision()!=expected)
            throw Problem.conflict("STALE_BASE","계획이 수정되었습니다. 다시 조회하세요.",row.revision());
        if (closed(row.content().state())) throw blocked();
        return row;
    }

    private Problem blocked() {
        return Problem.conflict("INVALID_STATE","현재 계획에서 허용되지 않는 작업입니다.",null);
    }

    private static String optional(String value,int length) {
        return value==null?null:Checks.text(value,length);
    }

    private List<String> conditions(List<String> rows) {
        if (rows==null) return List.of();
        if (rows.size()>50) throw Problem.invalid();
        return rows.stream().map(value->Checks.text(value,200)).toList();
    }

    private void validateVersion(Draft draft,Base live,Base saved) {
        if (draft.baseRevision()==null || draft.baseRevision()<0 || draft.changes()==null ||
                draft.changes().size()>50 || draft.changes().stream().anyMatch(Objects::isNull)) throw Problem.invalid();
        if (draft.baseRevision()!=saved.revision())
            throw Problem.conflict("STALE_BASE","계획의 기준 환경을 다시 확인하세요.",live.revision());
    }

    private Content build(Base live,Draft draft,Content old) {
        boolean refresh=Boolean.TRUE.equals(draft.refreshBase());
        if (refresh && old==null) throw Problem.invalid();
        Base base=old==null || refresh?live:old.base();
        validateVersion(draft,live,base);
        var byId=index(base.assets());
        Map<String,Subject> previous=new HashMap<>();
        Map<String,Line> previousCatalog=new HashMap<>();
        if (old!=null && !refresh) for(int i=0;i<old.changes().size();i++) {
            var line=old.lines().get(i);
            if (line.existing()!=null) previous.put(line.existing().id(),line.existing());
            if (line.catalog()!=null) previousCatalog.put(old.changes().get(i).candidate().itemId(),line);
        }
        Set<String> targets=new HashSet<>(),candidates=new HashSet<>();
        List<Change> changes=new ArrayList<>();
        List<Line> lines=new ArrayList<>();
        Map<String,Long> revisions=new HashMap<>();
        for (var a:base.assets()) revisions.put(a.id(),a.revision());
        for (var input:draft.changes()) {
            String kind=input.kind();
            if (kind==null || !Set.of("add","remove","replace","update").contains(kind)) throw Problem.invalid();
            boolean remove=kind.equals("remove"),add=kind.equals("add"),update=kind.equals("update");
            String target=input.targetId()==null?null:Checks.id(input.targetId());
            if (add!=(target==null)) throw Problem.invalid();
            Subject before=byId.get(target);
            if (!add && before==null) throw Problem.missing();
            if (!add && !targets.add(target)) throw blocked();
            String existingId=input.existingId()==null?null:Checks.id(input.existingId());
            var candidate=input.candidate();
            var planned=input.proposedCharges();
            if (planned!=null && (existingId==null || planned.size()>100 || planned.stream().anyMatch(Objects::isNull)))
                throw Problem.invalid();
            if (remove) {
                if (candidate!=null || existingId!=null || input.role()!=null || input.conditions()!=null || input.source()!=null)
                    throw Problem.invalid();
            } else if ((candidate==null)==(existingId==null) || update && existingId!=null) throw Problem.invalid();
            String role=remove?null:update && input.role()==null?before.role():Checks.text(input.role(),80);
            Subject existing=null;
            AssetService.Origin origin=null;
            String signature=null;
            if (existingId!=null) {
                var selected=assets.get(existingId);
                if (byId.containsKey(existingId) || selected.status().equals("archived")) throw blocked();
                existing=previous.getOrDefault(existingId,subject(selected,null));
                revisions.put(existingId,existing.revision());
                if (live.assets().stream().anyMatch(a->a.id().equals(existingId))) throw blocked();
                signature="asset:"+existingId;
            } else if (candidate!=null) {
                var preview=assets.preview(candidate);
                candidate=preview.input();
                if (update) {
                    if (before.status().equals("archived") || !before.type().equals(candidate.type()) ||
                            candidate.itemId()!=null && !candidate.itemId().equals(before.itemId())) throw blocked();
                    if (unchanged(before,candidate,role,input.conditions())) throw Problem.invalid();
                } else {
                    signature=candidate.itemId()==null?
                            List.of(candidate.type(),candidate.name(),Objects.toString(candidate.model(),""),
                                Objects.toString(candidate.version(),"")).toString().toLowerCase(Locale.ROOT):
                            "item:"+candidate.itemId();
                }
                origin=preview.source();
                var prior=previousCatalog.get(candidate.itemId());
                if (prior!=null) origin=prior.catalog();
            }
            if (signature!=null && !candidates.add(signature)) throw blocked();
            if ((existingId!=null || origin!=null) && input.source()!=null) throw Problem.invalid();
            var notes=conditions(input.conditions());
            var tasks=add?List.<String>of():base.tasks().stream().filter(t->t.assetIds().contains(target))
                    .map(EnvironmentService.Task::name).toList();
            var links=add?List.<EnvironmentService.Relation>of():base.relations().stream()
                    .filter(r->r.fromAssetId().equals(target) || r.toAssetId().equals(target)).toList();
            changes.add(new Change(kind,target,candidate,existingId,role,remove?null:notes,input.source(),planned));
            lines.add(new Line(before,existing,origin,tasks,links));
        }
        if (refresh && draft.assetRevisions()==null) throw Problem.invalid();
        if (draft.assetRevisions()!=null) {
            for (var entry:draft.assetRevisions().entrySet()) {
                Checks.id(entry.getKey());
                if (entry.getValue()==null || entry.getValue()<0) throw Problem.invalid();
            }
        }
        if (draft.assetRevisions()!=null && !revisions.equals(draft.assetRevisions()))
            throw Problem.conflict("STALE_BASE","참조 자산의 변경 내용을 확인하세요.",live.revision());
        String state=changes.isEmpty() || base.assets().isEmpty() ? "draft":"comparable";
        if (old!=null && old.state().equals("deferred")) state="deferred";
        else if (old!=null && !refresh) state="draft";
        return new Content(base,changes,lines,state,old==null?List.of():old.decisions());
    }

    private boolean unchanged(Subject previous,AssetService.Input patch,String role,List<String> conditions) {
        return previous.name().equals(patch.name()) && previous.role().equals(role) &&
            (conditions==null || conditions.isEmpty()) && (patch.charges()==null || patch.charges().isEmpty())
            && (patch.manufacturer()==null || patch.manufacturer().equals(previous.manufacturer()))
            && (patch.model()==null || patch.model().equals(previous.model()))
            && (patch.version()==null || patch.version().equals(previous.version()))
            && (patch.edition()==null || patch.edition().equals(previous.edition()))
            && (patch.planName()==null || patch.planName().equals(previous.planName()))
            && (patch.possession()==null || patch.possession().equals(previous.possession()))
            && (patch.subscription()==null || patch.subscription().equals(previous.subscription()));
    }

    public List<View> list(String id,Listing query) {
        var live=snapshot(id);
        return repository.list(Checks.id(id),query).stream().limit(query.limit()+1)
                .map(row->view(row,live)).toList();
    }

    public View get(String id) {
        var row=repository.find(Checks.id(id),false);
        return view(row,snapshot(row.environmentId()));
    }

    @Transactional
    public View create(String room,String key,Draft draft) {
        return receipts.once("plan/"+room,key,draft,View.class,()->{
            var base=snapshot(room);
            var saved=build(base,draft,null);
            var row=new Row(UUID.randomUUID().toString(),room,draft.name()==null?base.name():Checks.text(draft.name(),100),0,saved);
            repository.insert(row);
            return view(row,base);
        });
    }

    private Base base(CurrentConfiguration.State state) {
        var e=state.environment();
        return new Base(e.revision(),e.name(),e.purpose(),
                state.references().stream().map(r->subject(r.asset(),r.role())).toList(),e.tasks(),e.relations());
    }

    private View update(Row previous,Content content,String name,Base live) {
        var row=new Row(previous.id(),previous.environmentId(),name,previous.revision()+1,content);
        repository.update(row);
        return view(row,live);
    }

    @Transactional
    public View edit(String id,long version,Draft input) {
        var old=editable(id,version);
        var live=snapshot(old.environmentId());
        var saved=build(live,input,old.content());
        return update(old,saved,input.name()==null?old.name():Checks.text(input.name(),100),live);
    }

    @Transactional
    public void discard(String id,long version) {
        var row=editable(id,version);
        if (repository.latest(id)!=null || !row.content().state().equals("draft") || !row.content().decisions().isEmpty()
                || !differences(row,snapshot(row.environmentId())).isEmpty()) throw blocked();
        repository.delete(row);
    }

    @Transactional(isolation=Isolation.SERIALIZABLE)
    public Comparison compare(String id,long version,String key,Comparison.Period period) {
        return receipts.once("compare/"+Checks.id(id),key,List.of(period,version),Comparison.class,()->{
            var row=editable(id,version);
            var body=row.content();
            if(!Set.of("draft","comparable").contains(body.state()) || body.changes().isEmpty()
                    || body.base().assets().isEmpty()) throw blocked();
            var room=current.read(row.environmentId());
            if(!differences(row,base(room)).isEmpty())
                throw Problem.conflict("STALE_BASE","실제 기준이 바뀌었습니다. 먼저 갱신하세요.",row.revision());
            if("stale".equals(view(row,base(room)).state())) throw blocked();
            var comparison=new ComparisonEngine(inputs(row,room),period).run(version+1);
            var content=new Content(body.base(),body.changes(),body.lines(),"comparable",body.decisions());
            repository.update(new Row(row.id(),row.environmentId(),row.name(),version+1,content));
            repository.record(row,comparison);
            return comparison;
        });
    }

    @Transactional(isolation=Isolation.SERIALIZABLE)
    public View decide(String id,long version,String key,Decision input) {
        return receipts.once("decide/"+id,key,List.of(input,version),View.class,()->{
            var row=editable(id,version);
            var body=row.content();
            var live=snapshot(row.environmentId());
            String action=Checks.text(input.action(),16);
            if (!Set.of("keep","cancel","defer","resume").contains(action)) throw Problem.invalid();
            String reason=optional(input.reason(),400),next=optional(input.nextCheck(),200);
            if ("defer".equals(action) && (reason==null || next==null)) throw Problem.invalid();
            if ("keep".equals(action)) {
                if(next!=null) throw Problem.invalid();
                var detail=view(row,live);
                if (!"comparable".equals(detail.state()) || !"valid".equals(detail.validity())
                        || input.comparisonId()==null || !detail.latestComparison().id().equals(Checks.id(input.comparisonId())))
                    throw blocked();
            } else if(input.comparisonId()!=null) throw Problem.invalid();
            if (!"cancel".equals(action)) {
                if ("stale".equals(view(row,live).state())) throw Problem.conflict("STALE_BASE","비교 기준 변경을 검토하세요.",live.revision());
                if (!differences(row,live).isEmpty()) throw Problem.conflict("STALE_BASE","계획 기준을 갱신하세요.",live.revision());
                if ("resume".equals(action)!=body.state().equals("deferred")) throw blocked();
                if (body.changes().isEmpty() || body.base().assets().isEmpty()) throw blocked();
            }
            String state=switch(action) {
                case "keep" -> "kept";
                case "defer" -> "deferred";
                case "resume" -> "comparable";
                default -> "cancelled";
            };
            var entries=new ArrayList<>(body.decisions());
            entries.add(new Entry(action,reason,next,version+1,Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS),input.comparisonId()));
            return update(row,new Content(body.base(),body.changes(),body.lines(),state,entries),row.name(),live);
        });
    }
}
