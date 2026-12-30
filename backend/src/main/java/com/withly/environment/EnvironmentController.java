package com.withly.environment;

import com.withly.common.Checks;
import com.withly.common.Problem;
import com.withly.common.Listing;
import com.withly.environment.EnvironmentService.View;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/environments")
class EnvironmentController {
    private final EnvironmentService service;
    private final CurrentConfiguration current;

    EnvironmentController(EnvironmentService service,CurrentConfiguration current) {
        this.service=service;
        this.current=current;
    }

    private ResponseEntity<View> result(int code, View view) {
        return ResponseEntity.status(code).eTag(String.valueOf(view.revision())).body(view);
    }

    @PostMapping
    ResponseEntity<View> create(@RequestBody EnvironmentService.Setup input,
                                @RequestHeader("Idempotency-Key") String key) {
        return result(201,service.create(input,key));
    }

    @GetMapping
    ResponseEntity<List<View>> environments(@ModelAttribute Listing query) {
        return query.respond(service.list(query),View::id);
    }

    @GetMapping("/{environmentId}")
    ResponseEntity<?> environment(@PathVariable String environmentId,
                                  @RequestParam(required=false) String view) {
        if (view!=null) {
            if (!view.equals("current")) throw Problem.invalid();
            return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore())
                    .body(current.read(environmentId));
        }
        return result(200,service.get(environmentId));
    }

    // Setter validation rejects explicit null while omitted collections retain their previous values.
    static class Patch {
        public String name;
        public String purpose;
        @JsonSetter(nulls=Nulls.FAIL)
        public List<EnvironmentService.Link> roles;
        @JsonSetter(nulls=Nulls.FAIL)
        public List<EnvironmentService.Task> tasks;
        @JsonSetter(nulls=Nulls.FAIL)
        public List<EnvironmentService.Relation> relations;
    }

    @PatchMapping("/{environmentId}")
    ResponseEntity<View> configure(@PathVariable String environmentId,
            @RequestBody Patch input,@RequestHeader("If-Match") String match) {
        var data=new EnvironmentService.Configuration(input.purpose,input.name,input.tasks,input.relations,input.roles);
        return result(200,service.configure(Checks.id(environmentId),data,Checks.revision(match)));
    }

    @PostMapping("/{environmentId}/assets")
    ResponseEntity<View> link(@PathVariable String environmentId,@RequestBody EnvironmentService.Link input,
            @RequestHeader("Idempotency-Key") String key,@RequestHeader("If-Match") String match) {
        return result(201,service.link(Checks.id(environmentId),input,key,Checks.revision(match)));
    }

    @DeleteMapping("/{environmentId}/assets/{assetId}")
    ResponseEntity<Void> detach(@PathVariable String environmentId,@PathVariable String assetId,
            @RequestHeader("If-Match") String match) {
        service.detach(Checks.id(environmentId),assetId,Checks.revision(match));
        return ResponseEntity.noContent().build();
    }
}
