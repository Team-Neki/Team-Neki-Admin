# Neki Admin

네키 서비스 운영자를 위한 관리자 페이지입니다. 기존 Figma 기반 토큰과 Ant Design 구성 위에 사용자 지표, 수동 알림, 부스 관리, 브랜드 관리, 포즈 관리, Amplitude·Instagram 지표 조회 업무 흐름을 구현했습니다.

## 현재 범위

- 고정 사이드바와 관리자 탐색. 프로필은 로그인 활성 시 표시
- DAU·WAU·MAU 실제 Amplitude 집계, 일·주·월 기준 기간 선택, 플랫폼별 활성 사용자 추이
- 수동 알림 즉시·예약 발송, 예상 인원 확인, 발송 이력·상세·예약 취소
- 수동 등록 부스 목록·브랜드 필터, 등록·수정·삭제 (서버 API)
- 브랜드 목록·QR/지도 필터·검색, 로고를 포함한 등록·수정·삭제 (서버 API)
- 포즈 WebP 다중 업로드, 인원·관계 필터, 이미지 교체·삭제 (서버 API)
- 지표 탭에서 Amplitude 이벤트 31개를 기능 영역·페이지·파라미터별 조회
- 핵심 지표: 지도·포즈·아카이빙 탭별 상태, 배포 전후 4주 목표 비교(스프린트 돌아보기), 탭별 퍼널·재사용·지도 검색. 서버가 Amplitude에서 뒤에서 받아 `AMPLITUDE_CACHE_DIR/key-metrics`에 저장하고 매일 7시 이후 첫 조회 때 갱신합니다. 배포와 목표는 `app/api/amplitude/key-metrics/key-metrics-releases.ts`에서 정합니다.
- Instagram API 기반 현재 팔로워·기간별 도달/좋아요/조회수·일별 도달·전체 게시물 누적 성과 조회. 공유 JSON 저장, 신규 게시물 새로고침, 피드 상세·캐러셀·현재 스토리를 지원합니다. [연동·저장·운영 설정](docs/operations/instagram-metrics.md)
- 브랜드 관리에서 Android·iOS QR 파싱 로직과 이미지 획득 규칙 조회
- 브랜드 소식 목록·브랜드/검색 필터·수집 상태 조회. 수집은 GitHub Actions, 공유 데이터는 `data/brand-news` 브랜치에서 관리하며 [운영 절차](docs/operations/brand-news-collection.md)를 따릅니다.
- 조회 로딩·빈 화면·오류·재시도와 작업 성공·실패 상태
- Figma 기반 컬러, Pretendard 타이포, 8/12/20/999px 반경 토큰
- 반응형 레이아웃

## Ant Design 기준

