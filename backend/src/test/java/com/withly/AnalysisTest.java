package com.withly;

import com.withly.analysis.Assessment;
import com.withly.analysis.Costs;
import com.withly.common.Charge;
import com.withly.common.Problem;
import com.withly.common.Source;
import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AnalysisTest {
    private final LocalDate start=LocalDate.parse("2024-01-01");
    private final LocalDate end=start.plusMonths(3);
    private final Source verified=new Source("user","private",null,start,"v1","KR");

    private Charge price(String key,String kind,String day,String amount) {
        return new Charge(key,kind,"KRW",verified,amount,day==null?null:LocalDate.parse(day),null,null);
    }

    @Test
    void anchoredCalendarAndDistinctOccurrences() {
        var monthly=price("sub","monthly","2024-01-31","10");
        var paid=price("other","once","2024-01-31","10");
        var before=price("past","once","2023-12-31","999");
        var outside=price("end","once","2024-04-01","999");
        var recovery=price("possible","recovery","2024-02-10","10");
        var result=Costs.calculate(Map.of("A",List.of(monthly,paid,before,outside,recovery),
                "B",List.of(monthly,price("sub","monthly","2024-03-31","10"))),start,end);
        assertEquals("40",result.knownKRW().toString());
        assertEquals("complete",result.status());
        assertEquals(4,result.rows().stream().filter(r->r.category().equals("duplicate")).count());
        assertTrue(result.rows().stream().anyMatch(r->r.due().equals(LocalDate.parse("2024-02-29"))));
        assertTrue(result.rows().stream().anyMatch(r->r.category().equals("history")));
        assertTrue(result.rows().stream().anyMatch(r->r.category().equals("recovery")));
        var annual=price("annual","yearly","2020-02-29","25");
        assertEquals(LocalDate.parse("2024-02-29"),Costs.calculate(Map.of("A",List.of(annual)),start,end)
                .rows().getLast().due());
        assertEquals("25",Costs.calculate(Map.of("A",List.of(annual)),start.minusYears(1),end.minusYears(1)).exactKRW());
        assertThrows(Problem.class,()->Costs.calculate(Map.of(),end,start));
        assertThrows(Problem.class,()->Costs.calculate(Map.of(),start,start));
    }

    @Test
    void usageAndPartialSumsKeepPrecision() {
        var input=new Charge("input","usage","KRW",verified,"0.1",start,"2.5","token");
        var output=new Charge("output","usage","KRW",verified,"0.05",start,"5","token");
        var missing=price("unknown","once",null,"200");
        var partial=Costs.calculate(Map.of("A",List.of(input,output,missing),"B",List.of()),start,end);
        assertEquals("partial",partial.status());
        assertEquals(2,partial.missing().size());
        assertEquals("0.25",partial.rows().stream().filter(row->row.paymentKey().equals("input")).findFirst().orElseThrow().amount());
        assertEquals("1",partial.knownKRW().toString());
        var usd=new Charge("fx","once","USD",verified,"10",start,null,null);
        assertEquals("suspended",Costs.calculate(Map.of("A",List.of(input,usd)),start,end).status());
        var duplicate=price("input","usage","2024-01-01","35");
        assertEquals("partial",Costs.calculate(Map.of("A",List.of(input,duplicate)),start,end).status());
        var other=price("x","once","2024-01-01","22");
        var conflict=Costs.calculate(Map.of("A",List.of(other,price("x","once","2024-01-01","45"))),start,end);
        assertEquals("0",conflict.exactKRW());
        assertFalse(conflict.missing().isEmpty());
        assertThrows(Problem.class,()->price("x","once",null,"-1"));
    }

    private Map<String,Assessment.Scope> coverage() {
        var scope=new Assessment.Scope("M","[1,2)");
        return Map.of("device-a",scope,"device-b",scope);
    }

    private Assessment.Proof proof(String condition,String state) {
        return new Assessment.Proof("R:0",condition,state,"review",verified,"check","1",coverage());
    }

    private Assessment evaluate(Assessment.Proof... proofs) {
        var devices=List.of("device-a","device-b").stream().map(id->new Assessment.Tool(
                id,id,"M","1",0,"role",List.of(),List.of())).toList();
        var edge=new Assessment.Edge("device-a","device-b","uses");
        return new Assessment(new Assessment.Input(devices,List.of(edge),List.of(),List.of(proofs),false));
    }

    @Test
    void unverifiedAndForeignPaymentsCannotProduceAnInventedTotal() {
        var sample=new Source("fixture","test",null,start,null,null);
        var fixture=new Charge("demo","once","KRW",sample,"350",start,null,null);
        var unknown=new Charge("unknown","once","KRW",verified,null,start,null,null);
        var free=new Charge("free","once","KRW",verified,"0",start,null,null);
        var incomplete=new Charge("usage","usage","KRW",verified,"12",start,"3",null);
        var first=Costs.calculate(Map.of("tool",List.of(free)),start,end);
        assertEquals("complete",first.status());
        assertEquals("0",first.roundedKRW());
        var actual=price("separate","once","2024-01-01","50");
        var partial=Costs.calculate(Map.of("tool",List.of(actual,incomplete,unknown,fixture)),start,end);
        assertEquals("partial",partial.status());
        assertEquals("50",partial.roundedKRW());
        assertEquals(3,partial.missing().size());
        assertTrue(partial.rows().stream().anyMatch(r->r.category().equals("fixture")));
        var foreign=new Charge("usd","once","USD",verified,"18",start,null,null);
        var mixed=Costs.calculate(Map.of("tool",List.of(actual,foreign)),start,end);
        assertEquals("suspended",mixed.status());
        assertEquals("50",mixed.roundedKRW());
        assertEquals("partial",Costs.calculate(Map.of(),start,end).status());
    }

    @Test
    void incompleteScopeAndUntrustedEvidenceCannotEstablishCompatibility() {
        var a=new Assessment.Tool("source-id","app",null,"2",0,"tool",List.of(),List.of());
        var b=new Assessment.Tool("target-id","system","M","4",0,"host",List.of(),List.of());
        var edge=new Assessment.Edge(a.id(),b.id(),"uses");
        var state=new Assessment.Input(List.of(a,b),List.of(edge),List.of(),List.of(proof("version","fail")),false);
        assertEquals("미확인",new Assessment(state).compatibility().getFirst().status());
        for (String kind:List.of("fixture","unknown","estimate")) {
            var evidence=new Assessment.Proof("R:0","version","fail","input",
                    new Source(kind,"private",null,start,"v1","KR"),null,"rule",coverage());
            assertEquals("미확인",evaluate(evidence).compatibility().getFirst().status());
        }
        var tasks=List.of(new Assessment.Task("unassigned",List.of("print"),List.of()),
                new Assessment.Task("no requirements",List.of(),List.of(a.id())));
        var rows=new Assessment(new Assessment.Input(List.of(a,b),List.of(edge),tasks,List.of(),false)).fulfillment();
        assertEquals("미충족",rows.getFirst().status());
        assertEquals("미확인",rows.get(1).status());
    }

    @Test
    void numericReleaseRanges() {
        String id="device-a";
        for (String term:List.of("v1.0.0","[1,2)",">=1 <2","<=1","=1.0","(0.99,1]")) {
            var proof=new Assessment.Proof("R:0","version","pass","review",verified,null,"1",
                    Map.of(id,new Assessment.Scope("M",term),"device-b",coverage().get("device-b")));
            assertEquals("호환",evaluate(proof).compatibility().getFirst().status(),term);
        }
        for (String term:List.of("(1,2]","[0,1)","[4,2]","1.*","1-beta","1.0.","1e6","<1",
                ">=1 >0","<=1 1","1..2","versions","")) {
            var proof=new Assessment.Proof("R:0","version","fail","review",verified,null,"1",
                    Map.of(id,new Assessment.Scope("M",term),"device-b",coverage().get("device-b")));
            assertEquals("미확인",evaluate(proof).compatibility().getFirst().status(),term);
        }
        var legacy=new Assessment.Proof("R:0","v","pass","review",verified,null,"1",null);
        assertEquals("미확인",evaluate(legacy).compatibility().getFirst().status());
        assertEquals("미확인",evaluate(legacy,proof("v","pass")).compatibility().getFirst().status());
    }

    @Test
    void fourOutcomesAndSupportAreSeparateFromExecution() {
        assertEquals("미확인",evaluate().compatibility().getFirst().status());
        assertEquals("호환",evaluate(proof("v","pass")).compatibility().getFirst().status());
        assertEquals("조건부 호환",evaluate(proof("v","conditional")).compatibility().getFirst().status());
        assertEquals("미확인",evaluate(proof("v","pass"),proof("v","fail")).compatibility().getFirst().status());
        assertEquals("미확인",evaluate(proof("v","ended")).compatibility().getFirst().status());
        assertEquals("미확인",evaluate(proof("v","failure")).compatibility().getFirst().status());
        var mixed=evaluate(proof("v","unknown"),proof("os","fail")).compatibility().getFirst();
        assertEquals("비호환",mixed.status());
        assertTrue(mixed.nextCheck().contains("v"));
        assertEquals("미확인",evaluate(proof("v","conditional"),proof("os","unknown")).compatibility().getFirst().status());
        assertEquals("비호환",evaluate(proof("v","excluded")).compatibility().getFirst().status());
    }

    @Test
    void recurringTieUsesOriginalAnchorAndNullableEvidenceWithoutGuessingTrust() {
        var earlier=new Source("user","private","https://example.invalid/v1",start,null,null);
        var later=new Source("user","private","https://example.invalid/v2",start,"v2","KR");
        var first=new Charge("shared","monthly","KRW",earlier,"10",start,null,null);
        var another=new Charge("shared","monthly","KRW",later,"10",start,null,null);
        var next=new Charge("shared","monthly","KRW",earlier,"10",start.plusMonths(1),null,null);
        var rows=List.of(first,another,next);
        var original=Costs.calculate(Map.of("A",rows),start,end);
        var reversed=Costs.calculate(Map.of("A",rows.reversed()),start,end);
        // Compare per occurrence. The first-seen order of distinct dates is not a source identity.
        for(var day:List.of(start,start.plusMonths(1),start.plusMonths(2))) {
            assertEquals(original.rows().stream().filter(row->row.due().equals(day)).toList(),
                    reversed.rows().stream().filter(row->row.due().equals(day)).toList());
        }
        assertEquals("30",reversed.roundedKRW());
        assertEquals("30",original.roundedKRW());
        assertEquals(3,original.rows().stream().filter(r->r.category().equals("included")).count());
        assertEquals(5,original.rows().stream().filter(r->r.category().equals("duplicate")).count());
    }

    @Test
    void freeUsageKeepsTheQuantityEvenWhenTheTotalIsZero() {
        var first=new Charge("u","usage","KRW",verified,"0",start,"0","page");
        var second=new Charge("u","usage","KRW",verified,"0",start,"0.0000000000000001","page");
        var total=Costs.calculate(Map.of("A",List.of(second,first)),start,end);
        assertEquals("partial",total.status());
        assertEquals(2,total.rows().size());
        assertTrue(total.rows().stream().allMatch(row->row.category().equals("conflict")));
        assertEquals(Set.of(first,second),new HashSet<>(total.rows().stream().map(Costs.Row::input).toList()));
    }
}
