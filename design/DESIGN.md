# 커피 노트 DESIGN.md

| 항목 | 내용 |
|---|---|
| 앱 이름 | 커피 노트 (Coffee Note) |
| 문서 버전 | v1.4 (구현 계획 보완 사항 반영) |
| 작성일 | 2026-12-19 |
| 관련 문서 | `docs/coffee-note-prd.md` (PRD v0.4), `docs/Implementation Plan.md` (구현 계획), `design/` (HTML 시안) |
| 범위 | 세 가지 디자인 테마(A 로스터리 크래프트, B 브루 랩 노트, C 킷사텐 패스포트)를 하나의 앱에서 모두 구현하기 위한 디자인 규칙 |

---

## 1. 핵심 원칙

### 1.1 "구조는 하나, 테마는 셋"

세 테마는 **같은 화면, 같은 부품, 같은 데이터**를 씁니다. 테마는 색·글꼴·모서리·선·그림자·장식 그림만 바꿉니다. 그래서 다음을 지킵니다.

- 화면 구조(배치, 정보 순서, 동작)는 테마에 따라 바뀌지 않는다.
- 부품은 테마마다 따로 만들지 않고, **하나의 부품에 테마별 모양(variant)** 을 둔다.
- 테마 값은 모두 **CSS 변수(디자인 토큰)** 로만 주입한다. 부품 코드에 색상값을 직접 쓰지 않는다.
- 테마별로 꼭 달라야 하는 장식(일러스트, 지도 핀 모양, 강도 표시 모양)은 `data-theme` 값으로 갈라지는 작은 하위 부품으로 분리한다.

### 1.2 디자인 원칙 (세 테마 공통)

| 원칙 | 화면에서의 모습 |
|---|---|
| 가볍게 기록 | 빠른 기록 버튼은 모든 화면에서 한 번에 닿는다 (데스크톱 상단 버튼, 모바일 가운데 큰 버튼). |
| 배우면서 기록 | 모든 커피 용어 옆에 도움말(ⓘ)이 있고, 도움말은 화면을 떠나지 않고 열린다. |
| 강도와 선호를 분리 | 강도(1~5)는 "개수"로, 종합 점수는 "숫자"로 표시해 섞이지 않게 한다. |
| 한국과 일본을 구분 | 모든 테마에 **한국 색**과 **일본 색**이 있고, 기록 카드·지도·통계에 일관되게 쓴다. |
| 쌓이면 보인다 | 지도, 여정선, 취향 요약 등 기록이 쌓일수록 풍성해지는 화면 요소를 둔다. |

### 1.3 앱 이름 표기

앱 이름은 **커피 노트 (Coffee Note)** 로 확정했습니다.

| 쓰임 | 표기 | 예 |
|---|---|---|
| 한글 이름 | **커피 노트** (띄어 씀) | 커피 노트에 오늘의 한 잔을 남겨요. ("커피노트" ✕) |
| 영문 이름 (문장 안) | **Coffee Note** | Coffee Note for Korea & Japan cafés |
| 로고·작은 머리글 | **COFFEE NOTE** (대문자, 자간 넓게) | 로고 아래 보조 문구 |
| 코드·저장소 | **cn** | `cn_` 테이블, `cn-photos` 버킷, `cn-theme` 저장 키 |
| 파일 이름 | **coffee-note** | `coffee-note-prd.md` |

**로고 문구 (테마별)**

로고는 언제나 "커피 노트"가 주인공이고, 테마 이름은 영문 보조 문구 뒤에만 붙입니다. 테마 이름만 따로 앱 이름처럼 쓰지 않습니다.

| 테마 | 첫 줄 (제목 글꼴) | 둘째 줄 (보조 글꼴, 대문자) | 셋째 줄 (테마 문구) |
|---|---|---|---|
| A. 로스터리 크래프트 | 커피 노트 | COFFEE NOTE | EST. 2026 |
| B. 브루 랩 노트 | 커피 노트 | COFFEE NOTE | BREW LAB |
| C. 킷사텐 패스포트 | 커피 노트 | COFFEE NOTE | 珈琲手帳 |

- 왼쪽 메뉴(220px)는 폭이 좁으므로 둘째 줄과 셋째 줄을 한 줄로 이어 쓰지 않는다. 이어 쓰면 어중간한 곳에서 줄이 바뀐다.
- C 테마 여권 표지의 큰 문구도 "COFFEE NOTE"로 쓰고, 그 위의 珈琲旅券(커피 여권)은 장식 문구로 둔다.
- 珈琲手帳(커피 수첩)은 C 테마의 일본풍 장식 문구로만 쓴다.
- 화면 제목(예: C 테마의 "커피 회화집", B 테마의 "채집 지도")은 화면 이름이지 앱 이름이 아니다. 브라우저 제목과 앱 설치 이름은 항상 "커피 노트"로 둔다.
- PWA 설정: `name` "커피 노트", `short_name` "커피 노트", 영문 환경에서는 "Coffee Note".

