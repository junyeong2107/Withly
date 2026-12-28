CREATE TABLE workspace (
  id VARCHAR(36) PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

INSERT INTO workspace(id) VALUES ('local');

CREATE TABLE asset (
  id VARCHAR(36) PRIMARY KEY,
  workspace_id VARCHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  kind VARCHAR(16) NOT NULL,
  revision BIGINT NOT NULL DEFAULT 0,
  UNIQUE (workspace_id,id),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE RESTRICT,
  CHECK (CHAR_LENGTH(TRIM(name))>0),
  CHECK (kind IN ('physical','software','ai','service')),
  CHECK (revision>=0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

CREATE TABLE purpose (
  id VARCHAR(36) PRIMARY KEY,
  workspace_id VARCHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  UNIQUE (workspace_id,id),
  UNIQUE (workspace_id,name),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE RESTRICT,
  CHECK (CHAR_LENGTH(TRIM(name))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

CREATE TABLE environment (
  id VARCHAR(36) PRIMARY KEY,
  workspace_id VARCHAR(36) NOT NULL,
  purpose_id VARCHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  revision BIGINT NOT NULL DEFAULT 0,
  UNIQUE (workspace_id,id),
  UNIQUE (workspace_id,name),
  FOREIGN KEY (workspace_id,purpose_id) REFERENCES purpose(workspace_id,id) ON DELETE RESTRICT,
  CHECK (CHAR_LENGTH(TRIM(name))>0),
  CHECK (revision>=0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

CREATE TABLE membership (
  id VARCHAR(36) PRIMARY KEY,
  workspace_id VARCHAR(36) NOT NULL,
  environment_id VARCHAR(36) NOT NULL,
  asset_id VARCHAR(36) NOT NULL,
  role_name VARCHAR(80) NOT NULL,
  UNIQUE (workspace_id,environment_id,asset_id),
  INDEX membership_reverse (workspace_id,asset_id,environment_id),
  FOREIGN KEY (workspace_id,environment_id) REFERENCES environment(workspace_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (workspace_id,asset_id) REFERENCES asset(workspace_id,id) ON DELETE RESTRICT,
  CHECK (CHAR_LENGTH(TRIM(role_name))>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

CREATE TABLE request_receipt (
  workspace_id VARCHAR(36) NOT NULL,
  action_name VARCHAR(90) NOT NULL,
  request_key VARCHAR(80) NOT NULL,
  payload TEXT NOT NULL,
  response_json MEDIUMTEXT,
  PRIMARY KEY(workspace_id,action_name,request_key),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;
