package com.withly.asset;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface AssetRepository extends Repository<Asset,String> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<Asset> findLockedByWorkspaceIdAndId(String workspaceId, String id);
    List<Asset> findByWorkspaceIdAndIdIn(String workspaceId,List<String> ids);
    Asset saveAndFlush(Asset row);
    Optional<Asset> findByWorkspaceIdAndId(String workspaceId, String id);

    @Query("""
        select a from Asset a where a.workspaceId=:owner and locate(:q,a.name)>0
        and (:cursor is null or (:sort='id' and a.id>:cursor)
          or (:sort='name' and (a.name>:anchor or (a.name=:anchor and a.id>:cursor))))
        order by case when :sort='name' then a.name else a.id end, a.id
        """)
    List<Asset> search(String owner, String q, String cursor, String anchor, String sort, Pageable page);
}