---

## 2. 테마 한눈에 보기

| 구분 | A. 로스터리 크래프트 (기본) | B. 브루 랩 노트 | C. 킷사텐 패스포트 |
|---|---|---|---|
| 콘셉트 | 크래프트지, 원두 봉투 라벨 | 모눈 연구 노트, 도구 설계도 | 밤의 킷사텐, 커피 여권 |
| 분위기 | 따뜻함, 손맛, 아날로그 | 정확함, 분석, 깔끔함 | 차분함, 여행, 레트로 |
| 바탕 | 밝은 크래프트 | 밝은 모눈 종이 | 어두운 에스프레소 |
| 강도 표시 | 원두 아이콘 개수 | 눈금 막대 칸 | 불빛(빛나는 점) 개수 |
| 기록 카드 | 원두 라벨 + 국가 색 띠 + 날짜 도장 | 시료 카드 + 미니 레이더 차트 | 기차표 + 점선 절취선 + 점수 도장 |
| 지도 | 크래프트 지도, 원두 핀, 점선 여정선 | 청사진 지도, 번호 핀, 좌표 표시 | 밤 지도, 불빛 핀, 금색 점선 항로 |
| 도움말 | 에스프레소색 카드 + 손글씨 제목 | 주석 상자(정의/측정법) + 시험관 그림 | 회화집 카드 + 일본어 문장 |
| 대표 장식 | 주전자·V60·그라인더 선 그림 | 케멕스·주전자·저울 설계도 | 금박 문장, 기계 판독 줄(MRZ) |
| 다크 모드 | 별도 다크 변형 필요 (향후) | 별도 다크 변형 필요 (향후) | 테마 자체가 어두운 바탕 |

---

## 3. 테마 구현 구조

### 3.1 적용 방식

```html
<html data-theme="roastery">  <!-- roastery | lab | kissaten -->
```

- 루트 요소의 `data-theme` 속성 하나로 전체 테마를 바꾼다.
- 선택값은 **두 곳에 저장**한다.
  1. `localStorage["cn-theme"]`: 첫 화면이 깜빡이지 않도록, 앱이 그려지기 전에 읽어 적용한다.
  2. Supabase `cn_settings.theme`: 다른 기기에서도 같은 테마가 되도록 동기화한다. 로그인 후 값이 다르면 서버 값을 따른다.
- 기본값은 `roastery`.

```html
<!-- index.html <head> 맨 앞: 첫 화면 깜빡임 방지 -->
<script>
  document.documentElement.dataset.theme = localStorage.getItem('cn-theme') || 'roastery';
</script>
```

### 3.2 글꼴 불러오기

테마별 글꼴만 필요할 때 불러온다 (세 테마 글꼴을 한꺼번에 받지 않는다).

| 테마 | 제목 글꼴 | 본문 글꼴 | 보조 글꼴 |
|---|---|---|---|
| roastery | Gowun Batang (400, 700) | Gowun Dodum | Nanum Pen Script (손글씨) |
| lab | IBM Plex Sans KR (700) | IBM Plex Sans KR (400, 500) | IBM Plex Mono (400, 600) |
| kissaten | Hahmlet (600, 800) | Noto Sans KR (400, 500, 700) | Noto Serif JP (500, 700) |

- 일본어가 나오는 곳(매장명, 회화집 문장)은 모든 테마에서 `Noto Serif JP` 또는 시스템 일본어 글꼴로 대체되도록 글꼴 목록 끝에 넣는다.
- Google Fonts `display=swap`을 쓴다.

### 3.3 권장 파일 구조

```
src/
  styles/
    tokens.base.css         # 테마 공통 토큰 (간격, 글자 크기, 반응형 기준)
    theme.roastery.css      # [data-theme="roastery"] 토큰
    theme.lab.css           # [data-theme="lab"] 토큰
    theme.kissaten.css      # [data-theme="kissaten"] 토큰
  components/
    IntensityMeter/         # 강도 표시: beans | cells | lights
    ScoreBadge/             # 종합 점수 표시
    RecordCard/             # 기록 카드: label | specimen | ticket
    HelpSheet/              # 용어 도움말: card | annotation | phrasebook
    CountryTabs/            # 전체/한국/일본 탭
    MapPin/                 # 지도 핀: bean | numbered | light
    Illustration/           # 테마별 선 그림 모음
  theme/
    ThemeProvider.tsx       # data-theme 적용, 저장, 동기화
```

---

## 4. 디자인 토큰

### 4.1 공통 토큰 (모든 테마 같음)

