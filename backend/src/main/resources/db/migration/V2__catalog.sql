-- Original, fictional review fixtures only. No external descriptions or ownership records.
CREATE TABLE catalog_item (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  item_type VARCHAR(16) NOT NULL,
  version VARCHAR(100),
  known_conditions JSON NOT NULL,
  source_kind VARCHAR(16) NOT NULL,
  checked_on DATE,
  edition VARCHAR(60) NOT NULL,
  region VARCHAR(60),
  rights VARCHAR(80) NOT NULL,
  released BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (item_type IN ('physical','software','ai','service')),
  CHECK (CHAR_LENGTH(TRIM(name))>0),
  CHECK (version IS NULL OR CHAR_LENGTH(TRIM(version))>0),
  CHECK (JSON_TYPE(known_conditions)='ARRAY'),
  CHECK (CHAR_LENGTH(TRIM(edition))>0 AND CHAR_LENGTH(TRIM(rights))>0),
  CHECK (released IN (0,1)),
  CHECK (released=0 OR (source_kind='fixture' AND rights='자체 작성 · 가상 검수용')),
  INDEX catalog_by_type (item_type,name,id),
  INDEX catalog_by_name (name,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_ci;

INSERT INTO catalog_item
(id,name,item_type,version,known_conditions,source_kind,checked_on,edition,region,rights,released)
VALUES
('09010000-0000-4000-8000-000000000001','솔잎 독서등','physical','SL-2',
 JSON_ARRAY('책상 고정형','USB-C 전원 필요'),'fixture','2026-12-28','검수판 1','한국','자체 작성 · 가상 검수용',1),
('09010000-0000-4000-8000-000000000002','여백 문서 편집기','software','2.1',
 JSON_ARRAY('오프라인 편집 가능','문서 내보내기는 PDF만 지원'),'fixture','2026-12-28','검수판 1','한국','자체 작성 · 가상 검수용',1),
('09010000-0000-4000-8000-000000000003','책갈피 요약 도구','ai',NULL,
 JSON_ARRAY('텍스트 입력 전용','인터넷 연결 필요'),'fixture','2024-01-02','검수판 1',NULL,'자체 작성 · 가상 검수용',1),
('09010000-0000-4000-8000-000000000004','밤숲 보관함','service','기본형',
 JSON_ARRAY(),'fixture',NULL,'검수판 1',NULL,'자체 작성 · 가상 검수용',1),
('09010000-0000-4000-8000-000000000005','솔잎 독서등','physical','SL-3',
 JSON_ARRAY('탁상형','건전지 두 개 필요'),'fixture','2026-12-28','검수판 2','한국','자체 작성 · 가상 검수용',1);
