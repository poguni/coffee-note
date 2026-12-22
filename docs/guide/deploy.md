# Vercel 배포 안내

커피 노트를 Vercel에 올리는 방법입니다. GitHub 저장소(`poguni/coffee-note`)를 Vercel에 한 번 연결해 두면, 그 뒤로는 `main`에 푸시할 때마다 자동으로 다시 배포됩니다.

> 화면의 메뉴 이름은 서비스가 자주 바꿉니다. 같은 이름이 없으면 비슷한 이름을 찾아 주세요.

## 1. 처음 한 번: Vercel에 저장소 연결

1. [vercel.com](https://vercel.com)에 GitHub 계정으로 로그인합니다.
2. **Add New… › Project**를 누르고 `coffee-note` 저장소의 **Import**를 누릅니다.
3. 설정 화면에서 아래를 확인합니다. 대부분 `vercel.json`에 적혀 있어 자동으로 채워집니다.

   | 항목 | 값 |
   |---|---|
   | Framework Preset | Vite |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |

4. **Environment Variables**에 아래 값을 넣습니다. `.env.local`과 같은 값입니다.

   | 이름 | 값 |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://exsxsbqrjuwnvdssohae.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | publishable 키 (`sb_publishable_…`) |
   | `VITE_KAKAO_JS_KEY` | 카카오 JavaScript 키 |
   | `VITE_GOOGLE_MAPS_KEY` | 구글 브라우저 키 |
   | `VITE_GOOGLE_MAP_ID_ROASTERY` · `_LAB` · `_KISSATEN` | 테마별 지도 ID 3개 |

   - 값을 찾는 곳: [Supabase 설정 안내](supabase-setup.md) 1절, [구글 지도 안내](google-maps-setup.md).
   - **service_role(secret) 키, 카카오 REST 키, 구글 서버 키는 절대 넣지 않습니다.** `VITE_`로 시작하는 값은 빌드할 때 앱 파일에 그대로 들어가 누구나 볼 수 있습니다. 서버 키는 Supabase Edge Function 비밀값에만 있습니다.
   - 세 환경(Production, Preview, Development)에 모두 넣습니다.

5. **Deploy**를 누릅니다. 1분쯤 뒤 `https://<프로젝트 이름>.vercel.app` 같은 배포 주소가 생깁니다.

> 환경 변수를 나중에 바꾸면 **다시 배포해야** 적용됩니다 (Deployments › 최근 배포 › Redeploy). 값이 빌드할 때 앱 파일에 들어가기 때문입니다.

## 2. 처음 한 번: 배포 주소를 세 곳에 등록

배포 주소가 생기면 아래 세 곳에 **추가만** 합니다. 이미 있는 주소(개발용 `localhost`, 여행 수첩 주소)는 지우지 않습니다.

| 어디 | 무엇을 | 왜 |
|---|---|---|
| Supabase 대시보드 › Authentication › URL Configuration › **Redirect URLs** | `https://<배포 주소>/**` | 비밀번호 재설정 메일 링크가 커피 노트로 돌아오게. **Site URL은 바꾸지 않습니다**(여행 수첩 주소) |
| 카카오디벨로퍼스 › 내 애플리케이션 › **지금 열린 도서관**(커피 노트가 함께 쓰는 앱) › 앱 › 플랫폼 키 › JavaScript 키 › **JavaScript SDK 도메인** | `https://<배포 주소>` | 한국 탭 카카오맵과 직접 위치 지정 지도가 배포 주소에서 열리게. 다른 앱에 넣으면 동작하지 않습니다 |
| Google Cloud 콘솔 › API 및 서비스 › 사용자 인증 정보 › 브라우저 키 › **웹사이트 제한** | `https://<배포 주소>/*` | 일본·전체 탭 구글 지도가 배포 주소에서 열리게 |

- Vercel의 미리 보기 배포(브랜치마다 생기는 주소)는 등록하지 않아도 됩니다. 그 주소에서는 지도가 열리지 않을 수 있습니다.
- 등록한 뒤 지도가 바로 안 열리면 몇 분 기다렸다 새로 고칩니다(구글 키 제한은 적용까지 최대 5분쯤 걸립니다).

## 3. 배포 뒤 확인

| 확인 | 방법 |
|---|---|
| 앱이 열린다 | 배포 주소를 열면 로그인 화면이 보입니다. 여행 수첩 계정으로 로그인하면 홈이 보입니다. |
| 새로 고침해도 열린다 | 한일 지도·전체 기록 화면에서 새로 고침해도 "404"가 아니라 같은 화면이 보입니다. |
| 지도가 열린다 | 한국 탭(카카오맵), 일본 탭(구글 지도)에 핀이 보이고, 핀을 누르면 매장 카드가 열립니다. |
| 홈 화면에 설치된다 | 휴대폰 브라우저 메뉴 › "홈 화면에 추가". 아이콘이 원두 그림으로 보입니다. |
| 기기 사이에 바로 보인다 | 휴대폰에서 카메라로 빠른 기록을 남기고, PC에서 새로 고침하면 바로 보입니다. |
| 비행기 모드에서 용어 사전 | 한 번 연 뒤 비행기 모드로 바꾸고 용어 사전을 열면 그대로 보입니다. |
| 메일 링크가 돌아온다 | 로그인 화면 › 비밀번호 찾기로 메일을 받아 **같은 브라우저에서** 링크를 열면 새 비밀번호 화면이 열립니다. |
| 자동 확인 | 아래 명령이 배포 주소에서 설정과 Lighthouse 점수를 확인합니다. |

```bash
# PowerShell
$env:PERF_URL="https://<배포 주소>"; npm run perf
# Git Bash
PERF_URL=https://<배포 주소> npm run perf
```

- `tests/perf/deploy.spec.ts`: 화면 주소에서 새로 고침, 빌드 파일 오래 저장, 서비스 워커는 매번 확인, 없는 빌드 파일은 404
- `tests/perf/lighthouse.spec.ts`: 주요 화면의 Lighthouse 모바일 점수(성능 85·접근성 90 이상, 첫 화면 3초 이내). 로그인한 화면은 가짜 데이터로 그리므로 실제 계정 데이터는 읽거나 바꾸지 않습니다.

## 4. `vercel.json`이 하는 일

| 설정 | 하는 일 |
|---|---|
| `rewrites` | `/map?tab=jp` 같은 화면 주소로 바로 들어오거나 새로 고침해도 `index.html`을 돌려줘 앱이 화면을 그립니다. 단, `/assets/` 아래는 제외합니다. 새로 배포한 뒤 예전 탭이 지난 파일을 찾으면 HTML 대신 404를 받아, 새로 고침으로 해결되게 합니다. |
| `headers` | `/assets/`의 빌드 파일은 이름에 내용 지문이 붙어 있어, 브라우저가 1년 동안 저장해 두고 다시 받지 않게 합니다. `sw.js`(서비스 워커)는 매번 새로 확인해, 새로 배포하면 바로 새 버전을 받습니다. |

## 5. 그 뒤로 배포하기

- `main`에 푸시하면 자동으로 배포됩니다. 다른 브랜치에 푸시하면 미리 보기 주소가 따로 생깁니다.
- 새로 배포한 뒤 홈 화면에 설치한 앱은 한 번 닫았다 열면 새 버전이 됩니다.
- 배포가 실패하면 Vercel › Deployments › 실패한 배포 › Build Logs에서 오류를 봅니다. 로컬에서 `npm run build`가 통과하는지 먼저 확인합니다.
- 잘못 배포했다면 Deployments에서 이전 배포의 **Promote to Production**(또는 Instant Rollback)으로 되돌립니다.
