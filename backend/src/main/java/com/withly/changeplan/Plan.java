package com.withly.changeplan;

import com.withly.asset.AssetService;
import com.withly.common.Source;
import com.withly.common.Charge;
import com.withly.environment.EnvironmentService;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/** A workspace-private proposal. It never contains an executable environment patch. */
public final class Plan {
    private Plan() {}
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    public record Change(String kind,String targetId,AssetService.Input candidate,String existingId,
                         String role,List<String> conditions,Source source,List<Charge> proposedCharges) {}
    public record Draft(Long baseRevision,List<Change> changes,String name,Boolean refreshBase,
                        Map<String,Long> assetRevisions) {}
    public record Decision(String action,String reason,String nextCheck,String comparisonId) {}
    public record Entry(String action,String reason,String nextCheck,long revision,Instant recordedAt,String comparisonId) {}
    public record Subject(String id,String name,String type,String manufacturer,String model,String version,
                          String edition,String planName,String possession,Boolean subscription,String itemId,
                          String status,long revision,String role) {}
    public record Base(long revision,String name,String purpose,List<Subject> assets,
                       List<EnvironmentService.Task> tasks,List<EnvironmentService.Relation> relations) {}
    public record Line(Subject before,Subject existing,AssetService.Origin catalog,
                       List<String> tasks,List<EnvironmentService.Relation> relations) {}
    public record Content(Base base,List<Change> changes,List<Line> lines,String state,List<Entry> decisions) {}
    public record Difference(String id,String name,Long savedRevision,Long currentRevision,List<String> fields) {}
    public record View(String id,String environmentId,String name,long revision,long baseRevision,String state,
                       List<Change> changes,Base base,List<Line> lines,List<Entry> decisions,
                       List<Difference> differences,String savedState,Comparison latestComparison,String validity,List<String> expiryReasons,
                       List<SharedChanges.Detail> sharedChanges) {}
}
