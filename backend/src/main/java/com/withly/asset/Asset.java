package com.withly.asset;

import jakarta.persistence.*;

@Entity
class Asset {
    @Id @GeneratedValue(strategy=GenerationType.UUID)
    String id;
    String workspaceId;
    String name;
    String kind;
    @Version long revision;

    protected Asset() {}
    Asset(String workspaceId, String name, String kind) {
        this.workspaceId = workspaceId;
        this.name = name;
        this.kind = kind;
    }
}
