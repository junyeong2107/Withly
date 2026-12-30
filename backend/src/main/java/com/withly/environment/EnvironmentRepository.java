package com.withly.environment;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.Repository;

interface EnvironmentRepository extends Repository<Environment,String> {
    @Query("""
        select m.assetId as assetId, e.id as environmentId, e.name as name, m.roleName as role
        from Membership m join m.environment e
        where m.workspaceId=:owner and e.workspaceId=:owner and e.id<>:room and m.assetId in :ids
        order by e.name,e.id
        """)
    List<Usage> shared(String owner,String room,List<String> ids);

    interface Usage {
        String getAssetId();
        String getEnvironmentId();
        String getName();
        String getRole();
    }

    Environment save(Environment entity);
    void flush();
    Optional<Environment> findByWorkspaceIdAndId(String workspaceId,String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Environment e where e.workspaceId=:owner and e.id=:id")
    Optional<Environment> lock(String owner,String id);

    @Query("""
        select e from Environment e where e.workspaceId=:owner
        and (locate(:q,e.name)>0 or locate(:q,e.purpose.name)>0)
        and (:cursor is null or (:sort='id' and e.id>:cursor)
          or (:sort='name' and (e.name>:anchor or (e.name=:anchor and e.id>:cursor))))
        order by case when :sort='name' then e.name else e.id end, e.id
        """)
    List<Environment> search(String owner,String q,String cursor,String anchor,String sort,Pageable page);

    @EntityGraph(attributePaths={"links","purpose"})
    List<Environment> findByWorkspaceIdAndIdIn(String workspaceId,List<String> ids);
}
