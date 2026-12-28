package com.withly.catalog;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.LocalDate;
import java.util.List;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Immutable
class CatalogItem {
    @Id String id;
    String name;
    String itemType;
    String version;
    @JdbcTypeCode(SqlTypes.JSON)
    List<String> knownConditions;
    String sourceKind;
    LocalDate checkedOn;
    String edition;
    String region;
    String rights;
    boolean released;

    protected CatalogItem() {}
}
