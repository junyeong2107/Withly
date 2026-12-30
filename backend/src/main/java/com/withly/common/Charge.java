package com.withly.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.LocalDate;
import java.util.Set;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record Charge(String paymentKey,String kind,String currency,Source source,String amount,
                     LocalDate due,String quantity,String unit) {
    private static String decimal(String text) {
        if (text!=null && !text.matches("[0-9]{1,20}([.][0-9]{1,16})?")) throw Problem.invalid();
        return text;
    }

    public Charge {
        paymentKey=Checks.text(paymentKey,100);
        if (source==null || kind==null || !Set.of("once","monthly","yearly","usage","recovery").contains(kind))
            throw Problem.invalid();
        currency=Checks.text(currency,3);
        if (!currency.matches("[A-Z]{3}")) throw Problem.invalid();
        decimal(amount);
        decimal(quantity);
        if (unit!=null) unit=Checks.text(unit,50);
        if (!kind.equals("usage") && (quantity!=null || unit!=null)) throw Problem.invalid();
    }
}
