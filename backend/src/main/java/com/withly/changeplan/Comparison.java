package com.withly.changeplan;

import com.withly.analysis.Assessment;
import com.withly.analysis.Costs;
import com.withly.asset.AssetService;
import com.withly.common.Problem;
import java.time.*;
import java.util.List;

public record Comparison(String id,long planRevision,Period period,Report baseline,Report proposed,
                         boolean canApply,String ruleVersion,Instant analyzedAt,
                         Snapshot snapshot,List<String> differences,List<String> checks,
                         String deltaKRW,String partialDeltaKRW) {
    public record Period(LocalDate start,LocalDate endExclusive,Boolean deductRecovery,List<String> endedPayments) {
        public Period {
            deductRecovery=Boolean.TRUE.equals(deductRecovery);
            endedPayments=endedPayments==null?List.of():endedPayments;
            if(endedPayments.size()>100 || endedPayments.stream().anyMatch(s->s==null || s.isBlank() || s.length()>100)
                    || endedPayments.stream().distinct().count()!=endedPayments.size()) throw Problem.invalid();
            if(start==null || endExclusive==null || !start.isBefore(endExclusive)
                    || start.getYear()<1 || endExclusive.getYear()>9999) throw Problem.invalid();
        }
    }
    public record Snapshot(Plan.Base base,List<Plan.Change> changes,List<Plan.Line> lines,
                           Assessment.Input input,List<AssetService.View> candidates,java.util.Map<String,List<String>> candidateSharing,java.util.Map<String,AssetService.Origin> listings) {}
    public record Report(List<Assessment.Tool> tools,List<Assessment.Finding> compatibility,
                         List<Assessment.Finding> tasks,List<String> directImpacts,Costs.Total cost) {}
}
