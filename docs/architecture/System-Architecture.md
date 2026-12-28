# 개인 환경 변경 판단 · 설계 후보

React 단일 앱 → HTTP REST → Spring Boot 모듈형 모놀리스 → JPA/Hibernate → MySQL. 로컬 비공개 작업 공간을 서버에서 결정한다. 실물·일반 앱·구독·선택적 AI는 역할과 비용을 공유한다. 공유 경험은 개인 이력 이후 별도 승인 대상이다.

com.withly.WithlyApplication에서 기능을 조립한다. 각 기능 controller가 입력 dto의 형식과 HTTP를 처리하고 service가 소유 범위와 정책, 트랜잭션을 조정한다. domain은 상태 전이와 불변식을 검사하고 repository는 조회와 저장을 담당한다. 응답 dto에는 허용 필드만 매핑한다. service는 HTTP와 독립적이다. common은 config, exception, response, validation 중 실제 공통 항목만 가진다.

S01/S06에서 지원 종료 사실을 기록하고 현재와 업데이트안을 같은 시점으로 평가한다. 드라이버 누락 시 출력 작업은 미확인이다. 근거 보강 후 재검증하고 외부 수행을 사용자가 명시하면 적용 기록을 남긴다. 비교 당시의 판단과 사후 출력 결과를 각각 조회한다. S02의 공용 자산은 여러 환경을 찾아야 하므로 환경 단독 조회와 공유 상태 변경의 트랜잭션 범위가 다르다.

[기술 계열](../development/Technology-Stack.md)에 첨부 §14의 Motion을 반영한다. Java 21·MySQL 8.4 LTS 기준에서 08에 Spring Boot 관리 버전과 Gradle, Hibernate·드라이버, Flyway 지원, Node·Vite·Tailwind, React·Router·Zustand·Motion 및 테스트 도구를 공식 문서와 로컬 실행으로 대조한다. Wrapper와 npm 잠금 파일로 재현하고 dependencies, dependencyInsight, npm ls, npm audit 결과와 필요한 직접·전이 버전 사유를 기록한다.
