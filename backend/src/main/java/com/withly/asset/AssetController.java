package com.withly.asset;

import com.withly.common.Checks;
import tools.jackson.databind.JsonNode;
import com.withly.common.Listing;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/assets")
class AssetController {
    private final AssetService service;

    AssetController(AssetService service) { this.service=service; }

    @PostMapping
    ResponseEntity<AssetService.View> register(@RequestBody AssetService.Input body,
            @RequestHeader("Idempotency-Key") String key) {
        var created=service.register(body,key);
        return ResponseEntity.status(201).eTag(String.valueOf(created.revision())).body(created);
    }

    @PatchMapping("/{assetId}")
    ResponseEntity<AssetService.View> edit(@PathVariable String assetId,@RequestBody JsonNode body,
            @RequestHeader("If-Match") String match) {
        var result=service.edit(assetId,Checks.revision(match),body);
        return ResponseEntity.ok().eTag(String.valueOf(result.revision())).body(result);
    }

    @DeleteMapping("/{assetId}")
    ResponseEntity<Void> archive(@PathVariable String assetId,@RequestHeader("If-Match") String match) {
        service.archive(assetId,Checks.revision(match));
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    ResponseEntity<List<AssetService.View>> assets(@ModelAttribute Listing query) {
        return query.respond(service.list(query),AssetService.View::id);
    }

    @GetMapping("/{assetId}")
    ResponseEntity<AssetService.View> asset(@PathVariable String assetId) {
        var result=service.get(assetId);
        return ResponseEntity.ok().eTag(String.valueOf(result.revision())).body(result);
    }
}
