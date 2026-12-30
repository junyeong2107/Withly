# 개념 관계 · B안

~~~mermaid
erDiagram
  Workspace ||--o{ Asset : owns
  CatalogItem o|--o{ Asset : identifies
  Workspace ||--o{ Purpose : defines
  Purpose ||--o{ Environment : groups
  Environment ||--o{ Membership : contains
  Asset ||--o{ Membership : participates
  Membership ||--o{ Edge : source
  Membership ||--o{ Edge : target
  Purpose ||--o{ Task : requires
  Task ||--o{ Requirement : specifies
  Membership o|--o{ Requirement : supports
  Asset ||--o{ Charge : incurs
  Environment ||--|{ Revision : preserves
  Revision ||--o{ Plan : anchors
  Plan ||--o{ Change : proposes
  Plan ||--o{ Assessment : compares
  Assessment }o--o{ Evidence : cites
  Asset ||--o{ Event : concerns
  Plan o|--o| Event : applies
  Event o|--o{ Revision : produces
  Event ||--o{ Observation : records
~~~

한 사건은 여러 환경의 새 버전을 만들 수 있다. 초안 후보는 보유 전에도 비교한다. Change는 기존 자산 또는 표본·직접 입력 값을 참조한다. Edge는 동일 환경 두 연결 사이의 방향 관계다. 필수 작업은 구성 전에도 작성 가능하며 Requirement는 역할 배정 전까지 연결을 비워 둔다. Evidence와 Assessment 사이에는 당시 규칙·판본을 보관할 연결이 필요하다. 스냅샷은 논리 관계이며 물리 저장 방식은 08에서 검증한다.

## 09.1 실제 적용

위 CatalogItem과 Asset의 관계는 목표 모델이다. [V2](../../backend/src/main/resources/db/migration/V2__catalog.sql)는 독립적인 catalog_item에 검수 근거를 함께 저장한다. 업무 테이블로 향하는 외래키와 반대 방향의 FK는 없다. 자산·환경·연결과 V1의 요청 이력은 그대로 유지한다. [열 정의](Data-Dictionary.md) · [공개 제한](Data-Integrity.md)

### 09.1 · 조회 전용 확장

catalog_item 1:N catalog_term. catalog_item N:M catalog_kind는 catalog_item_kind를, catalog_item N:M catalog_purpose는 catalog_item_purpose를 통한다. 상위 코드는 catalog_item.item_type과 catalog_kind.item_type에서 일치해야 한다. 목적은 여러 상위 유형을 가로지른다. 환경의 purpose 표와 catalog_purpose는 독립된 식별 공간이다. 연결 분류·목적의 표시명 변경은 URL의 안정 코드에 영향을 주지 않는다.