```css
:root {
  /* 간격 (4px 단위) */
  --cn-space-1: 4px;  --cn-space-2: 8px;  --cn-space-3: 12px; --cn-space-4: 16px;
  --cn-space-5: 20px; --cn-space-6: 24px; --cn-space-8: 32px; --cn-space-10: 40px;

  /* 글자 크기 */
  --cn-text-xs: 12px;  --cn-text-sm: 13px; --cn-text-md: 15px; --cn-text-lg: 17px;
  --cn-text-xl: 20px;  --cn-text-2xl: 24px; --cn-text-3xl: 28px; --cn-text-display: 40px;
  --cn-leading: 1.6;

  /* 터치 영역 */
  --cn-touch: 44px;

  /* 배치 */
  --cn-nav-width: 220px;        /* 데스크톱 왼쪽 메뉴 */
  --cn-page-pad-x: 40px;        /* 데스크톱 좌우 여백 (모바일 16px) */
  --cn-bottom-bar: 84px;        /* 모바일 하단 메뉴 높이 */
}
```

### 4.2 테마 토큰 이름

| 토큰 | 용도 |
|---|---|
| `--cn-bg` | 화면 바탕 |
| `--cn-bg-pattern` | 바탕 무늬 (없으면 `none`) |
| `--cn-surface` | 카드·패널 |
| `--cn-surface-2` | 입력창, 선택된 카드 |
| `--cn-ink` | 기본 글자·선 |
| `--cn-ink-muted` | 보조 글자 (4.5:1 이상 유지) |
| `--cn-line` | 점선, 구분선 |
| `--cn-accent` | 주 강조 (버튼, 선택) |
| `--cn-accent-text` | 강조색 글자 (작은 글자용, 대비 확보한 진한 색) |
| `--cn-chip` | 태그 칩 바탕 |
| `--cn-rating-on` / `--cn-rating-off` | 강도 표시 켜짐/꺼짐 |
| `--cn-kr` / `--cn-jp` | 한국 색 / 일본 색 |
| `--cn-help-bg` / `--cn-help-ink` / `--cn-help-accent` | 도움말 카드 바탕/글자/현재 단계 |
| `--cn-nav-bg` / `--cn-nav-ink` / `--cn-nav-active` | 메뉴 바탕/글자/현재 메뉴 |
| `--cn-font-display` / `--cn-font-body` / `--cn-font-accent` | 제목/본문/보조 글꼴 |
| `--cn-radius-sm` / `--cn-radius-md` / `--cn-radius-lg` / `--cn-radius-pill` | 모서리 |
| `--cn-border` | 테두리 두께 |
| `--cn-shadow-selected` | 선택된 카드 표시 |
| `--cn-tilt` | 도장·탭 기울기 |

### 4.3 A. 로스터리 크래프트 (`roastery`, 기본)

```css
[data-theme="roastery"] {
  --cn-bg: #E8D9BF;            /* 크래프트 */
  --cn-bg-pattern: none;
  --cn-surface: #F4EADA;       /* 라벨지 */
  --cn-surface-2: #FFF8EC;
  --cn-ink: #2A1C14;           /* 에스프레소 */
  --cn-ink-muted: #5A4334;
  --cn-line: #C9B18C;
  --cn-accent: #2A1C14;        /* 주 버튼은 에스프레소 바탕 */
  --cn-accent-text: #8A3E1E;   /* 손글씨, 날짜, 소제목 */
  --cn-chip: #E3C49B;          /* 캐러멜 */
  --cn-rating-on: #7A3A1E;     /* 다크 로스트 원두 */
  --cn-rating-half: #D9A27A;   /* 0.5점 */
  --cn-rating-off: #F4EADA;
  --cn-kr: #B5532A;            /* 로스트 */
  --cn-jp: #3E5A45;            /* 그린 라벨 */
  --cn-help-bg: #2A1C14;
  --cn-help-ink: #F4EADA;
  --cn-help-accent: #E3A574;   /* 앰버 */
  --cn-nav-bg: #2A1C14;
  --cn-nav-ink: #F3E6CF;
  --cn-nav-active: #F3E6CF;    /* 현재 메뉴는 밝은 칸 + 어두운 글자 */
  --cn-font-display: 'Gowun Batang', serif;
  --cn-font-body: 'Gowun Dodum', sans-serif;
  --cn-font-accent: 'Nanum Pen Script', cursive;
  --cn-radius-sm: 10px; --cn-radius-md: 14px; --cn-radius-lg: 18px; --cn-radius-pill: 999px;
  --cn-border: 2px;
  --cn-shadow-selected: 5px 5px 0 var(--cn-ink);
  --cn-tilt: 1deg;
}
```

**모양 규칙**
- 모든 카드와 버튼은 `2px` 에스프레소 테두리. 그림자는 쓰지 않고, **선택된 카드만** 오른쪽 아래로 5px 밀린 단색 그림자를 준다(살짝 떠오른 라벨 느낌).
- 국가 탭은 고무도장처럼 1~1.5도 기울인다(탭마다 방향을 번갈아).
- 손글씨 글꼴은 **한 줄 감상, 날짜 메모, 도움말 소제목**에만 쓴다. 숫자나 버튼에는 쓰지 않는다.
- 요약 칸은 "꼬리표(bag tag)" 모양: 왼쪽에 구멍 원, 오른쪽 모서리만 크게 둥글게.

