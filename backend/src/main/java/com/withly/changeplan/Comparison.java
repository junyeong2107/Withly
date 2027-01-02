package com.withly.changeplan;

import com.withly.analysis.Assessment;
import com.withly.analysis.Costs;
import com.withly.asset.AssetService;
import com.withly.common.Problem;
import com.withly.environment.CurrentConfiguration;
import java.util.Map;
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
                           Assessment.Input input,List<AssetService.View> candidates,java.util.Map<String,List<String>> candidateSharing,java.util.Map<String,AssetService.Origin> listings,
                           Map<String,List<CurrentConfiguration.SharedUse>> directSharing) {
        // Shared labels are for display only. Compare the original task, role and endpoint data.
        public boolean matches(Snapshot live) {
            return base.equals(live.base) && changes.equals(live.changes) && lines.equals(live.lines)
                    && candidates.equals(live.candidates) && listings.equals(live.listings)
                    && java.util.Objects.equals(directSharing,live.directSharing)
                    && basis(input).equals(basis(live.input));
        }

        private static Assessment.Input basis(Assessment.Input value) {
            var tools=value.tools().stream().map(t->new Assessment.Tool(t.id(),t.name(),t.model(),t.version(),
                    t.revision(),t.role(),List.of(),t.charges())).toList();
            return new Assessment.Input(tools,value.edges(),value.tasks(),value.proofs(),value.stale());
        }
    }
    public record Report(List<Assessment.Tool> tools,List<Assessment.Finding> compatibility,
                         List<Assessment.Finding> tasks,List<String> directImpacts,Costs.Total cost) {}
}
