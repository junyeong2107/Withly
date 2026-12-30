package com.withly.catalog;

import com.withly.common.Problem;
import org.springframework.http.ResponseEntity;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/catalog")
class CatalogController {
    private final CatalogService catalog;

    CatalogController(CatalogService catalog) {
        this.catalog=catalog;
    }

    @GetMapping("/items")
    ResponseEntity<?> items(@RequestParam MultiValueMap<String,String> params) {
        var query=CatalogQuery.parse(params,true);
        return query.page().respond(catalog.search(query),CatalogService.Item::id);
    }

    @GetMapping("/items/{itemId}")
    CatalogService.Item item(@PathVariable String itemId) {
        return catalog.item(itemId);
    }

    @GetMapping("/categories")
    ResponseEntity<?> categories(@RequestParam MultiValueMap<String,String> params) {
        if (params.containsKey("view")) {
            if (params.size()!=1 || !params.get("view").equals(java.util.List.of("explore"))) throw Problem.invalid();
            return ResponseEntity.ok(catalog.explore());
        }
        var query=CatalogQuery.parse(params,false);
        var listing=query.page();
        return listing.respond(catalog.categories(listing,query.categoryCursor()),CatalogService.Category::id);
    }
}
