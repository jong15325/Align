# Align 구현 상세 설계

회원가입·로그인과 오늘·주간·할 일·반복 루틴의 제품 동작은 사용자가 승인한 [목업 및 프로토타입 설계](prototype-design.md)를 따른다. 이 문서는 승인된 화면과 정책의 구현 계약, DB 구조와 검수 기준을 정의한다. 서버와 프런트의 기존 기술 기준은 [개발 워크플로](engineering-workflow.md)를 따른다.

## 현재 기준선

| 근거 | 확인 범위 |
| --- | --- |
| 화면 | 오늘·주간·할 일·반복 루틴을 실제 저장 API와 연결했다. 오늘은 계획 날짜로 조회하고, 주간은 월요일 날짜로 조회한다. 할 일과 반복 루틴은 태그 한 개로 필터링한다. [프런트 라우트](../../frontend/src/configs/routes.config/routes.config.ts) |
| 조회와 변경 | 일정과 반복 회차는 같은 계획 날짜 모델을 사용한다. 할 일은 독립 배치 또는 일정과의 연결을 원본 한 건으로 관리하며, 공통 태그를 지정할 수 있다. 변경 요청에는 버전을 보내고 성공 후 관련 SWR 조회를 갱신한다. [달력 조회](../../backend/src/main/java/com/align/domain/calendar/service/CalendarQueryService.java), [할 일 저장](../../backend/src/main/java/com/align/domain/task/service/TaskService.java) |
| 회원 | Spring Security 세션으로 앱을 보호한다. V5~V7에서 회원 테이블을 추가하고 일정·루틴·할 일·태그와 연결 데이터에 회원 소유권을 적용한다. [인증 API](#인증), [회원 소유권 이행](#회원-소유권-이행) |
| 저장 | Flyway V2에서 V1의 단건 일정에 계획 날짜를 채우고 반복 루틴, 회차, 할 일, 연결과 태그를 저장할 스키마를 구성한다. V3는 루틴 관리 목록에서 삭제한 시각을 기록하는 `routine.deleted_at`을, V4는 할 일의 선택형 종료 시각 `task.ends_at`을 추가한다. [V2 이행](../../backend/src/main/resources/db/migration/V2__extend_align_schedule_schema.sql), [V3 이행](../../backend/src/main/resources/db/migration/V3__add_routine_deletion_marker.sql), [V4 이행](../../backend/src/main/resources/db/migration/V4__add_task_end_time.sql) |
| 검수 | 화면 설계는 승인한 목업을 따른다. 실제 DB·API·Chrome에서 수행한 검수와 남은 확인은 [6단계 통합 검수](#6단계-통합-검수)에 기록한다. |

## 화면 주소와 공통 UI

`CollapsibleSide`와 `PageContainer`를 재사용한다. 1024px 이상은 `SideNav`, 미만은 `MobileNav` 드로어로 같은 탐색을 제공한다. `오늘`, `주간`, `할 일`, `반복 루틴` 순서를 유지한다. 기본 테마와 Pretendard Variable을 사용하고, 공통 레이아웃 안에서 화면별 그리드와 목록을 구성한다. [기본 레이아웃](../../frontend/src/components/layouts/PostLoginLayout/components/CollapsibleSide.tsx), [본문 컨테이너](../../frontend/src/components/template/PageContainer.tsx), [반응형 분기](../../frontend/src/utils/hooks/useResponsive.ts)

| 화면 | 주소와 상태 |
| --- | --- |
| 회원가입과 로그인 | `/sign-up`에서 가입하고 `/sign-in`에서 로그인한다. 계획 화면에 인증이 필요하면 로그인으로 이동하고 로그인 후 앱 안의 원래 주소로 돌아간다. |
| 오늘 | `/home`은 한국 시간의 오늘을 따라간다. `/home/:planDate`는 주소의 계획 날짜를 연다. 명시한 날짜는 자정 이후에도 유지한다. |
| 주간 | `/weekly?week=YYYY-MM-DD`의 값은 해당 주 월요일의 한국 달력 날짜다. 값이 없거나 유효하지 않으면 이번 주를 연다. 유효한 주중 날짜는 해당 주의 월요일로 맞춘다. 이전·다음 주는 7일씩 이동하고 `이번 주`는 현재 주로 돌아간다. |
| 할 일 | `/tasks`에서 미완료 목록을 열고 `completed=true` 쿼리로 `완료 보기`를 유지한다. 태그 필터에 선택된 태그 한 개를 `tag` 쿼리에 둔다. `edit={id}`는 해당 할 일 상세를 바로 열며 닫을 때 주소에서 제거한다. |
| 반복 루틴 | `/routines`에서 기본 규칙을 관리한다. 할 일과 같이 선택된 태그 한 개를 `tag` 쿼리에 둔다. |
| 공유 시간표 | `/share/:token`에서 로그인 없이 발급 당시의 시간표를 읽기 전용으로 연다. 공유 설정과 링크 관리는 오늘 화면에서 제공한다. [시간표 공유](prototype-design.md#시간표-공유) |

날짜·주·태그처럼 같은 보기를 다시 열기 위한 상태는 주소에서 읽는다. 상세 폼에는 로컬 초안을 두고 저장 전 편집 내용을 목록 데이터에 섞지 않는다. 목록에서 연 폼, 키보드 포커스 복원 대상, 시간표 보기 전환처럼 현재 화면의 조작에 필요한 상태는 화면에서 관리한다.

| 영역 | Ecme 적용 |
| --- | --- |
| 상단과 탐색 | `PageContainer` 안에 화면 제목과 주·날짜 이동을 두고 `Button`과 날짜용 `Input`으로 조작한다. 날짜 카드 전체는 링크로 제공하며 아이콘만 있는 버튼에도 접근 가능한 이름을 붙인다. |
| 목록과 행 | 요약과 목록 묶음은 `Card`, 오늘의 시각 있는 항목은 `Timeline`, 할 일의 완료는 `Checkbox`, 편집·이동·건너뛰기·삭제의 행 메뉴는 `Dropdown`을 사용한다. |
| 태그 | 행의 태그 표시는 `Tag`, 할 일·루틴의 한 태그 필터와 상세 폼의 태그 선택은 `Select`를 사용한다. 공통 태그 생성·이름 변경·삭제는 같은 폼 구성과 확인 흐름을 사용한다. |
| 추가와 편집 | [모바일 추가 버튼](prototype-design.md#모바일-추가-버튼)은 화면별 추가 폼을 연다. 편집과 대화상자에서 여는 추가에는 `Dialog`를 사용한다. `Form`과 `FormItem`을 두고 제목은 `Input`, 일정과 루틴의 날짜·시각은 Ecme `Input`에 브라우저의 날짜·시각 입력을 사용한다. 할 일 계획 날짜는 `DatePicker`로 고르고, 직접 시각을 지정할 때는 일정·루틴과 같은 `Input type="time"`을 사용한다. 배치·연결과 반복 범위는 선택 컨트롤로 구성한다. 자정 이후 시각에는 해당 입력이 어느 날짜인지를 표시한다. |
| 피드백 | 최초 조회에는 `Skeleton`, 사용자 조작의 대기 상태에는 `Button`의 로딩 상태, 화면 단위 오류에는 `Alert`와 다시 시도 동작을 사용한다. 입력 오류는 해당 필드에 표시한다. |

## 화면별 상세

### 오늘

- `Home`은 계획 날짜를 사용하는 SWR 조회·저장으로 `ScheduleTimeline`, `CircularTimetable`과 `ScheduleCreateDialog`를 연결한다. 제목과 날짜 조작, 지금·다음을 공통 상단에 두고, 목록과 원형 화면은 같은 일정의 상세 행과 조작을 공유한다.
- 1280px 이상은 하루 시간표와 보조 목록을 2:1로 배치한다. 그보다 좁으면 날짜 조작, 요약, 빠른 이동, 시간표, 시간 미정, 남은 일을 한 열에 둔다. 두 빠른 이동 링크는 최신 건수를 보여 주며 누르면 해당 목록 제목으로 스크롤하고 포커스를 옮긴다.
- `/home`에서 한국 시간 자정이 되면 새 오늘의 계획을 불러온다. `/home/:planDate`는 선택일 조회를 유지한다. 이전·다음 날과 날짜 선택은 명시한 계획 날짜를 열고 `오늘`은 `/home`으로 이동한다. 유효하지 않은 날짜를 주소에서 열면 `/home`으로 이동한다. 추가 폼은 현재 보고 있는 계획 날짜를 기본값으로 사용한다.
- `ScheduleTimeline`의 빈 구간은 앞선 확정 종료와 뒤 항목의 시작으로 표시한다. PC와 모바일에서 같은 빈 구간의 `추가` 메뉴로 `GapTaskDialog` 또는 루틴 생성용 `RoutineDialog`를 연다. 계획 날짜와 구간의 실제 시작 시각을 전달하며, 루틴의 시작은 시각과 당일·다음 날 오프셋으로 구성한다. 종료 시각은 사용자가 입력한다. 성공 후 관련 조회를 갱신하며 기존 항목의 시각은 유지한다. [빈 구간과 추가](../../frontend/src/views/schedule/ScheduleTimeline.tsx), [오늘 화면](../../frontend/src/views/Home.tsx)
- 시간표, 요약, 시간 미정, 남은 일의 행은 같은 항목과 완료 상태를 참조한다. 지난 계획일의 일정이 현재 요약에 나타날 때는 원래 계획 날짜를 함께 보여 준다. 직접 시각을 지정한 할 일은 원본의 완료·되돌리기를 조작하며, 완료 후에도 시간표에서 확인한다. [오늘 화면의 승인 규칙](prototype-design.md#오늘-화면)

### 주간

- 월요일부터 일요일까지 일곱 카드를 그리드에 둔다. 768px 미만에서는 한 열, 768px부터 두 열, 1024px부터 세 열, 1280px부터 일곱 열을 사용한다.
- 카드는 날짜, 오늘 태그, 시간표와 시간 미정 건수, 시간순 대표 세 건과 나머지 건수 또는 빈 상태를 표시한다. 링크는 전체 카드에서 해당 날짜의 `/home/:planDate`를 연다. 링크에 표시 날짜와 키보드 포커스를 드러낸다.
- 주간에서 날짜를 열 때 출발한 주와 날짜를 복귀 정보로 전달한다. 주간으로 돌아오면 주소에 그 주를 복원하고 목록이 그려진 뒤 해당 날짜 링크에 포커스를 준다. 날짜를 직접 열었을 때는 주간 복귀용 포커스 정보를 요구하지 않는다.

### 할 일

- PC의 빠른 추가는 목록 위에 표시하고 모바일에서는 `+` 버튼으로 대화상자에 연다. 양쪽에서 제목만 보내 날짜 미정 할 일을 등록한다. `완료 보기`, 날짜 미정, 날짜 지정 목록은 한 열에 둔다. 날짜 지정 목록은 계획 날짜로 묶고 필요한 경우 한 태그로 필터링한다. 행의 완료·되돌리기·상세를 같은 위치에서 조작한다.
- 기존 시안의 `할 일 상세`를 바탕으로 계획 날짜 지정·변경·비우기와 시간 미정·직접 시각·기존 일정 연결을 제공한다. 상세에서 일정을 여러 날짜에 연결하고 현재 연결을 확인하거나 해제한다. 대표 날짜, 배치 변경 안내와 마지막 유효 연결 해제 후의 위치는 [할 일과 일정 연결](prototype-design.md#할-일과-일정-연결)을 따른다.

### 반복 루틴

- 표준 Ecme 목록과 폼을 사용한다. 1024px 이상에서는 제목·요일·시각·상태·행 조작을 목록의 공통 열에 맞추고 좁은 화면에서는 같은 정보가 줄을 바꿀 수 있게 한다. 한 태그 필터와 `추가`, 행의 편집·일시정지·재개·종료를 제공한다. 종료가 적용된 행에서는 확인을 거쳐 삭제할 수 있다. [루틴 목록](../../frontend/src/views/routines/Routines.tsx)
- 오늘의 회차 편집에서 `이번만`과 `이후에도 적용`을 고른다. `이후에도 적용`을 저장하기 전에 해당 회차의 원래 계획 날짜를 기준일로 표시한다. 원래 계획 날짜가 과거인 회차에서 일괄 수정하려면 루틴 화면에서 오늘 이후에 적용하도록 안내한다. 일시정지·재개·종료와 기존 기록 보존은 [반복 루틴 화면](prototype-design.md#반복-루틴-화면)을 따른다.

## 조회·저장과 화면 피드백

- SWR 조회 키에 화면별 날짜·주·태그와 같은 조회 조건을 반영한다. 저장 응답을 적용하고 변경이 영향을 준 오늘 날짜, 주간 집계, 할 일과 루틴 목록을 갱신한다. 날짜 이동이 성공하면 출발 날짜와 도착 날짜를 함께 갱신한다.
- 최초 로딩, 빈 목록, 조회 오류를 각각 사용자에게 알린다. 이미 읽은 목록을 갱신 중이면 기존 내용을 보여 준다. 저장하는 동안 제출 버튼이나 해당 행의 변경 동작을 잠그고, 요청이 실패하면 폼 초안과 입력 오류를 유지해 다시 시도할 수 있게 한다.
- 다른 기기에서 먼저 수정해 `409`가 반환되면 최신 데이터로 다시 조회하고 초안을 보존한다. 사용자에게 최신 값과 변경 충돌을 알려 확인 후 다시 저장할 수 있게 한다. `404`는 항목을 찾을 수 없다고 알리고 관련 목록을 다시 조회한다.
- 상세 폼을 열면 제목 입력이나 첫 필드에, 닫으면 여는 버튼에 포커스를 옮긴다. 저장으로 행이 사라지면 해당 목록 제목으로 포커스를 돌린다. 성공한 변경은 목록과 항목 상태로 확인한다. 필드 오류는 화면에 표시하고 보조 기술에도 전달한다.
- PC 키보드와 모바일 터치의 탐색, 긴 제목, 메뉴 전환, 목록과 폼 조작을 확인한다. 폭과 기기별 확인 결과는 통합 검수에 기록한다. [Ecme 화면 구성·검수](../skills/align-ecme-ui/SKILL.md), [6단계 통합 검수](#6단계-통합-검수)

## API 상세 계약

오늘 화면은 `GET /api/today?date=YYYY-MM-DD`로 계획 날짜의 일정과 할 일을 조회한다. 기존 `GET /api/schedules?date=YYYY-MM-DD`는 실제 시작 날짜에 속한 단건 일정의 `{date, timeZone, items}` 응답을 제공한다. `POST /api/schedules`에서 계획 날짜를 생략하면 실제 시작 날짜를 계획 날짜로 삼는다. [달력 API](../../backend/src/main/java/com/align/domain/calendar/controller/CalendarController.java), [단건 일정 API](../../backend/src/main/java/com/align/domain/schedule/controller/ScheduleController.java)

계획 날짜는 `2026-11-28` 형식이다. 예정 시작·종료는 `2026-11-29T01:30`처럼 UTC 오프셋을 생략한 서울 현지 날짜·시각으로 표현하며 일부 응답은 초도 포함한다. 실제 시작·완료·서버 현재 시각은 UTC `Instant` 형식이다. 예를 들어 `planDate: "2026-11-28"`과 `startsAt: "2026-11-29T01:30"`을 같이 받으면 28일 화면의 `다음 날 01:30`을 뜻한다. 화면에는 ID를 문자열, 쓰기 충돌 비교용 버전을 숫자로 전달한다.

### 인증

| 요청 | 계약 |
| --- | --- |
| `GET /api/auth/csrf` | 변경 요청에 사용할 `{headerName, token}`을 반환한다. |
| `POST /api/auth/sign-up` | JSON `{loginId, name, password}`로 회원을 등록한다. 성공은 `201`과 `{id, loginId, name}`, 아이디 중복은 `409`다. |
| `POST /api/auth/sign-in` | 폼 데이터 `loginId`, `password`로 로그인한다. 성공하면 세션 ID를 교체하고 `204`를 반환한다. 실패는 `401`이다. |
| `GET /api/auth/me` | 세션의 회원 정보를 `{id, loginId, name}`으로 반환한다. |
| `POST /api/auth/sign-out` | 세션을 종료하고 `204`를 반환한다. |

인증은 `HttpOnly`와 `SameSite=Lax`가 적용된 세션 쿠키를 사용한다. 변경 요청은 CSRF 헤더를 보내며 로그인과 로그아웃 후 토큰을 다시 받는다. 비로그인 상태에서 보호된 API를 조회하면 `401`, CSRF 검증에 실패하면 `403`을 반환한다. 계획 API의 소유자는 세션에서 확인한다. 프런트는 로그인 상태를 다시 확인할 때 이전 세션의 SWR 캐시와 진행 중 요청을 정리한다. [인증 API](../../backend/src/main/java/com/align/domain/member/controller/AuthController.java), [보안 설정](../../backend/src/main/java/com/align/infra/security/SecurityConfiguration.java), [프런트 인증 상태](../../frontend/src/auth/AuthProvider.tsx)

HTTP 세션은 해당 세션을 사용하는 요청이 12시간 동안 없으면 만료된다. 기본값은 `SERVER_SERVLET_SESSION_TIMEOUT` 환경 변수로 변경할 수 있다. 인증은 브라우저 세션 쿠키와 백엔드 메모리에 저장된 세션을 사용하므로, 브라우저 세션이 끝나거나 백엔드를 재시작하면 다시 로그인해야 할 수 있다. [서버 설정](../../backend/src/main/resources/application.yml)

### 조회

| 요청 | 반환과 사용처 |
| --- | --- |
| `GET /api/today?date=YYYY-MM-DD` | `planDate, timeZone, serverNow, timeline, untimed, remaining, now, next`. 시간표와 남은 일의 같은 항목은 동일한 종류와 ID를 갖는다. 요약은 실제 오늘을 열 때 제공하고, 이전 계획일에서 이어지는 일정은 계획 날짜와 함께 반환한다. |
| `GET /api/weeks?startDate=YYYY-MM-DD` | 입력은 한국 날짜의 월요일이다. 응답은 `startDate, endDate, today, days`를 포함한다. 각 날짜는 `planDate, timelineCount, untimedCount, items, additionalCount`를 반환하고 `items`는 최대 세 건이다. 같은 계획 날짜 기준으로 집계한다. |
| `GET /api/tasks?completed=false&tagId=…` | 원본 할 일마다 한 행을 반환한다. `completedAt, placementMode, planDate, startsAt, endsAt, displayPlanDate, links, tags, version`을 제공한다. 연결 목록에는 부모 ID·계획 날짜·시각·제목·상태·버전을 담는다. |
| `GET /api/routines?tagId=…` | 반복 루틴과 현재 기본 규칙, 요일, 시작·종료, 태그, 정지·종료 상태, 버전을 반환한다. 관리 목록에서 삭제한 루틴은 제외한다. 상세에서 적용 시작일과 관리에 필요한 규칙을 조회한다. |
| `GET /api/occurrences?planDate=YYYY-MM-DD` | 할 일을 연결할 수 있는 일반 일정과 실제 반복 회차의 후보를 반환한다. 건너뜀·삭제·발생 제외 회차는 선택 후보에서 제외한다. |
| `GET /api/tags` | 공통 태그 ID, 이름과 버전을 반환한다. |
| `GET /api/schedules/{id}`, `GET /api/occurrences/{id}`, `GET /api/tasks/{id}` | 상세 편집용 원본과 버전, 관련 연결을 제공한다. 일정과 할 일의 삭제 확인에서 연결 건수를 사용한다. |
| `GET /api/routines/{id}?date=YYYY-MM-DD` | 루틴의 상태와 버전, 기준 날짜에 유효한 규칙 및 태그를 반환한다. `date`를 생략하면 한국 시간의 오늘을 기준으로 조회한다. |

오늘의 항목은 `kind`로 `SCHEDULE`, `ROUTINE_OCCURRENCE`, `TASK`를 구분한다. 일정과 회차는 `id, planDate, originalPlanDate, routineId, title, startsAt, endsAt, status, autoStart, startedAt, completedAt, tags, linkedTasks, version`을 사용한다. 반복의 원래 날짜와 루틴 ID는 단건 일정에서는 비어 있다. 직접 배치한 할 일은 원본의 ID, 완료 여부와 시작·종료 시각을 사용한다. 주간 대표 항목·건수는 해당 날짜의 오늘 화면에 표시하는 독립 배치를 기준으로 계산하며, 대표 할 일에도 종료 시각을 반환한다. 종료 시각을 지정하지 않은 할 일의 `endsAt`은 `null`이다. 연결된 할 일은 부모 상세에서 확인한다.

오늘 요약의 `지금`은 실제 시작 시각이 가장 최근인 진행 건으로 정하고 동률이면 시간표 순서를 따른다. `다음`은 시작 시각이 현재보다 늦은 예정 일정과 미완료 시각 지정 할 일 중 가장 가까운 항목을 고른다. 오늘 계획 항목과 전날 계획이면서 실제 오늘 시작하는 항목을 포함한다. 선택한 계획 날짜에 직접 시각을 지정한 미완료 할 일은 서버 시계가 실제 종료 시각에 도달한 때부터 남은 일에 포함한다. 시작만 지정한 할 일은 실제 시작 시각부터 포함한다. [남은 일의 시각 기준](prototype-design.md#남은-일에-포함하는-기준)

### 생성과 변경

| 기능 | 요청과 핵심 계약 |
| --- | --- |
| 단건 일정 | `POST /api/schedules`와 `PATCH /api/schedules/{id}`는 계획 날짜·시각·태그를 저장한다. `PATCH /api/schedules/{id}/status`는 상태를 바꾸고 `DELETE /api/schedules/{id}?version=…`는 단건 일정을 삭제한다. 날짜 이동에서도 일정 ID를 사용한다. |
| 할 일 | `POST /api/tasks`는 제목과 선택한 배치·태그를 한 트랜잭션으로 저장한다. 제목만 보내는 빠른 추가도 지원한다. `PATCH /api/tasks/{id}`로 제목·태그를 바꾼다. 직접 시각을 지정한 할 일과 일정에 연결한 할 일의 완료·되돌리기는 같은 원본의 `PATCH /api/tasks/{id}/completion`으로 처리한다. `PUT /api/tasks/{id}/placement`로 배치를 교체한다. `DELETE /api/tasks/{id}?version=…`는 원본과 연결에 반영한다. |
| 루틴 | `POST /api/routines`, `PATCH /api/routines/{id}`로 규칙을 저장한다. `POST /api/routines/{id}/pause`, `POST /api/routines/{id}/resume`, `POST /api/routines/{id}/end`에는 날짜와 루틴 버전을 보낸다. 적용 날짜와 이력 보존 범위를 저장 전에 안내한다. |
| 루틴 삭제 | `DELETE /api/routines/{id}?version=…`는 서울 기준 오늘이 `endsBefore`와 같거나 그 이후인 루틴을 관리 목록에서 숨기고 `204`를 반환한다. 회차와 이력은 보존한다. [루틴 API](../../backend/src/main/java/com/align/domain/routine/controller/RoutineController.java), [루틴 서비스](../../backend/src/main/java/com/align/domain/routine/service/RoutineService.java) |
| 루틴 회차 | `PATCH /api/occurrences/{id}`로 이번만 수정하고 `PATCH /api/occurrences/{id}/status`로 시작·완료·건너뛰기·되돌리기를 처리한다. `POST /api/occurrences/{id}/apply-forward`는 회차·루틴 버전과 새 규칙을 받는다. 기준일은 서버가 회차의 `originalPlanDate`에서 읽는다. |
| 공통 태그 | `POST /api/tags`, `PATCH /api/tags/{id}`, `DELETE /api/tags/{id}?version=…`. 이름 변경은 같은 태그 ID의 표시 이름을 갱신한다. 삭제는 해당 태그 지정에 반영한다. |

- 일정 생성·편집은 `title, planDate, startsAt, endsAt, autoStart, tagIds`를 사용한다. 일정·회차 상태 변경은 `status, version`, 할 일 완료 변경은 `completed, version`, 태그 생성·이름 변경은 `name`을 사용하며 이름 변경에는 `version`도 필요하다. 단건 일정·회차 편집에서 자동 시작을 다시 선택할 때 `reselectAutoStart`를 보낸다.
- 루틴 기본 규칙은 `title, weekdays, start, end, autoStart, tagIds`로 정의한다. `weekdays`는 월요일 `MON`부터 일요일 `SUN`까지의 배열이다. `start`와 `end`는 각각 `{time, dayOffset}` 또는 `null`이다. `time`은 24시간제 `HH:mm`, `dayOffset`은 당일 `0` 또는 다음 날 `1`이다. 루틴 생성은 `startsOn`, 루틴 편집은 `effectiveFrom`, 정지·재개·종료는 `effectiveDate`를 사용한다.
- `이번만` 회차 수정에서는 새 계획 날짜와 시각을 지정할 수 있다. 태그 필드를 생략하면 기존 지정을 유지하고, 빈 배열을 보내면 이 회차의 태그를 모두 비운다.
- 할 일 생성은 `title`과 선택 필드 `planDate`, `startsAt`, `endsAt`, `tagIds`를 받는다. 날짜와 시각이 없으면 `UNDATED`, 날짜만 있으면 `DATE_ONLY`, 날짜와 시작 시각이 있으면 `TIMED`로 생성한다. [생성 요청](../../backend/src/main/java/com/align/domain/task/dto/TaskCreateRequest.java)
- 할 일 배치 요청의 `placementMode`는 `UNDATED`, `DATE_ONLY`, `TIMED`, `LINKED` 중 하나이며 할 일의 `version`이 필수다. `DATE_ONLY`는 `planDate`, `TIMED`는 `planDate`, `startsAt`과 선택 필드 `endsAt`, `LINKED`는 하나 이상의 부모 `links: [{id, version}]`를 받는다. 배치를 바꿀 때 제목과 태그도 같은 요청에 보낼 수 있다.
- 할 일의 시작·종료 입력은 `YYYY-MM-DDTHH:mm` 형식이며 각각 계획 날짜 또는 그다음 날이어야 한다. 종료는 시작보다 늦어야 한다. `TIMED` 배치 요청에서 종료를 생략하거나 `null`로 보내면 지운다. 다른 배치로 바꾸면 시각을 비운다.
- 마지막 유효 연결을 해제해 `DATE_ONLY`로 전환하면 해당 부모의 `planDate`와 `fallbackLink: {id, version}`를 보낸다. 이전 부모가 한 건이면 `fallbackLink`를 생략할 수 있다. 서버는 이전 연결 여부, 유효성, 계획 날짜와 전달된 버전을 확인한다. 계획 날짜 비우기는 `UNDATED`로 명시한다. 새 배치 저장과 기존 연결 정리는 같은 트랜잭션으로 처리한다. [할 일 API](../../backend/src/main/java/com/align/domain/task/controller/TaskController.java), [배치 요청](../../backend/src/main/java/com/align/domain/task/dto/TaskPlacementRequest.java)
- 저장 전 화면에 표시한 연결 영향을 최신 상세와 버전으로 확인한다. 변경·삭제 요청의 버전은 필수다. 생성은 `201`, 조회와 변경은 `200`, 삭제는 `204`를 사용한다. 변경 응답은 수정한 원본과 버전을 돌려주고 화면은 영향받은 조회 키를 갱신한다.
- 기존 오류의 `status, message`에 `code`, 버전 충돌에는 가능한 경우 `currentVersion`을, 할 일의 부모 충돌에는 `parentId`를 포함한다. 잘못된 시각·배치·날짜는 `400`, 없는 대상은 `404`, 저장 버전 불일치 또는 변경된 부모로 연결할 수 없으면 `409`를 사용한다.
- 기존 화면이 제공하는 일정 상태 전이를 서버에서도 검증한다. `SCHEDULED`에서 시작·완료·건너뛰기, `IN_PROGRESS`에서 예정·완료·건너뛰기, `COMPLETED`와 `SKIPPED`에서 예정으로 바꿀 수 있다. 같은 상태를 다시 저장할 때 실제 시작·완료 시각을 덮어쓰지 않는다. 일정과 회차를 예정으로 되돌리면 실행 시각을 비운다. 건너뛰면서 해제한 할 일 연결은 별도 연결 조작으로 다시 만든다. 이미 시작 조건에 도달한 자동 시작 일정의 되돌리기는 아래 자동 시작 보류를 적용한다.

### 시간표 공유

공유 링크 조회·발급·회수의 소유자는 세션의 회원으로 정한다. 발급·회수에는 CSRF 헤더를 사용한다. 공개 API는 링크의 토큰으로 발급 때 저장한 시간표를 읽는다. [공유 API](../../backend/src/main/java/com/align/domain/share/controller/ScheduleShareController.java), [보안 설정](../../backend/src/main/java/com/align/infra/security/SecurityConfiguration.java)

| 요청 | 계약 |
| --- | --- |
| `GET /api/schedule-shares/{planDate}` | 유효한 링크의 `planDate, createdAt, expiresAt, showTitles`를 `200`으로 반환한다. 유효한 링크가 없으면 `204`다. |
| `POST /api/schedule-shares/{planDate}` | `showTitles, expiresInDays, preview`를 받는다. 기간은 1일·7일·30일이다. 서버가 해당 날짜의 공개용 항목을 계산해 미리보기와 비교하고, 일치하면 `201`과 링크 정보 및 원본 토큰을 반환한다. 새 링크가 발급되면 기존 링크가 교체된다. 미리보기가 달라졌으면 `409 SHARE_PREVIEW_CHANGED`를 반환하고 화면은 최신 시간표를 불러온 뒤 다시 복사하도록 안내한다. |
| `DELETE /api/schedule-shares/{planDate}` | 해당 날짜의 링크를 회수하고 `204`를 반환한다. |
| `GET /api/public/schedule-shares/{token}` | 유효한 링크는 `200`과 `planDate, createdAt, expiresAt, items`를 반환한다. 만료·회수·교체되었거나 유효하지 않은 링크는 `404`다. |

`preview`와 공개 응답의 `items`는 `startsAt, endsAt, title`로 구성한다. 예정 시각은 서울 현지 날짜·시각이고, 발급·만료 시각은 UTC다. 종료를 지정하지 않았거나 제목을 공개하지 않았으면 해당 필드에 `null`을 사용한다. 기존 주소를 다시 복사할 때는 공개 API에서 그 토큰의 유효성을 확인한다. [링크 복사 흐름](../../frontend/src/views/shares/useScheduleShareLink.ts)

## 확정 DB 설계

MySQL 8과 Flyway를 사용한다. 기존 `schedule_event`를 확장해 단건 일정과 반복 회차의 개별 ID를 발급한다. 시각을 지정한 할 일의 원본은 `task`에 둔다. 오늘과 주간의 조회는 두 테이블을 항목 종류에 맞춰 합성한다. [V1 스키마](../../backend/src/main/resources/db/migration/V1__create_schedule_event.sql), [V2 스키마](../../backend/src/main/resources/db/migration/V2__extend_align_schedule_schema.sql)

V7이 소유권을 적용한 계획 데이터 테이블 10개는 모두 `member_id NOT NULL`과 `member` 외래 키를 갖는다. 루틴과 규칙·정지·회차, 할 일과 일정 연결, 태그와 연결 대상은 `member_id`가 포함된 복합 외래 키로 같은 회원에 속하도록 제한한다. [V7 소유권 제약](../../backend/src/main/resources/db/migration/V7__enforce_member_ownership.sql)

| 테이블 | 컬럼과 주요 키·제약 |
| --- | --- |
| `member` | `id BIGINT PK`, `login_id VARCHAR(40)` 유일 키, `name VARCHAR(80)`, `password_hash VARCHAR(255)`, `status VARCHAR(16)`, `created_at/updated_at DATETIME(6)`. 아이디는 소문자로 정규화하고 비밀번호는 BCrypt 해시로 저장한다. |
| `schedule_event` | `id BIGINT PK`, `title VARCHAR(200)`, `starts_at/ends_at DATETIME(6)`, `status VARCHAR(16)`, `auto_start BOOLEAN`, `completed_at DATETIME(6)`, `version BIGINT`, `plan_date DATE NOT NULL`, `routine_id BIGINT NULL FK`, `original_plan_date DATE NULL`, `routine_rule_id BIGINT NULL FK`. `is_exception`, `tags_overridden`, `is_suppressed`, `auto_start_held`는 BOOLEAN 기본 FALSE. `started_at_utc`와 `deleted_at`은 NULL 가능 `DATETIME(6)`. 회차 유일 키는 `(member_id, routine_id, original_plan_date)`다. |
| `routine` | `id BIGINT PK`, `starts_on DATE NOT NULL`, `ends_before DATE NULL`, `deleted_at DATETIME(6) NULL`, `version BIGINT`. 종료 날짜부터 기본 발생을 중단한다. V3의 `deleted_at`은 관리 목록에서 삭제한 UTC 시각을 담으며 과거 회차가 참조하는 루틴 행을 보존한다. |
| `routine_rule` | `id BIGINT PK`, `routine_id BIGINT FK`, `effective_from DATE NOT NULL`, `superseded_at DATETIME(6) NULL`, `title VARCHAR(200)`, `weekdays_mask TINYINT UNSIGNED` 1~127, `start_time/end_time TIME(0) NULL`, `start_day_offset/end_day_offset TINYINT` 0~1, `auto_start BOOLEAN`. 루틴을 잠근 상태에서 동일 기준일의 유효 규칙을 한 건으로 유지한다. 이전 행은 기존 회차 참조를 위해 보존한다. |
| `routine_pause` | `id BIGINT PK`, `routine_id BIGINT FK`, `paused_from DATE NOT NULL`, `resumed_on DATE NULL`. 기간은 `[paused_from, resumed_on)`. 기간 중첩과 복수의 열린 정지는 서비스에서 막는다. |
| `task` | `id BIGINT PK`, `title VARCHAR(200)`, `placement_mode VARCHAR(12)`, `plan_date DATE NULL`, `starts_at DATETIME(6) NULL`, `ends_at DATETIME(6) NULL`, `completed_at DATETIME(6) NULL`, `deleted_at DATETIME(6) NULL`, `version BIGINT`. 날짜 없음·날짜만·직접 시각·연결 모드별 NULL 조합을 검증한다. V4의 `chk_task_end_time`은 `TIMED`의 종료 시각만 허용하며 날짜 범위, 분 단위 입력과 시작 이후인지 검사한다. |
| `task_schedule_link` | `task_id BIGINT FK`, `schedule_event_id BIGINT FK`, 복합 PK `(task_id, schedule_event_id)`. 부모의 날짜와 할 일 완료 상태는 각 원본을 조회한다. |
| `tag` | `id BIGINT PK`, `name VARCHAR(40)`, 비교용 `name_key VARCHAR(128)`, `version BIGINT`. 이름에서 양끝 공백을 제거하고 정규화한다. `(member_id, name_key)` 유일 키로 같은 회원 안에서 동일 이름의 중복을 막는다. |
| `schedule_event_tag`, `task_tag`, `routine_rule_tag` | 각각 소유 항목과 `tag_id`에 FK를 두고 두 키를 합친 PK를 사용한다. 태그 삭제 시 세 연결 테이블의 해당 행을 정리한다. |

단건 일정은 시작 시각이 필요하고, 시간 미정 반복 회차는 `starts_at`과 `ends_at`을 비우고 자동 시작을 끈다. 예정 시각은 분 단위다. 시각이 있는 일정의 실제 날짜는 계획 날짜 또는 그 다음 날이며, 종료는 실제 시작 뒤여야 한다. 루틴 회차는 루틴·원래 계획 날짜·규칙 참조를 함께 저장한다. 단건 일정의 이 세 필드는 비어 있다. 규칙은 해당 루틴 소속이어야 한다. 일정 범위와 할 일 배치 제약은 행 단위 검사를 DB에 두고 다른 행을 참조하는 조합은 서비스 트랜잭션에서 확인한다.

### 회차와 태그 정합성

- 조회한 계획 날짜 범위나 자동 시작 평가에 필요한 날짜의 기본 회차만 생성한다. 실제 ID가 필요한 회차는 조회 반환 전에 멱등하게 확보한다. 루틴 ID와 원래 계획 날짜의 유일 키로 같은 회차의 중복 생성을 막는다. 원래 날짜를 고정하고 이동한 화면 날짜는 `plan_date`로 변경한다. 예를 들어 월요일 회차를 화요일로 이동해도 화요일 원래 회차와 별도 ID를 유지한다.
- 규칙 변경은 선택한 원래 계획 날짜 이후의 기본 규칙을 새 버전으로 바꾼다. 과거와 진행 중·완료·건너뜀, 개별 예외는 보존한다. 요일 변경, 정지 또는 종료로 제외되는 미래 기본 회차는 `is_suppressed`로 표시와 자동 시작에서 제외한다. 이후 규칙상 다시 유효해지면 동일 회차 ID를 사용한다. 정지 기간은 보존하고 재개일부터 발생 여부를 다시 평가한다.
- 회차의 기본 태그는 규칙 버전에서 읽는다. `이번만`에서 태그를 직접 바꾸면 `tags_overridden`과 회차 전용 태그 연결을 사용한다. 태그를 모두 비운 경우도 예외로 저장한다. 미래 회차에서 제목·날짜·시각만 바꿨으면 그 값은 보존하고 태그는 원래 계획 날짜에 유효한 새 규칙을 따른다. 과거와 진행 중·완료·건너뜀 회차는 이미 기록한 태그 출처를 사용한다.
- 자동 시작 작업은 화면 열람과 독립적으로 오늘과 전날의 계획 날짜에서 유효한 회차를 확보한다. `SCHEDULED`, 자동 시작 선택과 보류 여부, 시작 시각 도달, 표시 가능한 회차인지와 실행 가능 기간을 서버 시계로 확인한다. 종료가 있으면 그 시각 전, 없으면 실제 시작 날짜의 다음 서울 자정 전까지만 시작한다. 실제 전환 UTC와 버전을 함께 갱신한다.
- 자동 시작 일정이 이미 시작 시각에 도달했고 실행 가능 기간에 있다면, 예정으로 되돌릴 때 `auto_start_held`를 설정한다. 사용자가 직접 시작할 수 있으며 시각 재지정이나 자동 시작 재선택으로 보류를 해제한다.

### 할 일 연결과 동시 변경

- 연결 모드의 `task`에는 별도 시각·계획 날짜를 저장하지 않는다. 목록의 대표 계획 날짜는 유효한 부모에서 계산한다. `예정` 상태이고 실제 시작이 남아 있는 부모 중 가장 가까운 계획 날짜를 사용한다. 시간이 없는 부모는 한국 오늘 이후의 계획 날짜로 평가한다. 그런 부모가 없으면 마지막 유효 연결의 계획 날짜를 사용한다. 부모가 진행 중이거나 완료돼도 유효 연결로 취급한다.
- 부모 이동은 부모의 `plan_date`를 수정해 해당 연결 표시를 새 날짜로 옮긴다. 삭제·건너뛰기·기본 회차 제외 시 해당 연결을 제거하고 마지막 유효 연결이면 할 일을 그 부모의 계획일에 `DATE_ONLY`로 둔다. 미완료 할 일은 해당일의 시간 미정 목록에서 확인한다. 완료 상태는 보존하며 날짜만 지정한 완료 할 일은 할 일의 `완료 보기`에서 확인한다. 직접 시각을 지정한 완료 할 일은 해당 날짜의 시간표와 주간 집계에 포함한다.
- 일정·회차와 할 일 버전을 변경 요청에서 확인한다. 교차 변경은 루틴, 일정·회차, 할 일 순으로 필요 행을 잠그고 같은 종류는 ID순으로 잠근다. 잠근 뒤 대상과 버전을 다시 확인해 두 기기에서 동시에 마지막 연결을 바꾸어도 배치가 유효하게 유지되도록 한다. 연결이 바뀌면 부모와 할 일의 버전을 갱신한다. 루틴의 범위 변경은 같은 루틴의 회차 생성과 직렬화한다.
- 서비스는 `domain/schedule`, `domain/calendar`, `domain/task`, `domain/routine`, `domain/tag`로 나눈다. Spring Data JPA로 쓰기와 트랜잭션을 처리한다. 일정 요약과 조건별 할 일 조회에는 QueryDSL을 사용하며, 달력 서비스가 일간·주간 응답을 합성한다. 범위 생성·부모 연결·오늘과 주간 집계는 동일한 유효 회차 판정을 사용한다.

### 기존 V1 데이터 이행

1. V1을 보존하고 후속 Flyway 마이그레이션 V2를 적용한다. `plan_date`를 추가해 기존 `DATE(starts_at)`으로 채운 뒤 필수로 변경한다. 기존 ID, 상태, 완료 시각과 버전을 유지한다.
2. 시작 필수와 같은 날짜 종료 제약을 새 행 규칙으로 교체한다. 기존 시각은 서울 로컬 예정 시각과 UTC 완료 시각의 의미를 그대로 사용한다. 실제 시작 시각이 기록되지 않은 기존 진행 건은 NULL로 유지하고, 새 실제 시작 기록이 있는 건 다음에 기존 시간표 순서로 표시한다.
3. 새 테이블·키·제약을 추가한 뒤 V1만 있는 테스트 DB와 빈 DB 양쪽에서 이행을 검증한다. Nullable 시작 시각이나 자정 횡단 데이터를 저장하기 시작하면 이전 앱 버전을 바로 재배포할 수 있는지 별도로 확인한다.

### 기존 할 일의 V4 이행

V4는 `task.ends_at`을 NULL 허용으로 추가한다. 기존 할 일은 종료 시각을 비운 상태로 이행하므로 시작 시각만 지정한 할 일은 기존 남은 일 기준을 따른다. [V4 이행](../../backend/src/main/resources/db/migration/V4__add_task_end_time.sql)

### 회원 소유권 이행

1. V5는 `member` 테이블과 계획 데이터 10개 테이블에 NULL 허용 `member_id`를 추가한다. [V5 스키마](../../backend/src/main/resources/db/migration/V5__add_member_ownership_columns.sql)
2. V6는 기존 행이 있으면 백엔드 환경에 명시한 소유자 계정을 만들고 소유자 없는 행 전체를 그 계정에 귀속한다. 앱은 이행에 앞서 기존 데이터와 소유자 설정을 검사한다. 운영 절차는 [기존 데이터 이전](engineering-workflow.md#기존-데이터를-회원-계정으로-이전)을 따른다. [V6 데이터 이행](../../backend/src/main/java/db/migration/V6__backfill_member_ownership.java), [이행 전 검사](../../backend/src/main/java/com/align/infra/migration/AlignFlywayConfig.java)
3. V7은 `member_id`를 필수로 만들고 회원별 외래 키, 유일 키, 조회 인덱스를 적용한다. [V7 소유권 제약](../../backend/src/main/resources/db/migration/V7__enforce_member_ownership.sql)

### 시간표 공유 저장

Flyway V8은 `schedule_share` 테이블을 추가한다. `member_id`는 회원을 참조하고, `(member_id, plan_date)` 유일 키로 회원과 계획 날짜마다 한 행을 유지한다. 유일 키가 있는 `token_hash`에는 SHA-256 해시를 저장한다. 원본 토큰은 발급 응답에서만 반환한다. `created_at_utc`, `expires_at_utc`, `revoked_at_utc`, `show_titles`는 발급·만료·회수 및 공개 설정을 기록한다. [V8 스키마](../../backend/src/main/resources/db/migration/V8__create_schedule_share.sql), [토큰 생성·해시](../../backend/src/main/java/com/align/domain/share/service/ScheduleShareToken.java)

`snapshot_items`는 발급 때 공개 범위를 적용한 시간표 항목의 시작·종료 시각과 공개 제목을 JSON으로 저장한다. 공개 조회는 이 저장본을 읽으며 회원 정보와 원본 항목의 ID·상태·태그·연결은 공개 응답에서 제외한다. 다시 발급하면 같은 행의 해시와 저장본을 교체한다. 서버는 회수 여부와 만료 시각을 조회할 때 확인한다.

### 확정 데이터 처리 정책

| 항목 | 확정 동작 |
| --- | --- |
| 데이터 소유 범위 | 회원은 자신의 일정, 반복 루틴, 할 일, 태그와 연결만 조회·변경한다. 새로 가입한 계정은 빈 데이터 공간에서 시작한다. |
| 직접 시각을 지정한 할 일의 상태와 집계 | 할 일 원본의 완료·되돌리기를 제공한다. 완료한 시각 지정 할 일은 오늘 시간표와 주간에 포함한다. 날짜만 지정한 완료 할 일은 할 일의 `완료 보기`에서 확인한다. [남은 일의 시각 기준](prototype-design.md#남은-일에-포함하는-기준) |
| 연결 부모가 사라지거나 복원될 때 | 마지막 유효 연결이 없어지면 해당 부모의 계획 날짜와 할 일의 완료 상태를 보존한다. 건너뜀을 되돌린 부모에 할 일을 붙이려면 연결을 다시 선택한다. |
| 루틴 규칙·정지·종료가 미래 연결에 미치는 영향 | 제외된 미래 기본 회차의 ID를 보존한다. 연결된 할 일은 유효한 다른 연결을 유지하고, 마지막 연결이 사라진 미완료 할 일은 마지막 부모 날짜의 시간 미정으로 돌아간다. 진행 중·완료·건너뜀과 개별 예외를 보존한다. 원래 계획 날짜를 적용 기준으로 삼는다. 과거 회차를 일괄 수정하려는 사용자는 루틴 화면에서 오늘 이후에 적용하도록 안내한다. |
| 태그를 직접 바꾸지 않은 미래 개별 예외 | 이번만 바꾼 날짜·시각·제목은 그대로 두고 루틴 태그만 새 기본값을 따른다. 태그를 직접 바꾸거나 비운 회차의 태그는 자신이 선택한 값을 유지한다. |
| 자동 시작 일정 되돌리기 | 유효 기간 중 되돌려도 예정 상태를 확인할 수 있도록 즉시 재시작을 보류한다. 직접 시작, 시각 재지정, 자동 시작 재선택은 가능하다. |

## 구현 순서와 완료 조건

| 순서 | 구현 단위 | 완료 확인 |
| --- | --- | --- |
| 1 | 승인한 테이블·제약의 Flyway 이행, JPA 매핑, 버전·오류 계약, 테스트 서버 시계 | 기존 V1 데이터 보존과 빈 DB 설치. QueryDSL Q 타입과 빌드 확인. |
| 2 | 단건 일정의 계획 날짜·자정 이후·상태·자동 시작을 오늘 화면에 연결 | 조회·추가·이동·완료 후 새로고침. 종료 직전·도달, 실제 시작일 자정, 서버 재기동과 두 기기의 동시 상태 변경 검증. |
| 3 | 주간 집계와 날짜 이동, 할 일 빠른 추가·날짜·직접 시각·완료 | 월·연 경계와 주간 복귀 포커스, 다음 날 일정의 한 번 집계, 시간 미정과 시간표 사이 배치 검증. |
| 4 | 루틴·회차, 이번만·이후 적용, 정지·재개·종료, 읽기와 스케줄러의 회차 생성 | 원래 회차와 옮긴 회차, 과거와 예외 보존, 정지 기간 소급 제외, 화면을 열지 않은 자동 시작 검증. |
| 5 | 할 일 복수 연결, 부모 이동·삭제·건너뜀의 영향, 공통 태그와 회차 상속·필터 | 두 날짜에서 같은 할 일 완료. 마지막 연결과 배치 전환의 경합. 태그 이름 변경·삭제, 개별 회차 태그 유지와 주간 합계 검증. |
| 6 | 저장 API를 연결한 네 화면 통합 검수 | 실제 MySQL과 새로고침, PC·모바일 배치와 같은 핵심 조작, 키보드·터치·오류 복구를 확인한다. 브라우저 폭 검증과 실기기 확인 결과를 구분한다. |

### 1·2단계 검수 기록

- V1에서 V2로 이행한 격리 MySQL에서 기존 일정 ID, 상태, 완료 시각, 버전과 계획 날짜 백필을 확인했다. 빈 스키마에도 V1과 V2를 적용했다. 자정을 넘는 일정, 같은 날짜에 모인 서로 다른 루틴 회차, 회차 고유 키, 할 일 배치 제약과 태그 삭제의 연결 정리를 SQL에서 검증했다.
- 단건 일정 백엔드의 고정 시계 회귀 테스트 8건과 QueryDSL 타입 생성을 확인했다. 격리 MySQL을 사용한 실제 HTTP 요청으로 기존 날짜 조회와 계획 날짜 조회, 일정 이동·삭제, 버전 경합, 자동 시작 보류·재선택과 서버 기동 시 유효 일정 복구를 검증했다.
- Chrome 1440px와 390px에서 실제 오늘 화면을 격리 API에 연결해 다음 날 시각 등록, 원형 보기, 날짜 이동, 시작·완료, 새로고침과 삭제를 확인했다. 320px와 공통 반응형 경계는 브라우저에서 확인했다. 이 기록은 첫 단계의 격리 환경 확인 범위다.

### 6단계 통합 검수

2026년 11월 29일 한국 시간 기준으로 격리 MySQL 8.0에 Flyway V1·V2를 신규 적용했다. 실제 백엔드와 프런트엔드를 연결한 Chrome에서 PC 1440px와 모바일 터치 에뮬레이션 320px·390px를 확인했다.

| 항목 | 확인한 내용 |
| --- | --- |
| 반응형 배치와 탐색 | 767px·768px·769px, 1023px·1024px·1025px, 1279px·1280px·1281px에서 주간 열 수와 메뉴·오늘 본문 배치를 확인했다. 좁은 화면의 모바일 드로어를 키보드로 열고 닫은 뒤 메뉴 버튼에 포커스가 돌아오는지 확인했다. |
| 날짜와 주간 | 서울 시간 일요일 계획의 일정이 월요일 새벽에 시작하는 사례를 실제 저장했다. 이전 주의 일요일 카드에 한 번 집계되고 월요일이 속한 주에 중복되지 않았다. 날짜를 열고 주간으로 돌아왔을 때 보고 있던 주와 날짜 카드 포커스가 복원됐다. |
| 공유 할 일과 태그 | 서로 다른 날짜의 일정에 연결한 같은 할 일의 완료 상태가 각 연결과 할 일 목록에 반영됐다. 공통 태그의 지정과 목록 필터를 확인했다. 오늘에서 할 일 상세를 여는 주소와 직접 접근을 확인했다. |
| 오류 복구 | 저장 버전 충돌 시 최신 값을 다시 조회하고 입력을 보존했다. 네트워크 오류 후 재시도로 저장할 수 있었다. |
| 영속성 | 실제 브라우저 새로고침과 백엔드 프로세스 재기동 후에도 일정, 연결·완료 상태와 태그가 유지됐다. |
| 코드 검사 | Gradle `:backend:test` 56건, 프런트엔드의 `npm exec -- tsc -p tsconfig.json --noEmit`과 `npm run build`가 통과했다. 변경 프런트엔드 파일에 대해 ESLint `--max-warnings 0` 및 Prettier 검사도 통과했다. |

검수 과정에서 날짜·할 일 상세 주소의 직접 접근 처리, 좁은 화면의 메뉴 버튼과 드로어 포커스, React 타입 검사 오류를 수정했다. [오늘 화면](../../frontend/src/views/Home.tsx), [할 일 화면](../../frontend/src/views/tasks/Tasks.tsx), [모바일 메뉴](../../frontend/src/components/template/MobileNav.tsx)

남은 확인 범위는 모바일 실기기에서 날짜·시각 입력과 폼 저장·취소, 네이티브 키보드가 열린 상태의 버튼 접근, 기존 로컬 DB에 대한 적용이다.

### 빈 구간 추가와 할 일 종료 시각 검수

- 할 일·캘린더의 회귀 테스트에서 날짜·시각·태그를 포함한 생성, 자정 이후 시각, 종료 시각 제거, 남은 일의 종료 기준과 주간 응답을 확인했다. 격리 MySQL 8.0에서는 V1~V3 적용 후 네 가지 배치 모드의 행을 생성하고 V4를 적용해 기존 행의 종료 시각이 모두 NULL인 것을 확인했다. 정상 종료의 추가와 제거 및 잘못된 종료 시각의 DB 거부도 확인했다. [할 일 테스트](../../backend/src/test/java/com/align/domain/task/controller/TaskControllerTest.java), [캘린더 테스트](../../backend/src/test/java/com/align/domain/calendar/service/CalendarQueryServiceTest.java)
- 격리 MySQL에 연결된 Chrome PC 1440px와 WebKit iPhone 16 에뮬레이션 393px에서 빈 구간 메뉴로 할 일과 반복 루틴을 추가했다. 날짜·시작 시각을 확인하고 저장한 뒤 새로고침했다. 할 일의 종료 시각 지정·제거, 빈 구간 재계산, 목록·원형 보기에서의 조작을 확인했다. PC에서 주간 카드의 할 일 시각 범위와 다음 날 빈 구간의 시작 시각, 키보드 조작과 취소 후 포커스 복귀도 검증했다. 백엔드 테스트 71개와 프런트 TypeScript·ESLint·빌드가 통과했다. [제품 검수 기준](prototype-design.md#제품-검수-기준)

### 회원 인증과 소유권 검수

- 격리 MySQL 8.0의 빈 DB에서 V1~V7을 적용했다. V4의 계획 데이터 테이블 10개에 기존 행을 넣은 DB에서는 소유자를 지정하지 않았을 때 시작이 중단됐으며, 스키마는 V4에 머물고 회원 테이블은 생성되지 않았다. 소유자를 지정해 다시 시작한 뒤 V7까지 적용했다. 10개 테이블의 기존 ID와 연결이 보존됐고, 해당 계정에서만 기존 데이터가 조회됐다.
- 격리 DB에 연결한 실제 HTTP API에서 두 회원의 로그인 세션과 CSRF, 목록·달력·태그 조회 범위, 다른 회원의 태그 및 부모 일정 연결 거부를 확인했다. SQL로 다른 회원의 행을 직접 연결할 때도 외래 키가 거부했다. 두 회원의 자동 시작 대상 일정은 각각 전환됐다.
- 실제 백엔드와 격리 MySQL에 연결한 Chrome PC 1440px와 WebKit iPhone 16 에뮬레이션 393px에서 회원가입, 잘못된 비밀번호 오류, 로그인과 헤더 이름, 할 일 생성과 새로고침, 로그아웃과 계정 전환을 확인했다. 다른 계정에서는 앞서 생성한 할 일이 표시되지 않았다. 320px와 768px에서도 인증 폼은 화면 너비 안에 들어왔다.
- 백엔드 Gradle 테스트 80개와 프런트 TypeScript 검사, 변경 파일의 ESLint·Prettier 검사, 프로덕션 빌드가 통과했다.
