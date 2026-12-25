# Supabase 설정 안내

커피 노트는 Supabase 프로젝트 **"Travel Apps"**(`exsxsbqrjuwnvdssohae`, 서울 리전)를 여행 수첩과 함께 씁니다.

- **로그인 계정은 공유합니다.** 여행 수첩의 이메일·비밀번호로 그대로 로그인하고, 커피 노트에는 가입 화면이 없습니다.
- **데이터는 나눠 씁니다.** 커피 노트의 테이블·함수·정책은 모두 `cn_`으로, 사진 버킷은 `cn-photos`로 시작합니다. 여행 수첩의 `tn_` 객체는 읽지도 쓰지도 않습니다.

## 1. 개발용 환경 변수 (`.env.local`)

`.env.example`을 `.env.local`로 복사하고 두 값을 채웁니다. `.env.local`은 `.gitignore`에 들어 있어 커밋되지 않습니다.

```bash
cp .env.example .env.local
```

| 변수 | 값을 찾는 곳 |
|---|---|
| `VITE_SUPABASE_URL` | 대시보드 > Project Settings > API > Project URL (`https://exsxsbqrjuwnvdssohae.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | 같은 화면의 publishable 키 (`sb_publishable_…`). 여행 수첩과 같은 키 |

- 두 값은 브라우저에 그대로 보이는 **공개 값**입니다. 데이터 보호는 RLS가 맡습니다.
- 넣으면 안 되는 키: `service_role`(secret) 키, 카카오 REST 키, 구글 서버 키. 서버 키는 Edge Function 비밀값에만 둡니다(아래 4).

## 2. 인증 설정 (Redirect URL)

비밀번호 재설정 메일의 링크가 커피 노트로 돌아오려면, 그 주소가 허용 목록에 있어야 합니다.

대시보드 > Authentication > URL Configuration > **Redirect URLs**에 아래 주소가 있는지 확인하고, 없으면 **추가만** 합니다.

| 주소 | 용도 |
|---|---|
| `http://localhost:5173/**` | 개발 서버 (여행 수첩과 같은 포트라 이미 있을 수 있음) |
| 배포 주소 + `/**` | Vercel에 배포한 뒤 추가 ([배포 안내](deploy.md) 2절) |

**Site URL은 바꾸지 않습니다.** 여행 수첩이 쓰는 값이기 때문입니다.

## 3. DB 구조 (마이그레이션)

DB 구조는 `supabase/migrations/`에 SQL 파일로 남깁니다. 파일 이름 앞의 숫자는 서버에 기록된 버전과 같습니다.

| 파일 | 내용 |
|---|---|
| `20261220124959_cn_schema.sql` | 테이블 6개(`cn_settings`, `cn_cafes`, `cn_visits`, `cn_beans`, `cn_drinks`, `cn_photos`), RLS, 권한, 트리거(기록 번호, 사진 3장 제한) |
| `20261220125002_cn_storage.sql` | 비공개 버킷 `cn-photos`(WebP·JPEG, 5MB)와 본인 폴더 정책 |
| `20261220125644_cn_photos_user_idx.sql` | `cn_photos.user_id` 인덱스 |
| `20261220132542_cn_hardening.sql` | 코드 리뷰 반영: TRUNCATE 등 권한 회수, 기록 번호 카운터 보호(열 단위 권한), 사진 3장 제한을 옮기기에도 적용 |
| `20261220150924_cn_road_address_photo_exif.sql` | 매장 도로명 주소·건물명 열, 사진 EXIF 열(exif·taken_at·lat·lng) |
| `20261220154308_cn_photo_quality.sql` | 설정의 사진 화질 열(`photo_quality`: standard·medium·original)과 열 단위 쓰기 권한, 버킷 장당 한도 5MB → 50MB |
| `20261222113448_cn_google_place_coords.sql` | 구글 매장 좌표를 받은 시각 열 |
| `20261222132942_cn_wishlist_visit.sql` | 방문을 남기면 가 보고 싶은 곳 표시를 끄는 트리거 |
| `20261222135652_cn_cafe_coords_optional.sql` | 구글에서 없어진 매장의 좌표를 비울 수 있게 함 |
| `20261225104609_cn_bean_purchases.sql` | 원두 구매 기록 테이블, RLS, 권한 |
| `20261225104611_cn_collections.sql` | 지역 컬렉션 테이블 2개(`cn_collections`, `cn_collection_cafes`), RLS, 권한 |
| `20261225115058_cn_wishlist_details.sql` | 가 보고 싶은 카페의 별점·다녀온 표시·순서 열(`cn_cafes`) |

새 마이그레이션을 적용하는 순서는 다음과 같습니다.

1. Supabase MCP `apply_migration`으로 적용합니다.
2. `list_migrations`로 서버 버전을 확인하고, 그 버전으로 파일을 저장합니다.
3. `generate_typescript_types`로 `src/lib/database.types.ts`를 다시 만듭니다.
4. `get_advisors`(security, performance)로 경고가 없는지 확인합니다.

### 보안 점검 기록 (2026-12-20, M0)

트랜잭션 안에서 실행하고 모두 되돌린 검사입니다. 남은 데이터는 없습니다.

| 검사 | 결과 |
|---|---|
| 기록 번호: 첫 잔 1, 둘째 잔 2. 클라이언트가 보낸 `seq` 값(500)은 무시 | 통과 |
| 기록 번호: 2번을 지운 뒤 새 잔은 3 (번호를 다시 쓰지 않음). 수정해도 번호는 그대로 | 통과 |
| 방문 1건에 사진 4번째 → 거부. 다른 사람 폴더 경로 → 거부 | 통과 |
| 방문 기록이 있는 매장 삭제 → 거부 | 통과 |
| 다른 사용자: A의 매장·음료 0건 조회, 수정 0건, A 이름으로 끼워 넣기 거부 | 통과 |
| 로그인 전(anon): `cn_` 테이블 접근 거부 | 통과 |
| (보완 후) 앱의 설정 저장(upsert)은 됨, 카운터 `last_drink_seq` 직접 수정은 거부 | 통과 |
| (보완 후) 사진을 3장 찬 방문으로 옮기기 거부, TRUNCATE 거부 | 통과 |
| 매장·방문·음료가 있는 계정을 지워도 함께 지워지고 막히지 않음 (공용 계정 삭제 보호) | 통과 |
| 적용 전후 `tn_` 행 수·여행 수첩 사진 파일 수 변화 없음 | 통과 |

2026-12-25에 더한 테이블 3개도 같은 방법으로 검사했습니다: 다른 사용자의 조회 0건·수정 0건·끼워 넣기 거부, 로그인 전 접근 거부, TRUNCATE 거부, 산 원두가 있는 매장 삭제 거부, 계정을 지우면 함께 삭제. 모두 통과했습니다.

`get_advisors`에 남은 경고는 모두 커피 노트와 관계없습니다.

- `public.rls_auto_enable()` 함수: 이전부터 있던 함수
- 유출된 비밀번호 차단 꺼짐: 공용 인증 설정

공용 설정이라 건드리지 않았습니다. 켜려면 대시보드 > Authentication에서 직접 켜 주세요.

## 4. Edge Function 비밀값 (M1·M3에서 사용)

장소 검색 함수 `cn-place-search`가 쓰는 서버 키는 대시보드 > Edge Functions > Secrets에 넣습니다. 공용 프로젝트라 비밀값은 모든 함수가 같이 보므로, 이름을 `CN_`으로 시작합니다.

| 이름 | 넣는 시점 |
|---|---|
| `CN_KAKAO_REST_KEY` | M1 전 (카카오 로컬 API REST 키, "지금 열린 도서관" 앱의 키). 2026-12-20 넣음, 장소 검색 동작 확인 |
| `CN_GOOGLE_PLACES_KEY` | M3 전 (Google Places API 서버 키) |

키는 대화창에 붙여 넣지 말고 대시보드에 직접 넣어 주세요.

## 5. 테스트

| 명령 | 하는 일 |
|---|---|
| `npm test` | 단위·컴포넌트 테스트 (Vitest) |
| `npm run e2e` | 화면 테스트 (Playwright, 390·768·1440px). 테스트용 서버를 5181 포트에 따로 띄움 |

화면 테스트는 **실제 계정과 DB를 쓰지 않습니다.** 브라우저에 가짜 로그인 정보를 넣고 `cn_` 요청을 가로채 정해진 값을 돌려주므로(`tests/e2e/fixtures.ts`), 키나 테스트 계정 없이 돌아갑니다.

### 장소 검색 함수 `cn-place-search` (M1)

소스는 `supabase/functions/cn-place-search/index.ts`입니다. JWT 확인을 켠 채로 배포했고, 함수 안에서 한 번 더 **로그인한 사용자(authenticated)만** 받습니다. 그래서 공개 anon 키로는 부를 수 없고 401이 돌아옵니다.

| 요청 본문 | 하는 일 |
|---|---|
| `{ action: 'search', country: 'KR', query }` | 카카오 키워드 검색. 카페 분류(CE7) 결과를 앞에, 그다음 전체 결과에서 겹치지 않는 것을 최대 15곳까지 |
| `{ action: 'reverse', lat, lng }` | 좌표로 주소 찾기 (지도에서 직접 위치를 지정할 때, 건물 이름 포함) |
| `{ action: 'building', query }` | 도로명 주소로 건물 이름 찾기 (매장을 저장할 때 한 번) |

일본·기타 국가 검색(구글 Places)은 M3에서 같은 함수에 더합니다. 소스를 고치면 Supabase MCP `deploy_edge_function`으로 다시 배포합니다.

### 임시 함수 `cn-secret-check`

2026-12-20에 비밀값이 들어갔는지 확인하려고 잠깐 올린 함수입니다. 키 값은 돌려주지 않았고, 지금은 아무것도 하지 않는 빈 함수(응답 410)로 바꿔 두었습니다. MCP 도구로는 함수를 지울 수 없으니, 대시보드 > Edge Functions에서 지워도 됩니다.