- `antd@6.5.3`과 공식 Ant Design Skill/CLI를 기준으로 컴포넌트 API와 사용 예시를 확인합니다.
- 전역 디자인 값은 `ConfigProvider`의 `theme.token`으로 관리하고, 메시지·모달·알림은 `App.useApp()` 컨텍스트에서 호출합니다.
- 복수 조건 필터는 `Checkbox.Group`, 한 축의 보기 전환은 `Segmented`, 기준 기간 선택은 `DatePicker`, 목록 일괄 작업은 `Table.rowSelection`을 사용합니다. 데이터 목록은 열 `responsive`와 `scroll` 설정으로 화면 폭에 대응합니다.
- 공식 문서: [For Agents](https://ant.design/docs/react/for-agents/) · [Checkbox](https://ant.design/components/checkbox/) · [DatePicker](https://ant.design/components/date-picker/) · [Segmented](https://ant.design/components/segmented/) · [Table](https://ant.design/components/table/) · [Theme](https://ant.design/docs/react/customize-theme/)

부스·브랜드·포즈·사전은 Team-Neki-Server `apps/admin` API를 호출합니다. 브라우저는 같은 origin의 `/admin/**`를 부르고 `proxy.ts`가 `NEKI_ADMIN_API_BASE_URL`로 중계합니다. 이미지는 `/file/image/{storageKey}`를 `NEKI_API_BASE_URL`로 중계하고, 업로드는 서버가 발급한 presigned URL로 브라우저가 직접 올립니다. 수동 알림은 서버 API가 없어 `app/admin/mock-admin-data.ts` 시드 데이터와 브라우저 저장 기반 adapter를 사용합니다. 대시보드와 Amplitude 지표 화면은 내부 API route를 통해 Amplitude Dashboard REST API를 직접 호출합니다.

Amplitude 연동에는 `AMPLITUDE_API_KEY`, `AMPLITUDE_SECRET_KEY`, `AMPLITUDE_REGION`, `AMPLITUDE_TIME_ZONE`, `AMPLITUDE_PROJECT_START_DATE`를 서버 환경에 설정합니다. API 키와 Secret은 브라우저로 전달하지 않습니다. 지표 API는 31개 이벤트를 `event_type`으로 묶어 총 발생과 고유 사용자를 각각 한 번에 조회하며, 대시보드는 활성·신규 사용자 API를 사용합니다. 동일 요청 병합, 1개 동시 호출 제한, 서버 캐시를 적용하고 실패 시 목 데이터로 대체하지 않습니다. 운영에서는 `AMPLITUDE_CACHE_DIR=/app/.data/amplitude`에 완료된 일별 지표와 선택 기간 집계를 JSON으로 원자적 저장합니다. 이 경로는 `neki-admin-web-data` PVC에 연결되어 모든 운영자가 같은 캐시를 사용하며 재배포 후에도 유지됩니다. 오늘 데이터는 기존 TTL에 따라 갱신하고 완료된 과거 기간은 저장된 결과를 재사용합니다.

렌더 검증용으로 URL에 `state=empty` 또는 `state=error`를 추가하면 목록의 빈 화면과 조회 오류 상태를 재현할 수 있습니다.

## 실행

Node.js 22.13 이상이 필요합니다.

```bash
npm install
npm run dev
```

기본 개발 주소는 `http://localhost:3000`입니다.

## 서버 호스팅

단일 Node.js 서버에서는 아래 명령으로 실행합니다.

```bash
npm ci
npm run build
npm start
```

`next.config.ts`는 `standalone` 출력을 생성합니다.

```bash
docker build -t neki-admin .
docker run --env-file .env.local -p 3000:3000 neki-admin
```

운영에서는 Next.js 프로세스 앞에 TLS와 요청 제한을 담당하는 Nginx 등의 리버스 프록시를 둡니다.

## 검증

```bash
npm run build
npm test
npm run lint
```

## 주요 파일

- `app/page.tsx`: 어드민 애플리케이션 진입점
- `app/admin/AdminApp.tsx`: 공통 셸과 기능 화면 조합
- `app/admin/features/instagram/`: Instagram 지표 조회 화면·기간/요청 상태·서버 API adapter
- `app/admin/features/dictionary/`: 서버 API 기반 카테고리별 검색어 사전, 버전 생성과 S3 발행·롤백
- `app/api/instagram/`: Meta API 서버 client·캐시/쿨다운·지표 정규화와 관리자 조회 Route
- `app/api/instagram/instagram-file-cache.ts`: Instagram 조회 스냅샷의 공유 JSON 저장·검증·만료 처리
- `app/admin/admin-adapter.ts`: mock/API 구현체를 선택하는 단일 조립 지점
- `app/admin/api-admin-adapter.ts`: Amplitude 지표 API와 기존 목 adapter를 조합하는 구현체
- `app/admin/features/brands/`, `features/poses/`, `features/manual-booths/`: 서버 API 기반 브랜드·포즈·부스 관리
- `app/admin/shared/api/admin-api-client.ts`: `/admin/**` 호출, BaseResponse 해제, 오류 변환
- `app/admin/shared/api/media-upload.ts`: 업로드 티켓 발급과 presigned PUT
- `app/api/amplitude/amplitude-client.ts`: Amplitude 인증·직렬화·요청 캐시 경계
- `app/api/amplitude/amplitude-file-cache.ts`: PVC 기반 일별·기간별 JSON 캐시
- `app/api/amplitude/metrics/amplitude-metrics-server.ts`: 이벤트 발생·고유 사용자 집계
- `app/api/amplitude/dashboard/amplitude-dashboard-server.ts`: DAU·WAU·MAU·플랫폼 집계
- `app/admin/mock-admin-data.ts`: 수동 알림용 프로토타입 시드 데이터
- `app/admin/mock-admin-adapter.ts`: 메모리 기반 목 조회·변경 구현체
- `app/admin/types.ts`: 화면 모델과 구현체 공통 `AdminAdapter` 계약
- `app/globals.css`: Figma 기반 디자인 토큰과 화면 스타일
- `app/layout.tsx`: 문서 메타데이터와 공유 미리보기 설정
- `design-qa.md`: 원본과 구현 렌더를 함께 비교한 시각 QA 결과
- `DESIGN.md`: 관리자 화면의 디자인 기준과 토큰 소유권
- `UX-CONTRACT.md`: 공통 상호작용과 반응형 동작 규칙
- `docs/superpowers/specs/2026-08-01-admin-frontend-foundation-design.md`: 프론트엔드 기반 설계
- `Dockerfile`: Next.js standalone 서버 이미지
