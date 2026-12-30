CREATE TABLE change_plan (
  id VARCHAR(36) PRIMARY KEY,
  workspace_id VARCHAR(36) NOT NULL,
  environment_id VARCHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  revision BIGINT NOT NULL DEFAULT 0,
  body JSON NOT NULL,
  FOREIGN KEY (workspace_id,environment_id) REFERENCES environment(workspace_id,id) ON DELETE RESTRICT,
  INDEX plan_by_id (workspace_id,environment_id,id),
  INDEX plan_by_name (workspace_id,environment_id,name,id),
  CHECK (revision>=0 AND JSON_TYPE(body)='OBJECT')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
