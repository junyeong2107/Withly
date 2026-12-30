package com.withly.environment;

import com.withly.common.Problem;
import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
class Environment {
    @Id @GeneratedValue(strategy=GenerationType.UUID)
    String id;
    String workspaceId;
    String name;
    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="purpose_id")
    Purpose purpose;
    // Membership changes, not global changes, advance the comparison basis.
    long revision;
    @Column(columnDefinition="json")
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    String evidence;
    @Column(columnDefinition="json")
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    String taskData="[]";
    @Column(columnDefinition="json")
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    String relationData="[]";
    @OneToMany(mappedBy="environment", cascade=CascadeType.PERSIST, orphanRemoval=true)
    @OrderBy("id")
    List<Membership> links=new ArrayList<>();

    protected Environment() {}
    Environment(String workspaceId, String name, Purpose purpose) {
        this.workspaceId=workspaceId;
        this.name=name;
        this.purpose=purpose;
    }

    void add(String assetId,String role) {
        if(links.stream().anyMatch(l->l.assetId.equals(assetId))) {
            throw Problem.conflict("INVALID_STATE","이미 이 환경에 연결한 자산입니다.",revision);
        }
        links.add(new Membership(this,assetId,role));
        revision++;
    }

    void remove(String assetId) {
        if(!links.removeIf(l->l.assetId.equals(assetId)))throw Problem.missing();
        revision++;
    }
}
