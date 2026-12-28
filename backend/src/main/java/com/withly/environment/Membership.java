package com.withly.environment;

import jakarta.persistence.*;

@Entity
class Membership {
    @Id @GeneratedValue(strategy=GenerationType.UUID)
    String id;
    String workspaceId;
    @ManyToOne(fetch=FetchType.LAZY,optional=false)
    @JoinColumn(name="environment_id")
    Environment environment;
    String assetId;
    String roleName;

    protected Membership() {}
    Membership(Environment environment,String assetId,String roleName) {
        this.environment=environment;
        this.workspaceId=environment.workspaceId;
        this.assetId=assetId;
        this.roleName=roleName;
    }
}
