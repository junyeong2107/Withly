package com.withly.catalog;

import java.util.List;

public record CatalogOptions(List<Label> types,List<Kind> kinds,List<Label> purposes,List<String> examples) {
    public record Label(String id,String name) {}
    public record Kind(String id,String name,String parent) {}
}
