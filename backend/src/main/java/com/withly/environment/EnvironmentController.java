package com.withly.environment;

import com.withly.common.Checks;
import com.withly.common.Listing;
import com.withly.environment.EnvironmentService.View;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/environments")
class EnvironmentController {
    private final EnvironmentService service;
    EnvironmentController(EnvironmentService service) { this.service=service; }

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
    ResponseEntity<View> environment(@PathVariable String environmentId) {
        return result(200,service.get(environmentId));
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
