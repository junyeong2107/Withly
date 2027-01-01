package com.withly.changeplan;

import com.withly.common.*;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

@Repository
class PlanRepository {
    record Row(String id,String environmentId,String name,long revision,Plan.Content content) {}
    private final JdbcTemplate sql;
    private final Workspace scope;
    private final ObjectMapper json;

    PlanRepository(JdbcTemplate sql,Workspace scope,ObjectMapper json) {
        this.sql=sql;
        this.scope=scope;
        this.json=json;
    }

    private final org.springframework.jdbc.core.RowMapper<Row> mapper=(rs,index)->decode(rs);

    private Row decode(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Row(rs.getString("id"),rs.getString("environment_id"),rs.getString("name"),
                rs.getLong("revision"),json.readValue(rs.getString("body"),Plan.Content.class));
    }

    Row find(String id,boolean lock) {
        var rows=sql.query("SELECT * FROM change_plan WHERE workspace_id=? AND id=?"+(lock?" FOR UPDATE":""),
                mapper,scope.id(),id);
        if(rows.isEmpty()) throw Problem.missing();
        return rows.getFirst();
    }

    List<Row> list(String room,Listing page) {
        boolean name=page.sort().equals("name");
        String cursor=page.cursor(),anchor="";
        if (cursor!=null) {
            var row=find(cursor,false);
            if (!room.equals(row.environmentId())) throw Problem.missing();
            anchor=row.name();
        }
        String order=name?"name,id":"id";
        String after=name?"(name,id)>(?,?)":"id>?";
        String query="SELECT * FROM change_plan WHERE workspace_id=? AND environment_id=? AND locate(?,name)>0"
                +(cursor==null?"":" AND "+after)+" ORDER BY "+order+" LIMIT ?";
        int count=page.limit()+1;
        if (cursor==null) return sql.query(query,mapper,scope.id(),room,page.q(),count);
        if (name) return sql.query(query,mapper,scope.id(),room,page.q(),anchor,cursor,count);
        return sql.query(query,mapper,scope.id(),room,page.q(),cursor,count);
    }

    private String encode(Plan.Content content) {
        String value=json.writeValueAsString(content);
        if (value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>1_000_000) throw Problem.invalid();
        return value;
    }

    void insert(Row row) {
        sql.update("INSERT INTO change_plan(id,workspace_id,environment_id,name,body) VALUES(?,?,?,?,?)",
                row.id(),scope.id(),row.environmentId(),row.name(),encode(row.content()));
    }

    void update(Row row) {
        int count=sql.update("""
            UPDATE change_plan SET name=?,revision=?,body=?
            WHERE workspace_id=? AND id=? AND revision=?
            """,row.name(),row.revision(),encode(row.content()),scope.id(),row.id(),row.revision()-1);
        if(count!=1) throw Problem.missing();
    }

    void record(Row row,Comparison result) {
        sql.update("""
            INSERT INTO plan_comparison(id,workspace_id,plan_id,plan_revision,recorded_at,inputs,result)
            VALUES(?,?,?,?,?,?,?)
            """,result.id(),scope.id(),row.id(),result.planRevision(),java.sql.Timestamp.from(result.analyzedAt()),
                json.writeValueAsString(result.snapshot()),json.writeValueAsString(result));
    }

    Comparison latest(String id) {
        var rows=sql.query("""
            SELECT result FROM plan_comparison WHERE workspace_id=? AND plan_id=?
            ORDER BY plan_revision DESC LIMIT 1
            """,(rs,n)->json.readValue(rs.getString(1),Comparison.class),scope.id(),id);
        return rows.isEmpty()?null:rows.getFirst();
    }

    void delete(Row row) {
        if (sql.update("DELETE FROM change_plan WHERE workspace_id=? AND id=? AND revision=?",
                scope.id(),row.id(),row.revision())!=1) throw Problem.missing();
    }
}