### 4.4 B. 브루 랩 노트 (`lab`)

```css
[data-theme="lab"] {
  --cn-bg: #F5F3EC;
  --cn-bg-pattern: linear-gradient(#E4E1D6 1px, transparent 1px),
                   linear-gradient(90deg, #E4E1D6 1px, transparent 1px); /* 24px 모눈 */
  --cn-surface: #FFFFFF;
  --cn-surface-2: #EEF2FD;
  --cn-ink: #1D2B3A;           /* 잉크 네이비 */
  --cn-ink-muted: #4E5D6C;
  --cn-line: #C5CEDD;
  --cn-accent: #2F5BD3;        /* 코발트 */
  --cn-accent-text: #2F5BD3;
  --cn-chip: #EEF2FD;
  --cn-rating-on: #2F5BD3;
  --cn-rating-off: #FFFFFF;
  --cn-compare: #B36B0C;       /* "내 평균" 비교선 (진한 호박색) */
  --cn-kr: #2F5BD3;
  --cn-jp: #B36B0C;
  --cn-help-bg: #EEF2FD;
  --cn-help-ink: #1D2B3A;
  --cn-help-accent: #2F5BD3;
  --cn-nav-bg: #FFFFFF;
  --cn-nav-ink: #1D2B3A;
  --cn-nav-active: #1D2B3A;    /* 현재 메뉴는 네이비 칸 + 흰 글자 */
  --cn-font-display: 'IBM Plex Sans KR', sans-serif;
  --cn-font-body: 'IBM Plex Sans KR', sans-serif;
  --cn-font-accent: 'IBM Plex Mono', monospace;
  --cn-radius-sm: 0; --cn-radius-md: 0; --cn-radius-lg: 0; --cn-radius-pill: 999px;
  --cn-border: 1.5px;
  --cn-shadow-selected: 3px 3px 0 var(--cn-ink);
  --cn-tilt: 0deg;
}
```

**모양 규칙**
- 모서리는 0(직각). 원은 지도 핀, 도움말 버튼(?)에만.
- 대표 패널(상단 인사 영역)에만 6px 단색 그림자, 주 버튼에 3px 단색 그림자.
- 고정폭 글꼴은 **코드·숫자·라벨**에만 쓴다: 기록 번호(`KR-0042`), 좌표, 측정값, 메뉴 번호(`01`).
- 기록 번호 규칙: `매장 국가코드-네 자리 순번`(예: `KR-0042`, `JP-0041`). 순번은 나라와 상관없이 한 잔마다 매기는 사용자 전체 순번(`cn_drinks.seq`)이다.
- 모눈 무늬는 화면 바탕에만. 카드 안은 흰 바탕.

### 4.5 C. 킷사텐 패스포트 (`kissaten`)

```css
[data-theme="kissaten"] {
  --cn-bg: #17110E;            /* 밤 */
  --cn-bg-pattern: none;
  --cn-surface: #241B16;
  --cn-surface-2: #2E231C;
  --cn-surface-paper: #F1E4CC; /* 기차표, 회화집 카드 (밝은 종이) */
  --cn-paper-ink: #2A1E17;
  --cn-ink: #F1E4CC;
  --cn-ink-muted: #B9A68C;
  --cn-line: #3A2C22;
  --cn-accent: #E8A44A;        /* 금빛 */
  --cn-accent-text: #E8A44A;
  --cn-accent-light: #F6C47E;
  --cn-chip: transparent;      /* 칩은 테두리만 */
  --cn-rating-on: #F6C47E;     /* 불빛 + 빛 번짐 */
  --cn-rating-glow: 0 0 10px 2px rgba(232, 164, 74, .55);
  --cn-rating-off: transparent;
  --cn-kr: #F07A63;            /* 어두운 바탕 위 한국 (종이 위에서는 #A93F2B) */
  --cn-jp: #7FB3A3;            /* 어두운 바탕 위 일본 (종이 위에서는 #2F6B5A) */
  --cn-kr-paper: #A93F2B;      /* 종이 위 한국 (작은 글자 대비 4.5:1을 넘도록 시안 #B8452F보다 진하게) */
  --cn-jp-paper: #2F6B5A;      /* 종이 위 일본 */
  --cn-help-bg: #F1E4CC;
  --cn-help-ink: #2A1E17;
  --cn-help-accent: #8A4B1C;
  --cn-nav-bg: #0F0B09;
  --cn-nav-ink: #D9C8AE;
  --cn-nav-active: #E8A44A;    /* 현재 메뉴는 금색 테두리 */
  --cn-font-display: 'Hahmlet', serif;
  --cn-font-body: 'Noto Sans KR', sans-serif;
  --cn-font-accent: 'Noto Serif JP', serif;
  --cn-radius-sm: 4px; --cn-radius-md: 6px; --cn-radius-lg: 10px; --cn-radius-pill: 999px;
  --cn-border: 1px;
  --cn-shadow-selected: 0 0 0 2px var(--cn-accent);
  --cn-tilt: 10deg;            /* 점수 도장 기울기 */
}
```

