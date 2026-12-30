package com.withly.asset;

import jakarta.persistence.*;

@Entity
class Asset {
    @Id @GeneratedValue(strategy=GenerationType.UUID)
    String id;
    String workspaceId;
    String name;
    String kind;
    String itemId;
    String manufacturer;
    String model;
    String version;
    String edition;
    String planName;
    String possession;
    Boolean subscription;
    @Column(columnDefinition="json")
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    String charges;
    boolean archived;
    @Version long revision;

    protected Asset() {}
    Asset(String workspaceId, String name, String kind) {
        this.workspaceId = workspaceId;
        this.name = name;
        this.kind = kind;
    }
}
