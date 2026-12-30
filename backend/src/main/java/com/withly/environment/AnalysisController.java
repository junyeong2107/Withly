package com.withly.environment;

import com.withly.analysis.Assessment;
import com.withly.analysis.Costs;
import com.withly.common.Listing;
import com.withly.common.Problem;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}")
class AnalysisController {
    private final EnvironmentAnalysis service;

    AnalysisController(EnvironmentAnalysis service) { this.service=service; }

    @GetMapping("/compatibility")
    ResponseEntity<List<Assessment.Finding>> compatibility(@PathVariable String environmentId,@ModelAttribute Listing query) {
        return service.findings(environmentId,query,false);
    }

    @GetMapping("/fulfillment")
    ResponseEntity<List<Assessment.Finding>> fulfillment(@PathVariable String environmentId,@ModelAttribute Listing query) {
        return service.findings(environmentId,query,true);
    }

    @GetMapping("/costs")
    ResponseEntity<Costs.Total> costs(@PathVariable String environmentId,@RequestParam String start,
                                      @RequestParam String endExclusive) {
        try {
            return service.costs(environmentId,LocalDate.parse(start),LocalDate.parse(endExclusive));
        } catch (java.time.format.DateTimeParseException invalid) {
            throw Problem.invalid();
        }
    }
}
