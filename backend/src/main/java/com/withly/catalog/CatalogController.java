package com.withly.catalog;

import com.withly.common.Listing;
import com.withly.common.Problem;
import java.util.List;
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
    ResponseEntity<List<CatalogService.Item>> items(@RequestParam MultiValueMap<String,String> params) {
        Listing listing=query(params,true);
        return listing.respond(catalog.search(listing,params.getFirst("type")),CatalogService.Item::id);
    }

    @GetMapping("/items/{itemId}")
    CatalogService.Item item(@PathVariable String itemId) {
        return catalog.item(itemId);
    }

    @GetMapping("/categories")
    ResponseEntity<List<CatalogService.Category>> categories(@RequestParam MultiValueMap<String,String> params) {
        Listing listing=query(params,false);
        return listing.respond(catalog.categories(listing,params.getFirst("cursor")),CatalogService.Category::id);
    }

    private Listing query(MultiValueMap<String,String> params,boolean items) {
        for (var entry:params.entrySet()) {
            if (entry.getValue().size()!=1 || entry.getValue().getFirst().isBlank()) throw Problem.invalid();
            String key=entry.getKey();
            if (!List.of("q","cursor","limit","sort").contains(key) && !(items && key.equals("type"))) {
                throw Problem.invalid();
            }
        }
        String limit=params.getFirst("limit");
        if (limit!=null && !limit.matches("[0-9]{1,3}")) throw Problem.invalid();
        return new Listing(params.getFirst("q"),items ? params.getFirst("cursor") : null,
                limit==null ? null : Integer.valueOf(limit),params.getFirst("sort"));
    }
}
