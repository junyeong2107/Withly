package com.withly.analysis;

import com.withly.common.Charge;
import com.withly.common.Problem;
import com.withly.common.Source;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

public final class Costs {
    private Costs() {}
    public record Row(String asset,String paymentKey,String kind,LocalDate due,String amount,String currency,
                      String category,Source source,Charge input) {}
    public record Total(BigInteger knownKRW,List<String> missing,String status,List<Row> rows,String exactKRW) {
        @com.fasterxml.jackson.annotation.JsonProperty(value="roundedKRW",access=com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
        public String roundedKRW() { return knownKRW.toString(); }
    }
    private record Payment(String key,LocalDate date) {}
    private record Event(String asset,Charge charge,LocalDate due,BigDecimal amount) {
        Row row(String category) {
            return new Row(asset,charge.paymentKey(),charge.kind(),due,amount==null?null:amount.toPlainString(),
                    charge.currency(),category,charge.source(),charge);
        }
    }

    // Within a payment key and occurrence date, break ties by identity, not source quality.
    private static final Comparator<String> TEXT=Comparator.nullsLast(String::compareTo);
    private static final Comparator<Event> OCCURRENCE_ORDER=Comparator.comparing(Event::asset)
            .thenComparing(e->e.charge().currency())
            .thenComparing(e->e.charge().source().rights())
            .thenComparing(e->e.charge().source().kind())
            .thenComparing(e->e.charge().source().checkedOn(),Comparator.nullsLast(LocalDate::compareTo))
            .thenComparing(e->e.charge().amount(),TEXT)
            .thenComparing(e->e.charge().source().edition(),TEXT)
            .thenComparing(e->e.charge().source().region(),TEXT)
            .thenComparing(e->e.charge().source().url(),TEXT)
            .thenComparing(e->e.charge().kind())
            .thenComparing(e->e.charge().due())
            .thenComparing(e->e.charge().unit(),TEXT)
            .thenComparing(e->e.charge().quantity(),TEXT);

    private static boolean sameNumber(String left,String right) {
        if(left==null || right==null) return Objects.equals(left,right);
        return new BigDecimal(left).compareTo(new BigDecimal(right))==0;
    }

    // Always advance from the input date so a short month cannot change the anchor.
    private static long first(LocalDate due,LocalDate start,boolean yearly) {
        if (!due.isBefore(start)) return 0;
        long delta=(start.getYear()-due.getYear())*12L+start.getMonthValue()-due.getMonthValue();
        if (yearly) delta/=12;
        LocalDate date=yearly?due.plusYears(delta):due.plusMonths(delta);
        return date.isBefore(start)?delta+1:delta;
    }

    private static void schedule(Event base,LocalDate start,LocalDate end,Map<Payment,List<Event>> events,List<Row> rows) {
        var charge=base.charge();
        var due=base.due();
        if (due.isBefore(start)) rows.add(base.row("history"));
        if (!charge.kind().equals("monthly") && !charge.kind().equals("yearly")) {
            if (!due.isBefore(start) && due.isBefore(end))
                events.computeIfAbsent(new Payment(charge.paymentKey(),due),key->new ArrayList<>()).add(base);
            return;
        }
        boolean yearly=charge.kind().equals("yearly");
        long stop=first(due,end,yearly);
        for(long i=first(due,start,yearly);i<stop;i++){
            var date=yearly?due.plusYears(i):due.plusMonths(i);
            var event=new Event(base.asset(),charge,date,base.amount());
            events.computeIfAbsent(new Payment(charge.paymentKey(),date),key->new ArrayList<>()).add(event);
        }
    }

    public static Total calculate(Map<String,List<Charge>> inputs,LocalDate start,LocalDate end) {
        return calculate(inputs,start,end,false);
    }

    public static Total calculate(Map<String,List<Charge>> inputs,LocalDate start,LocalDate end,boolean deductRecovery) {
        return calculate(inputs,start,end,deductRecovery,false);
    }

    public static Total calculate(Map<String,List<Charge>> inputs,LocalDate start,LocalDate end,
                                  boolean deductRecovery,boolean confirmedEmpty) {
        if (start==null || end==null || start.getYear()<1 || end.getYear()>9999 || !start.isBefore(end))
            throw Problem.invalid();
        var missing=new LinkedHashSet<String>();
        var rows=new ArrayList<Row>();
        Map<Payment,List<Event>> events=new LinkedHashMap<>();
        boolean suspended=false;
        if (inputs.isEmpty() && !confirmedEmpty) missing.add("환경에 연결된 자산이 없습니다.");
        for (var entry:inputs.entrySet()) {
            String asset=entry.getKey();
            if (entry.getValue().isEmpty()) missing.add(asset+" · 비용 미입력");
            for (var charge:entry.getValue()) {
                BigDecimal value=charge.amount()==null?null:new BigDecimal(charge.amount());
                if (charge.kind().equals("usage")) {
                    if (charge.quantity()==null || charge.unit()==null || value==null) value=null;
                    else value=value.multiply(new BigDecimal(charge.quantity()));
                }
                var event=new Event(asset,charge,charge.due(),value);
                String label=asset+" · "+charge.paymentKey();
                if (charge.source().kind().equals("fixture")) {
                    rows.add(event.row("fixture"));
                    missing.add(label+" · 가상 검수 자료 제외");
                } else if (charge.due()==null) {
                    rows.add(event.row("unknown"));
                    missing.add(label+" · 결제일 미확인");
                } else schedule(event,start,end,events,rows);
            }
        }
        BigDecimal sum=BigDecimal.ZERO;
        for (var group:events.values()) {
            group.sort(OCCURRENCE_ORDER);
            var event=group.getFirst();
            var charge=event.charge();
            String label=charge.paymentKey()+" · "+event.due();
            if (group.stream().anyMatch(e->!"KRW".equals(e.charge().currency()))) {
                suspended=true;
                missing.add(label+" · 다른 통화 포함");
                group.forEach(e->rows.add(e.row("suspended")));
                continue;
            }
            if (group.stream().anyMatch(e->e.amount()==null || e.charge().source().kind().equals("unknown")
                    || e.charge().source().checkedOn()==null)) {
                missing.add(label+" · 금액·수량·단위 또는 결제 근거 확인");
                group.forEach(e->rows.add(e.row("unknown")));
                continue;
            }
            if (group.stream().anyMatch(e->e.amount().compareTo(event.amount())!=0 ||
                    !sameNumber(e.charge().amount(),charge.amount()) ||
                    !sameNumber(e.charge().quantity(),charge.quantity()) ||
                    !e.charge().kind().equals(charge.kind()) || !Objects.equals(e.charge().unit(),charge.unit()))) {
                missing.add(label+" · 같은 회차의 입력 충돌");
                group.forEach(e->rows.add(e.row("conflict")));
                continue;
            }
            if (charge.kind().equals("recovery")) {
                rows.add(event.row("recovery"));
                if (deductRecovery) sum=sum.subtract(event.amount());
            }
            else {
                sum=sum.add(event.amount());
                rows.add(event.row("included"));
            }
            group.stream().skip(1).forEach(e->rows.add(e.row("duplicate")));
        }
        return new Total(sum.setScale(0,RoundingMode.HALF_UP).toBigIntegerExact(),List.copyOf(missing),
                suspended?"suspended":missing.isEmpty()?"complete":"partial",rows,sum.toPlainString());
    }
}