**모양 규칙**
- 어두운 바탕 위에 **밝은 종이 카드**(기차표, 회화집)를 올려 대비를 만든다. 종이 위 글자는 `--cn-paper-ink`.
- 강도 불빛과 지도 핀에만 빛 번짐(glow)을 쓴다. 다른 곳에는 쓰지 않는다.
- 국가 색은 바탕에 따라 두 단계: 어두운 바탕용(밝은 색, `--cn-kr`·`--cn-jp`), 종이용(진한 색, `--cn-kr-paper`·`--cn-jp-paper`).
- 국가 탭은 "짐 꼬리표" 모양: 왼쪽 모서리는 작게, 오른쪽은 크게 둥글고, 왼쪽에 구멍 원.

### 4.6 국가 색 규칙 (세 테마 공통)

| | A | B | C (어두운 바탕 / 종이) |
|---|---|---|---|
| 한국 | `#B5532A` 로스트 | `#2F5BD3` 코발트 | `#F07A63` / `#A93F2B` |
| 일본 | `#3E5A45` 그린 | `#B36B0C` 호박 | `#7FB3A3` / `#2F6B5A` |

- 기록 카드의 색 띠·도장, 지도 핀 강조, 국가별 통계에 같은 색을 쓴다.
- 색만으로 구분하지 않는다. 항상 도시명이나 "한국/일본" 글자를 함께 둔다.

---

## 5. 화면 배치와 반응형

### 5.1 기준 폭

| 구간 | 폭 | 배치 |
|---|---|---|
| 모바일 | ~767px | 하단 메뉴 5칸(홈 · 지도 · ＋ · 용어 사전 · 내 취향), 가운데 ＋는 위로 튀어나온 큰 원형 버튼 |
| 태블릿 | 768~1023px | 왼쪽 메뉴가 위로 올라가 가로로 쌓이고, 본문은 한 줄 |
| 데스크톱 | 1024px~ | 왼쪽 메뉴(220px) + 본문. **본문은 최대 폭 제한 없이 화면을 넓게 사용** |

- 데스크톱 본문은 `flex-wrap`으로 배치해, 넓을 때는 나란히, 좁아지면 자연스럽게 세로로 쌓이게 한다.
  - 지도(`flex: 2 1 560px`) + 최근 기록(`flex: 1 1 320px`)
  - 용어 카드 목록(`flex: 3 1 520px`) + 용어 상세(`flex: 2 1 380px`)
- 카드 목록은 `grid-template-columns: repeat(auto-fill, minmax(172px, 1fr))`처럼 최소 폭만 정해, 화면이 넓을수록 열이 늘어나게 한다.

### 5.2 공통 화면 구조

| 화면 | 데스크톱 | 모바일 |
|---|---|---|
| 홈 | 인사 + 대표 그림 / 요약 4칸 / 지도 + 최근 기록 / 한 잔 상세 | 인사 / 지도 카드 / 최근 기록 |

- 요약 4칸은 세 테마 모두 **이번 달 방문 · 기록한 잔 · 한국·일본 · 자주 고른 향미**로 같다. (C 시안의 "한국 매장 / 일본 매장" 두 칸은 이 4항목으로 통일한다.)
- 데스크톱 왼쪽 메뉴에는 시안의 메뉴 아래에 "설정"을 둔다. 모바일은 홈 상단 메뉴에서 설정과 가 보고 싶은 카페로 들어간다.
- 시안에 없는 화면(로그인, 설정·테마 선택, 매장 찾기, 자세한 기록 입력, 매장 상세, 가 보고 싶은 카페, 전체 기록, 내 취향)은 이 문서의 토큰과 부품 규칙으로 만든다.
| 빠른 기록 | 모달 또는 오른쪽 패널 | 전체 화면 (하단 메뉴 없음) |
| 한 잔 상세 | 홈 아래쪽 패널 (기록 카드를 누르면 바뀜) | 별도 화면 + 도움말 시트 |
| 한일 지도 | 홈의 지도 패널 | 전체 화면 지도 + 선택 매장 카드 |
| 용어 사전 | 카드 목록 + 오른쪽 상세 | 목록 → 상세 화면 |

---

## 6. 부품 명세

모든 부품은 **같은 속성(props)** 을 받고, 테마에 따라 모양만 바뀐다.

### 6.1 강도 표시 `IntensityMeter`

