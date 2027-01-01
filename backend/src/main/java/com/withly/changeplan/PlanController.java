package com.withly.changeplan;

import com.withly.common.Checks;
import com.withly.common.Listing;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class PlanController {
    private final PlanService service;

    PlanController(PlanService service) { this.service=service; }

    private ResponseEntity<Plan.View> result(int code,Plan.View value) {
        return ResponseEntity.status(code).eTag(String.valueOf(value.revision()))
                .cacheControl(org.springframework.http.CacheControl.noStore()).body(value);
    }

    @GetMapping("/environments/{environmentId}/plans")
    ResponseEntity<List<Plan.View>> plans(@PathVariable String environmentId,@ModelAttribute Listing page) {
        return page.respond(service.list(Checks.id(environmentId),page),Plan.View::id);
    }

    @PostMapping("/environments/{environmentId}/plans")
    ResponseEntity<Plan.View> plan(@PathVariable String environmentId,@RequestHeader("Idempotency-Key") String key,
                                    @RequestBody Plan.Draft input) {
        return result(201,service.create(Checks.id(environmentId),key,input));
    }

    @GetMapping("/plans/{planId}")
    ResponseEntity<Plan.View> detail(@PathVariable String planId) {
        return result(200,service.get(planId));
    }

    @PatchMapping("/plans/{planId}")
    ResponseEntity<Plan.View> revise(@PathVariable String planId,@RequestHeader("If-Match") String tag,
                                      @RequestBody Plan.Draft input) {
        return result(200,service.edit(planId,Checks.revision(tag),input));
    }

    @DeleteMapping("/plans/{planId}")
    ResponseEntity<Void> discard(@PathVariable String planId,@RequestHeader("If-Match") String tag) {
        service.discard(planId,Checks.revision(tag));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/plans/{planId}/analysis")
    ResponseEntity<Comparison> compare(@PathVariable String planId,@RequestHeader("If-Match") String tag,
                                       @RequestHeader("Idempotency-Key") String key,@RequestBody Comparison.Period period) {
        var result=service.compare(planId,Checks.revision(tag),key,period);
        return ResponseEntity.status(201).eTag(String.valueOf(result.planRevision()))
                .cacheControl(org.springframework.http.CacheControl.noStore()).body(result);
    }

    @PostMapping("/plans/{planId}/decisions")
    ResponseEntity<Plan.View> decide(@PathVariable String planId,@RequestHeader("If-Match") String tag,
                                      @RequestHeader("Idempotency-Key") String key,@RequestBody Plan.Decision decision) {
        return result(200,service.decide(planId,Checks.revision(tag),key,decision));
    }
}
