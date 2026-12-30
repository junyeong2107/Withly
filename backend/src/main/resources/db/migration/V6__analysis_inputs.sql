ALTER TABLE asset ADD charges JSON,
  ADD CHECK (charges IS NULL OR JSON_TYPE(charges)='ARRAY');
ALTER TABLE environment ADD evidence JSON,
  ADD CHECK (evidence IS NULL OR JSON_TYPE(evidence)='OBJECT');