| 속성 | 설명 |
|---|---|
| `value` | 1~5 (없으면 비어 있음) |
| `label` | 항목 이름 (예: 바디) |
| `levelText` | 현재 단계 설명 (예: 진한 차) |

| 테마 | 모양 |
|---|---|
| roastery | 원두 아이콘 5개. 켜짐은 `--cn-rating-on` 채움 + 밝은 가운데 홈, 꺼짐은 빈 원두 |
| lab | 5칸 막대. 켜짐 칸은 코발트 채움, 칸마다 1px 테두리. 오른쪽에 고정폭 숫자 |
| kissaten | 빛나는 점 5개. 켜짐은 금빛 + 빛 번짐, 꺼짐은 금색 테두리만 |

- 접근성: 전체를 `role="img"`로 묶고 `aria-label="바디 2단계, 진한 차"`처럼 읽어 준다.
- 행 오른쪽에 단계 설명 글자(`levelText`)를 항상 함께 둔다. 이 글자는 용어 사전의 단계 기준표와 **같은 데이터**에서 가져온다.
- 입력할 때는 아이콘(원두·칸·불빛)을 눌러 단계를 고른다(슬라이더 아님). `role="radiogroup"`으로 묶어 방향키로 바꾸고, 같은 단계를 다시 누르면 비운다(선택 입력).

### 6.2 종합 점수 `ScoreBadge`

| 테마 | 모양 |
|---|---|
| roastery | 제목 글꼴의 큰 숫자 + 원두 5개(0.5점은 밝은 캐러멜 원두). 입력 시 원두를 누르면 점수, 같은 원두를 다시 누르면 0.5점 낮아짐 |
| lab | 고정폭 숫자 `4.5 / 5` |
| kissaten | 이중 테두리 원형 도장, 10도 기울임, 안에 점수와 날짜 |

- 점수 아래 한 줄 평가어: 0.5~1.5 아쉬워요 / 2~2.5 그저 그래요 / 3 괜찮아요 / 3.5~4 좋았어요 / 4.5 최고예요 / 5 인생 커피!
- 저장값은 1~10 정수(별 0.5 단위 × 2).

### 6.3 기록 카드 `RecordCard`

| 공통 내용 | 매장명, 도시, 날짜, 음료·원두, 향미 태그 2개, 종합 점수, 빠른 기록만 있으면 "보완 필요" 배지 |
|---|---|

| 테마 | 모양 |
|---|---|
| roastery | 왼쪽 14px 국가 색 띠, 날짜는 -3도 기울인 작은 도장, 매장명은 제목 글꼴 |
| lab | 왼쪽에 64px 미니 레이더 차트, 위에 기록 번호·날짜·도시를 고정폭으로 |
| kissaten | 밝은 종이 기차표. 위에 "도시 · 동네 → 추출 방식" 노선 표기, 오른쪽 점선 절취선과 위아래 반원 홈, 오른쪽 칸에 국가 색 점수 도장 |

- 선택 상태: `--cn-shadow-selected` + 위로 3px 이동(roastery, lab), 금색 테두리(kissaten).

### 6.4 용어 도움말 `HelpSheet`

| 공통 내용 | 용어(한국어 + 영어 · 일본어), 한 줄 뜻, 이렇게 느껴 보세요, 1~5단계 기준(현재 단계 강조), 헷갈리기 쉬운 점, 관련 용어, (있으면) 일본 카페 문장, (있으면) 내 기록에서는 |
|---|---|

| 테마 | 모양 |
|---|---|
| roastery | 에스프레소색 카드, "이렇게 느껴 보세요"는 앰버색 손글씨. 바디는 우유 농도가 다른 컵 그림 5개 |
| lab | 연한 코발트 주석 상자, "정의 / 측정법" 굵은 머리말. 바디는 점도가 다른 시험관 5개 |
| kissaten | 밝은 종이 "커피 회화집" 카드, 하단에 일본어 문장과 한글 발음 |

- 데스크톱: 평가 항목 옆 영역에 펼침(화면 이동 없음).
- 모바일: 하단에서 올라오는 시트. 뒤 화면은 반투명하게 어둡게, 하단 메뉴는 가리지 않는다. 어두운 막을 누르거나 ✕를 누르면 닫힌다.
- 현재 단계는 `--cn-help-accent`로 칸을 채워 강조한다.

### 6.5 국가 탭 `CountryTabs`

- 항목: 전체 / 한국 / 일본. 한국·일본 탭에는 지도 서비스 이름(카카오맵 / 구글 지도)을 작게 붙인다.
- `role="tablist"`, 각 탭 `role="tab"` + `aria-selected`.
- 모양: roastery 기울어진 도장, lab 붙어 있는 세그먼트 버튼, kissaten 짐 꼬리표.

### 6.6 지도 `CoffeeMap`과 핀 `MapPin`

