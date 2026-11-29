# 어드민 웹 서버 API 연동 계획

Team-Neki-Server `apps/admin`(`/admin/**`) API 를 어드민 웹에 연결합니다. 브랜드·포즈·부스 화면은 지금 목 데이터와 브라우저 저장소로만 동작하고, 로그인도 웹이 better-auth 로 따로 처리해 Spring 세션이 없습니다. [어드민 인증 HLD](https://github.com/Team-Neki/Team-Neki-Server/blob/main/docs/hld/2026-10-19-admin-auth-hld.md) 9절의 Next 프록시 계약을 구현하고, 각 화면을 API 스펙에 맞춰 기능 단위로 다시 만듭니다.

티켓: PM-15(공용 기반·조합), PM-16(인증·프록시), PM-17(브랜드), PM-18(포즈), PM-19(부스). 완료 판정은 [오라클](../../oracle/admin-server-api.md)을 따릅니다.

## 범위

| 화면 | 서버 API | 처리 |
|---|---|---|
| 로그인 | `/admin/oauth2/authorization/google`, `/admin/login/oauth2/code/google`, `GET /admin/auth/me`, `POST /admin/auth/logout` | Spring 세션으로 전환, better-auth 제거 |
| 브랜드 관리 | `/admin/brand` 목록·검색·등록·수정·삭제, `/admin/media/upload`(LOGO) | features/brands 로 재작성 |
| 포즈 관리 | `/admin/pose` 목록·등록·이미지 교체·삭제, `/admin/media/upload`(POSE) | features/poses 로 재작성 |
| 부스 관리 | `/admin/photo-booth/manual` 목록·등록·수정·삭제 | features/manual-booths 로 재작성 |
| 수동 알림·검색어 사전 | 없음 | 목 유지 |

GCP OAuth 시크릿 교체 전이라 운영에서 Google 로그인은 아직 동작하지 않습니다. `ADMIN_AUTH_ENABLED=false` 를 유지하면 화면 게이트 없이 열리고, `/admin/**` 는 Spring 이 401 로 막습니다. 기능 화면은 401 을 로그인 필요 상태로 보여 줍니다.

## DAG

```mermaid
flowchart LR
    S["S 공용 기반<br/>shared/api, shared/ui"] --> A["A 인증·프록시 (PM-16)"]
    S --> B["B 브랜드 (PM-17)"]
    S --> P["P 포즈 (PM-18)"]
    S --> M["M 부스 (PM-19)"]
    A --> W["W 조합·정리 (PM-15)"]
    B --> W
    P --> W
    M --> W
```

S 와 W 는 통합 브랜치에서 순차로 진행합니다. A·B·P·M 은 데이터 의존이 없고 파일 영역이 겹치지 않아 worktree 에서 병렬로 진행합니다. 핫 파일인 `app/admin/AdminApp.tsx`(1948줄)는 어느 노드도 만지지 않고 W 가 한 번에 연결합니다.

## 공용 기반 (S, 완료)

- `app/admin/shared/api/admin-api-client.ts`: `adminApi<T>(path, { method, query, body, signal })` 가 BaseResponse 의 `data` 를 돌려주고, 실패는 서버 메시지를 담은 `AdminApiError(status, message, code)` 로 던집니다. `adminImageUrl(storageKey)` 는 `/file/image/{storageKey}`, `ADMIN_LOGIN_PATH` 는 로그인 시작 경로입니다.
- `app/admin/shared/api/media-upload.ts`: `uploadAdminImages(files, mediaType, signal)` 가 업로드 티켓 발급 → presigned PUT → storageKey 배열을 요청 순서대로 돌려줍니다. `ADMIN_IMAGE_CONTENT_TYPE = "image/webp"`, `MAX_ADMIN_UPLOADS = 10`.
- `app/admin/shared/ui/AdminApiStatePanel.tsx`: 401 로그인 필요, 403 승인 대기, 그 외 오류와 재시도.
- 운영 S3 버킷 CORS 는 모든 origin 의 PUT 을 허용하므로 브라우저가 presigned URL 로 직접 올립니다.

## 영역 배정

| 노드 | 만지는 파일 | 만지지 않을 것 |
|---|---|---|
| A | `proxy.ts`, `app/server/auth/**`, `app/api/auth/**`(삭제), `app/login/page.tsx`, `app/page.tsx`, `app/admin/features/auth/**`, `tests/admin-auth.test.mjs`, `tests/auth-test-helper.mjs`, `tests/server-test-helper.mjs`, `package.json`·`package-lock.json`(better-auth 제거), `.env.local.example`, `docs/operations/google-admin-login.md` | `AdminApp.tsx`, `types.ts`, `shared/**`, `app/api/admin-api/**`, `tests/rendered-html.test.mjs`, `README.md` |
| B | `app/admin/features/brands/**`(신규), `tests/brands-*.test.mjs`(신규) | 그 외 전부 |
| P | `app/admin/features/poses/**`(신규), `tests/poses-*.test.mjs`(신규) | 그 외 전부 |
| M | `app/admin/features/manual-booths/**`(신규), `tests/manual-booths-*.test.mjs`(신규) | 그 외 전부 |
| W | `AdminApp.tsx`, `types.ts`, `admin-adapter.ts`, `api-admin-adapter.ts`, `mock-admin-*.ts`, `local-admin-storage.ts`, `app/api/admin-api/**`(삭제), `tests/rendered-html.test.mjs`, `tests/admin-api-proxy.test.mjs`(삭제), `README.md`, `globals.css` | — |

## 병합 순서

B → P → M → A → W. 기능 노드는 새 디렉터리만 추가하므로 순서와 관계없이 충돌이 없습니다. A 는 테스트 헬퍼를 바꿔 다른 테스트의 기반이 달라지므로 기능 노드 뒤에 병합하고, 병합 직후 전체 테스트를 다시 돌립니다. W 는 마지막입니다.

## Task A. 인증·프록시 (PM-16)

- `proxy.ts` 가 `/admin/**` 를 `NEKI_ADMIN_API_BASE_URL` 로, `/file/image/**` 를 `NEKI_API_BASE_URL` 로 `NextResponse.rewrite` 합니다. 쿼리·본문·Cookie 를 전달하고 응답의 상태 코드·모든 `Set-Cookie`·`Location` 을 보존하며 리다이렉트를 따라가지 않습니다. 환경 변수가 없으면 503 JSON 입니다. 이 두 경로는 Next 의 로그인 게이트를 거치지 않습니다(Spring 이 인가).
- `getAdminAccess(headers)` 는 요청 Cookie 를 실어 `NEKI_ADMIN_API_BASE_URL/admin/auth/me` 를 서버에서 호출합니다. 200 이고 `admin=true` 면 통과, `admin=false` 면 승인 대기(403), 401 이면 로그인 필요, 연결 실패는 503 입니다. `ADMIN_AUTH_ENABLED` 가 `true` 가 아니면 지금처럼 게이트 없이 통과합니다.
- 로그인 화면: Google 로그인 버튼은 `ADMIN_LOGIN_PATH` 로 이동, 오류 쿼리 `login_failed`·`unavailable`·`admin_access_denied`(승인 대기)·`session_expired` 상태 문구.
- 로그아웃: `POST /admin/auth/logout` 후 `/login` 이동.
- `AdminUser` 는 `{ name, email }` 으로 줄이고 `expiresAt` 기반 타이머를 없앱니다(Spring 은 30분 유휴 만료라 고정 만료 시각이 없습니다).
- better-auth 와 `BETTER_AUTH_*`·`GOOGLE_CLIENT_*`·`ADMIN_ALLOWED_EMAILS` 를 제거합니다.

## Task B. 브랜드 (PM-17)

- 목록 `GET /admin/brand?supportsQr&exposeToMap&page&size`, 키워드가 있으면 `GET /admin/brand/search?keyword&page&size`. 응답 `{ brandCounts, totalPages, brandInfos[] }`.
- 등록 `POST /admin/brand { name(≤50), code(≤30), storageKey, supportAndroidQr, supportIosQr, exposeToMap }` — 로고 필수.
- 수정 `PATCH /admin/brand/{id}` 변경한 필드만(code 는 수정 불가, 읽기 전용 표시). 로고 교체는 새 storageKey.
- 삭제 `DELETE /admin/brand/{id}` 확인 모달.
- QR 파싱 규칙 화면 진입 버튼은 `onOpenQrParsing` prop 으로 유지합니다.

## Task P. 포즈 (PM-18)

- 목록 `GET /admin/pose?headCount&relation&page&size`, 응답 `{ headCount, totalCount, totalPages, poses[] }`. headCount 는 `ONE|TWO|THREE|FOUR|FIVE_OR_MORE`, relation 은 `FRIEND|COUPLE|SSUM`.
- 등록 `POST /admin/pose { uploads: [{ storageKey, headCount, memo(≤255), relation(TWO 만), sourceKey(^[A-Za-z0-9._-]{1,100}$) }] }` 최대 10건, WebP 만.
- 이미지 교체 `PATCH /admin/pose/{id} { storageKey }`, 삭제 `DELETE /admin/pose/{id}`.

## Task M. 부스 (PM-19)

- 목록 `GET /admin/photo-booth/manual?brandId&page&size`, 응답 `{ totalCount, totalPages, manualPhotoBooths[] }`.
- 등록 `POST { brandId, branchName(≤255), address(≤255), phone(≤32), longitude, latitude }`, 좌표는 경도 124.5~132.0, 위도 33.0~38.6.
- 수정 `PATCH /{id}` 변경 필드만, 경도·위도는 함께, phone `""` 은 삭제, 브랜드 변경 불가.
- 삭제 `DELETE /{id}`. 브랜드 선택지는 기능 안에서 `GET /admin/brand` 를 페이지 끝까지 읽어 만듭니다.

## Task W. 조합·정리 (PM-15)

- `AdminApp.tsx` 가 `BrandScreen`·`PoseScreen`·`ManualBoothScreen` 을 각 기능 `index.ts` 에서 가져와 렌더링하고, 기존 `StoreScreen`·`StoreEditor`·`BrandScreen`·`PoseScreen` 과 관련 상수를 지웁니다.
- `AdminAdapter`·`AdminSnapshot`·목 adapter·목 데이터·로컬 저장소에서 부스·브랜드·포즈를 지웁니다. 알림·사전·지표 이벤트는 남깁니다.
- 쓰이지 않는 `app/api/admin-api/admin-api-proxy.ts` 와 테스트를 지우고 README·렌더링 테스트를 맞춥니다.
