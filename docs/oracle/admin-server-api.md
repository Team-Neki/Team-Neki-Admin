# 오라클 — 어드민 웹 서버 API 연동 (PM-15 ~ PM-19)

이 문서는 어드민 웹 서버 API 연동 작업의 완료 판정 기준을 다룹니다. auto 는 명령이 판정하고, manual 은 배포와 GCP OAuth 시크릿 교체 후 사람이 확인합니다. 명령은 저장소 루트에서 실행합니다.

## 공통 (O-0)

| id | 종류 | 판정 | 명령/절차 |
|---|---|---|---|
| O-0-1 | auto | 타입 검사 0 에러 | `npm run typecheck` 종료코드 0 |
| O-0-2 | auto | lint 0 에러 | `npm run lint` 종료코드 0 |
| O-0-3 | auto | 빌드와 테스트 전부 통과, 수 ≥ baseline(47) | `npm test` 종료코드 0, `ℹ fail 0` |
| O-0-4 | auto | 바이너리 오인 파일 없음 | `git diff --stat --diff-filter=AM main...HEAD \| grep -c " Bin "` = 0 (지운 목 포즈 시드 이미지는 제외) |
| O-0-5 | auto | 코드 산출물에 이모지 없음 | `git diff main...HEAD \| grep -P "^\+.*[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]"` 출력 없음 |

## O-S. 공용 기반 (PM-15)

| id | 종류 | 판정 |
|---|---|---|
| O-S-1 | auto | `node --test tests/admin-api-client.test.mjs` 통과 |
| O-S-2 | auto | `grep -rlE "features/" app/admin/shared` 출력 없음 (shared 는 features 를 모름) |

## O-A. 인증·프록시 (PM-16)

| id | 종류 | 판정 |
|---|---|---|
| O-A-1 | auto | `grep -c "better-auth" package.json` = 0 |
| O-A-2 | auto | `grep -rn "better-auth\|BETTER_AUTH" app proxy.ts tests .env.local.example \| wc -l` = 0 |
| O-A-3 | auto | `npm run build && node --test tests/admin-auth.test.mjs` 통과. 가짜 admin-api 로 다음을 검증: `/admin/**` 가 Cookie·쿼리·본문을 전달, 302 `Location` 과 여러 `Set-Cookie` 보존, `/file/image/**` 중계, 미설정 시 503, `ADMIN_AUTH_ENABLED=false` 면 `/` 200, `true` 면 미로그인 `/` → `/login` 리다이렉트, `admin=false` 면 승인 대기 |
| O-A-4 | auto | `test -d app/api/auth` 실패 (better-auth Route 제거) |
| O-A-5 | manual | GCP 시크릿 교체 후 `/login` → Google 로그인 → `/` 진입, 프로필에 이메일 표시 |
| O-A-6 | manual | ADMIN 권한 없는 계정 로그인 → 승인 대기 문구 |
| O-A-7 | manual | 로그아웃 → `/login`, 이후 `/admin/auth/me` 401 |

## O-B. 브랜드 (PM-17)

| id | 종류 | 판정 |
|---|---|---|
| O-B-1 | auto | `grep -rc '"/admin/brand' app/admin/features/brands \| awk -F: '{s+=$2} END {print (s>0)}'` = 1 |
| O-B-2 | auto | `node --test tests/brands-*.test.mjs` 통과 (등록·수정 요청 매핑, 변경 필드만 PATCH) |
| O-B-3 | manual | 브랜드 관리 → 목록·QR/지도 필터·검색·페이지 이동이 서버 데이터로 동작 |
| O-B-4 | manual | 신규 브랜드: 이름·코드·WebP 로고·플래그 입력 → 등록 → 목록 반영, 로고 표시 |
| O-B-5 | manual | 수정(이름·로고·플래그)·삭제 → 목록 반영 |

## O-P. 포즈 (PM-18)

| id | 종류 | 판정 |
|---|---|---|
| O-P-1 | auto | `grep -rc '"/admin/pose' app/admin/features/poses \| awk -F: '{s+=$2} END {print (s>0)}'` = 1 |
| O-P-2 | auto | `node --test tests/poses-*.test.mjs` 통과 (relation 은 TWO 에만, 업로드 요청 매핑. sourceKey 는 PM 일괄 적재용 원본 키라 수동 업로드는 보내지 않음) |
| O-P-3 | manual | 포즈 관리 → 인원·관계 필터와 페이지 이동이 서버 데이터로 동작, 이미지 표시 |
| O-P-4 | manual | WebP 여러 장 업로드(인원·관계·메모) → 목록 반영. 이미지 교체·삭제 반영 |

## O-M. 부스 (PM-19)

| id | 종류 | 판정 |
|---|---|---|
| O-M-1 | auto | `grep -rc '"/admin/photo-booth/manual' app/admin/features/manual-booths \| awk -F: '{s+=$2} END {print (s>0)}'` = 1 |
| O-M-2 | auto | `node --test tests/manual-booths-*.test.mjs` 통과 (한국 좌표 범위, 경도·위도 동시 수정, phone 삭제 매핑) |
| O-M-3 | manual | 부스 관리 → 브랜드 필터·페이지 이동이 서버 데이터로 동작 |
| O-M-4 | manual | 신규 등록·수정·삭제 → 목록 반영 |

## O-W. 조합·정리 (PM-15)

| id | 종류 | 판정 |
|---|---|---|
| O-W-1 | auto | `grep -cE "function (StoreScreen\|StoreEditor\|BrandScreen\|PoseScreen)" app/admin/AdminApp.tsx` = 0 |
| O-W-2 | auto | `grep -cE "saveStore\|closeStores\|saveBrand\|uploadPoses\|findSimilarStores\|findSimilarBrands\|searchAddresses" app/admin/types.ts` = 0 |
| O-W-3 | auto | `test -e app/api/admin-api/admin-api-proxy.ts` 실패 |
| O-W-4 | auto | 기능 간 직접 import 없음: `for f in brands poses manual-booths auth; do grep -rlE "features/$f/" app/admin/features --include='*.ts' --include='*.tsx' \| grep -v "features/$f/"; done` 출력 없음 |

## O-R. 릴리스

| id | 종류 | 판정 |
|---|---|---|
| O-R-1 | auto | `gh pr view <n> --json state --jq .state` = `MERGED` |
| O-R-2 | auto | main 빌드 워크플로 성공, GitOps `overlays/prod/admin-web-deployment.yaml` 이미지 태그가 머지 커밋으로 갱신 |
| O-R-3 | auto | 운영 파드의 이미지가 새 태그이고 Ready |
| O-R-4 | auto | admin-web Secret `NEKI_ADMIN_API_BASE_URL` 이 `http://neki-admin-api-service:8081`, `NEKI_API_BASE_URL` 이 `http://neki-prod-service:8080` |
| O-R-5 | auto | PM-15 ~ PM-19 티켓 DONE |

## 판정 규칙

- auto 하나라도 실패하면 미완료입니다.
- manual 은 PR 본문에 "브라우저 미검증" 으로 목록화합니다. Google 로그인이 GCP 시크릿 교체 전에는 동작하지 않으므로 manual 은 교체 후 확인합니다.