| 테마 | 땅 | 바다 | 핀 | 여정선 |
|---|---|---|---|---|
| roastery | `#D8B98C` + 에스프레소 선 | 밝은 크래프트 + 점선 격자, 나침반 | 원두 모양 핀 + 어두운 이름표 | 로스트색 굵은 점선 |
| lab | `#DCE5FA` + 네이비 선 | 연한 청색 + 모눈 | 번호 원(01, 02…) + 기록 번호 이름표, 선택 매장 좌표 판독 상자 | 없음(십자 기준선) |
| kissaten | `#2E231C` 어두운 땅 | 밤하늘색 + 작은 별 | 빛나는 점 | 금색 점선 항로(대한해협 횡단) |

- 탭에 따라 실제 지도 서비스가 바뀐다: 한국 = 카카오맵, 일본 = 구글 지도, 전체 = 구글 지도(PRD 7장).
- 실제 지도 위에서도 테마를 유지하려면: 지도 타일의 기본 스타일은 서비스가 정한 대로 두고, **핀·이름표·여정선·선택 카드만 테마 부품**으로 그린다. 구글 지도는 테마별 지도 스타일(Map ID)을 따로 만들어 바탕색만 맞춘다. 카카오맵은 타일 색을 바꿀 수 없으므로 핀과 카드로 테마를 표현한다.
- 가 보고 싶은 곳 핀: 같은 모양의 **속이 빈 점선 핀**.
- 선택된 매장 카드에는 "카카오맵에서 열기 / 구글 지도에서 열기" 버튼을 국가에 맞게 하나만 둔다.

### 6.7 버튼과 칩

| 종류 | 규칙 |
|---|---|
| 주 버튼 | 높이 48px 이상. roastery 에스프레소 바탕 둥근 알약, lab 코발트 직각 + 3px 그림자, kissaten 금색 바탕 |
| 보조 버튼 | 같은 크기, 테두리만 |
| 도움말 버튼(ⓘ) | 32px 원(터치 영역은 44px 확보). 열린 상태는 색 반전. roastery `i`, lab `?`, kissaten `i` |
| 향미 칩 | "큰 범주 · 세부" 형식(예: 꽃 · 자스민). 범주별 연한 바탕색 |
| 보완 필요 배지 | 강조색 바탕 + 밝은 글자, 작은 알약 |

### 6.8 하단 메뉴와 새 기록 버튼 (모바일)

- 5칸: 홈 · 지도 · ＋(새 기록) · 용어 사전 · 내 취향.
- 가운데 버튼은 66px 원, 위로 34px 튀어나오게. 아이콘은 테마별 도구: roastery 드리퍼, lab 비커, kissaten 도장.
- 현재 메뉴는 강조색 글자 + `aria-current="page"`.

---

## 7. 일러스트와 아이콘

### 7.1 테마별 일러스트 세트

| 테마 | 세트 | 그리는 방식 |
|---|---|---|
| roastery | 구스넥 주전자, V60·서버, 핸드 그라인더, 에스프레소 잔, 원두 봉투, 원두 | 2.4px 둥근 끝 에스프레소 선 + 캐러멜·라벨지 면, 김은 로스트색 곡선 |
| lab | 케멕스, 주전자, 저울(타이머), 비커 | 1.6px 네이비 선, 치수선과 고정폭 수치(93°C, 1:15, 02:30) |
| kissaten | 금박 문장(드리퍼 + 원두 + 별), 커피 여권 표지 | 1.6px 금색 선, 원형 테두리와 점선 원 |

- 모두 인라인 SVG로 만들고 `currentColor`와 CSS 변수를 써서 테마 색을 따른다.
- 장식 그림은 `aria-hidden="true"`, 정보가 있는 그림은 `role="img"` + `aria-label`.
- 쓰는 곳: 홈 인사 영역, 빈 화면(기록이 없을 때), 온보딩, 기록 저장 완료 화면, 용어 사전 시음 가이드.

### 7.2 아이콘

- 24px 격자, 1.8px 선, 둥근 끝, 채움 없음.
- 메뉴 아이콘: 홈(집), 지도(접힌 지도), 용어 사전(책), 내 취향(육면체), 가 보고 싶은 곳(북마크/＋원).
- 이모지는 쓰지 않는다.

---

## 8. 접근성

| 항목 | 기준 |
|---|---|
| 글자 대비 | 본문·작은 글자 4.5:1 이상, 24px 이상 큰 글자 3:1 이상. C 테마의 보조 글자(`#B9A68C`)는 어두운 바탕에서만 쓴다 |
| 터치 영역 | 모든 버튼·탭·핀 44×44px 이상 |
| 색에만 의존하지 않기 | 국가 색 + 도시명, 강도 개수 + 단계 설명 글자, 선택 상태 + 그림자/테두리 |
| 키보드 | 기록 카드, 지도 핀, 용어 카드는 모두 실제 `<button>`. 탭은 방향키로 이동 |
| 화면 낭독 | 도움말 시트는 `aria-label="바디 도움말"`, 열릴 때 제목으로 초점 이동, 닫으면 원래 ⓘ로 복귀 |
| 움직임 줄이기 | `prefers-reduced-motion: reduce`일 때 카드 떠오름, 탭 전환 확대, 시트 슬라이드를 끄고 바로 표시 |
| 기울어진 요소 | 도장·탭의 기울기는 장식일 뿐, 글자 크기는 줄이지 않는다 |

