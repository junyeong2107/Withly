CREATE TABLE plan_comparison (
  id VARCHAR(36) PRIMARY KEY,
  workspace_id VARCHAR(36) NOT NULL,
  plan_id VARCHAR(36) NOT NULL,
  plan_revision BIGINT NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  inputs LONGTEXT NOT NULL,
  result LONGTEXT NOT NULL,
  UNIQUE KEY comparison_version (workspace_id,plan_id,plan_revision),
  FOREIGN KEY (plan_id) REFERENCES change_plan(id) ON DELETE RESTRICT,
  CHECK (plan_revision>0 AND JSON_VALID(inputs) AND JSON_VALID(result))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
