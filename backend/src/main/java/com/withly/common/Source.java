package com.withly.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.LocalDate;
import java.util.Set;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record Source(String kind,String rights,String url,LocalDate checkedOn,String edition,String region) {
    public Source {
        if (kind==null || !Set.of("official","user","observed","estimate","fixture","unknown").contains(kind))
            throw Problem.invalid();
        rights=Checks.text(rights,100);
        if (checkedOn!=null && checkedOn.isAfter(LocalDate.now())) throw Problem.invalid();
        if (edition!=null) edition=Checks.text(edition,200);
        if (region!=null) region=Checks.text(region,80);
        if (url!=null) {
            url=Checks.text(url,500);
            try {
                var address=java.net.URI.create(url);
                if (address.getScheme()==null || !Set.of("http","https").contains(address.getScheme()) || address.getHost()==null
                        || address.getUserInfo()!=null) throw Problem.invalid();
            } catch (IllegalArgumentException failure) {
                throw Problem.invalid();
            }
        }
        if (kind.equals("official") && url==null) throw Problem.invalid();
    }
}