---

## 9. 움직임

| 상황 | 움직임 |
|---|---|
| 카드 선택 | 150ms, 그림자와 위치 이동 |
| 지도 탭 전환 | 300ms 확대/이동(나라로 줌) |
| 도움말 시트 | 250ms 아래에서 위로 |
| 점수 원두 입력 | 누른 원두가 120ms 살짝 커졌다 돌아옴 |
| 기록 저장 완료 | roastery: 라벨이 붙는 듯 살짝 기울었다 펴짐, lab: 체크 표시 그리기, kissaten: 도장 찍힘 |

모두 `prefers-reduced-motion`을 따른다.

---

## 10. 테마 선택 화면 (설정)

- 설정 > 테마: 세 테마를 **실제 기록 카드 미리보기**로 보여 주고 고르게 한다.
- 고르는 즉시 `data-theme`이 바뀌어 화면 전체에 적용된다(새로고침 없음).
- 테마 이름과 한 줄 설명:
  - 로스터리 크래프트: 원두와 도구를 그린 따뜻한 크래프트지 (기본)
  - 브루 랩 노트: 맛을 실험처럼 기록하는 연구 노트
  - 킷사텐 패스포트: 한일 카페 여정을 담은 밤의 여권

---

## 11. 구현 체크리스트

- [ ] `tokens.base.css`와 테마 3개 CSS 파일 작성 (4장 값 그대로)
- [ ] `ThemeProvider`: `data-theme` 적용, `localStorage` + `cn_settings` 저장
- [ ] 첫 화면 깜빡임 방지 스크립트
- [ ] 테마별 글꼴 지연 로딩
- [ ] `IntensityMeter`, `ScoreBadge`, `RecordCard`, `HelpSheet`, `CountryTabs`, `MapPin` 테마 변형
- [ ] 일러스트 SVG 부품 (currentColor / CSS 변수)
- [ ] 구글 지도 테마별 Map ID 3개
- [ ] 세 테마 모두 대비 검사 (자동 검사 도구 + 실제 기기)
- [ ] `prefers-reduced-motion` 대응
- [ ] 설정 > 테마 선택 화면

---

## 12. 시안 파일

`design/` 폴더의 HTML 파일로 각 테마를 확인할 수 있습니다. `index.html`에서 모든 화면을 미리 보고 열 수 있습니다.

| 파일 | 내용 |
|---|---|
| `A-roastery-desktop.html` · `B-lab-desktop.html` · `C-kissaten-desktop.html` | 테마별 홈 (데스크톱) |
| `A-roastery-mobile-home.html` · `B-lab-mobile-home.html` · `C-kissaten-mobile-home.html` | 모바일 홈 |
| `*-mobile-quick.html` | 모바일 빠른 기록 (A · B · C) |
| `A-roastery-mobile-detail.html` · `B-lab-mobile-detail.html` · `C-kissaten-mobile-detail.html` | 모바일 한 잔 상세 + 도움말 시트 |
| `*-mobile-map.html` | 모바일 한일 지도 (A · B · C) |
| `A-glossary-*.html` · `B-glossary-*.html` · `C-glossary-*.html` | 용어 사전 데스크톱 · 모바일 (C는 "커피 회화집"이라는 이름으로 표시) |
| `A-roastery-style-guide.html` | A 스타일 가이드 |

세 테마 모두 모바일 화면은 서로 연결된 클릭 프로토타입입니다. 홈에서 새 기록 버튼 → 빠른 기록, 기록 카드 → 한 잔 상세, 하단 지도 → 한일 지도, 하단 용어 사전 → 용어 사전으로 이동합니다.

### 12.1 테마별 메뉴 이름

화면 구조는 같지만, 하단 메뉴 이름은 테마의 세계관에 맞춰 바꿉니다. 기능과 순서는 같습니다.

| 순서 | A 로스터리 크래프트 | B 브루 랩 노트 | C 킷사텐 패스포트 |
|---|---|---|---|
| 1 | 홈 | 기록 | 여권 |
| 2 | 지도 | 지도 | 지도 |
| 3 | 새 기록 (드리퍼) | 새 기록 (비커) | 새 기록 (도장) |
| 4 | 용어 사전 | 용어 사전 | 회화집 |
| 5 | 내 취향 | 분석 | 취향 |

화면 낭독기에는 테마와 관계없이 같은 이름(예: "용어 사전")이 들리도록 `aria-label`을 공통으로 두는 것을 권합니다.
