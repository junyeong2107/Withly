ALTER TABLE environment
  ADD task_data JSON NOT NULL DEFAULT (JSON_ARRAY()),
  ADD relation_data JSON NOT NULL DEFAULT (JSON_ARRAY()),
  ADD CHECK (JSON_TYPE(task_data)='ARRAY'),
  ADD CHECK (JSON_TYPE(relation_data)='ARRAY');
