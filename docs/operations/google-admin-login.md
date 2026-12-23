# 관리자 Google 로그인

이 문서는 어드민 웹의 Google 로그인 흐름과 운영 설정에 대해 다룹니다.

## 구조

Google OAuth 와 세션은 Spring admin API(Team-Neki-Server `apps/admin`)가 소유합니다. 어드민 웹은 OAuth 를 직접 처리하지 않고, Next proxy(`proxy.ts`)가 `/admin/**` 를 admin API 로, `/file/image/**` 를 공개 API 로 그대로 중계합니다. 따라서 브라우저 입장에서는 로그인·콜백·API 가 모두 어드민 웹과 같은 origin 이고, 세션 쿠키 `ADMINSESSION` 도 어드민 웹 host 에 붙습니다.

```mermaid
sequenceDiagram
    participant B as 브라우저
    participant N as 어드민 웹 (Next)
    participant S as admin API (Spring)
    participant G as Google
    B->>N: GET /admin/oauth2/authorization/google
    N->>S: 그대로 중계
    S-->>B: 302 Google, Set-Cookie ADMINSESSION
    B->>G: 로그인
    G-->>B: 302 /admin/login/oauth2/code/google
    B->>N: 콜백
    N->>S: 그대로 중계
    S-->>B: 302 / (실패 시 /login?error=login_failed|unavailable)
    B->>N: GET /
    N->>S: GET /admin/auth/me (Cookie 만 전달)
    S-->>N: 200 { admin }
```

- 중계 : 본문·쿼리·Cookie 를 넘기고 상태 코드·`Set-Cookie`·`Location` 을 그대로 돌려줌. 리다이렉트는 따라가지 않음
- 화면 게이트 : `ADMIN_AUTH_ENABLED=true` 일 때만 페이지와 `/api/**` 에서 `/admin/auth/me` 로 확인
- 판정 : `admin:true` 통과, `admin:false` 승인 대기(403), 401 로그인 필요, 주소 미설정·연결 실패·5xx 는 503
- 승인 대기 : 로그인 화면에 승인 대기 문구와 다시 확인·로그아웃 버튼 표시
- 로그아웃 : `POST /admin/auth/logout` 후 다른 탭에도 알리고 `/login` 으로 이동
- 세션 : Spring 기준 24시간 유휴 만료. 주기 조회는 세션을 계속 연장하므로 하지 않고, 탭 복귀·API 401/403 때만 다시 확인

`/admin/**` 와 `/file/image/**` 는 Next 게이트를 거치지 않습니다. 인가는 Spring 이 하며, 게이트를 꺼 둔 상태에서도 `/admin/**` 는 Spring 이 401·403 으로 막습니다.

## 환경변수

모두 서버 전용이고 `NEXT_PUBLIC_` 접두사를 쓰지 않습니다. 값을 바꾸면 모든 파드를 재시작해야 합니다.

| 변수 | 값 |
| --- | --- |
| `ADMIN_AUTH_ENABLED` | 기본 `false`. admin API 의 Google OAuth 설정이 끝난 뒤에만 `true` |
| `NEKI_ADMIN_API_BASE_URL` | admin API origin. 운영 `http://neki-admin-api-service:8081`, 로컬 `http://localhost:8081` |
| `NEKI_API_BASE_URL` | 공개 API origin. 운영 `http://neki-prod-service:8080`, 로컬 `http://localhost:8080` |

두 주소가 없거나 http(s) URL 이 아니면 해당 경로는 `503 admin_api_not_configured` 이고, 게이트가 켜져 있으면 로그인 버튼도 비활성화됩니다.

## Google Cloud 와 admin API 설정

1. Google Auth Platform 의 웹 애플리케이션 클라이언트에 승인된 리디렉션 URI 를 등록합니다. 포트까지 일치해야 합니다.

   `https://<어드민 웹 host>/admin/login/oauth2/code/google` (운영 e.g. `https://admin-web.suitestudy.com:4641/admin/login/oauth2/code/google`)

2. admin API Secret 의 `ADMIN_OAUTH_REDIRECT_URI` 를 1번과 같은 값으로 둡니다. 중계 시 upstream 으로 가는 `Host` 는 admin API 서비스 주소로 바뀌므로, 콜백 주소를 요청 Host 에서 추론하지 않고 이 값으로 고정해야 합니다.
3. 클라이언트 ID·Secret 은 admin API Secret 에만 둡니다. 어드민 웹에는 OAuth 비밀값이 없습니다.
4. 이전 better-auth 콜백(`/api/auth/callback/google`)은 더 이상 쓰지 않으므로 등록에서 지워도 됩니다.

## 적용 순서

1. 1~3번 설정을 admin API 에 반영하고 재시작합니다.
2. `ADMIN_AUTH_ENABLED=false` 상태에서 `/login` 대신 `/admin/oauth2/authorization/google` 로 직접 들어가 로그인한 뒤 `/admin/auth/me` 가 200 인지 확인합니다.
3. 어드민 웹 Secret 의 `ADMIN_AUTH_ENABLED` 를 `true` 로 바꾸고 모든 파드를 재시작합니다.
4. ADMIN 계정 로그인, ADMIN 이 없는 계정의 승인 대기, 로그아웃 후 `/admin/auth/me` 401 을 확인합니다.

`ADMIN_AUTH_ENABLED=true` 인데 admin API 가 응답하지 않으면 관리자 화면 전체가 막힙니다. 되돌릴 때는 `false` 로 바꾸고 재시작하면 지표·Instagram·브랜드 소식 화면은 게이트 없이 열립니다. 이때 게이트가 없는 공개 관리자이므로 URL 을 아는 누구나 지표 API 를 조회할 수 있다는 점을 고려해야 합니다.

## 검증

`tests/admin-auth.test.mjs` 는 테스트 헬퍼가 띄우는 가짜 admin API 로 중계(Cookie·쿼리·본문, 302 `Location`, 여러 `Set-Cookie`, `/file/image/**`), 주소 미설정 503, 게이트 on/off, 승인 대기, admin API 장애 시 503 을 검증합니다. 실제 Google 왕복 로그인은 admin API OAuth 설정이 끝난 뒤 운영에서 확인합니다.
