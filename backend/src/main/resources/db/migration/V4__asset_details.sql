ALTER TABLE asset
  ADD item_id VARCHAR(36) COLLATE utf8mb4_0900_as_ci,
  ADD manufacturer VARCHAR(100),
  ADD model VARCHAR(100),
  ADD version VARCHAR(100),
  ADD edition VARCHAR(100),
  ADD plan_name VARCHAR(100),
  ADD possession VARCHAR(100),
  ADD subscription BIT(1),
  ADD archived BIT(1) NOT NULL DEFAULT b'0',
  ADD FOREIGN KEY (item_id) REFERENCES catalog_item(id) ON DELETE RESTRICT;
