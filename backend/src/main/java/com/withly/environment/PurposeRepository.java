package com.withly.environment;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface PurposeRepository extends Repository<Purpose,String> {
    @Modifying
    @Query(value="""
        INSERT INTO purpose(id,workspace_id,name) VALUES(UUID(),:owner,:name)
        ON DUPLICATE KEY UPDATE name=name
        """,nativeQuery=true)
    void ensure(String owner,String name);
    Purpose findByWorkspaceIdAndName(String workspaceId,String name);
}
