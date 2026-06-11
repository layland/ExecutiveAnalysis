# Startup Executive Intelligence

React, Vite, TypeScript, Tailwind CSS, Cloudflare Pages Functions, Gemini API, GDELT, Wikidata로 만든 스타트업 경영진 분석 대시보드 MVP입니다.

## 실행 방법

```bash
npm install
copy .dev.vars.example .dev.vars
npm run dev
```

`.dev.vars`에 실제 Gemini 키를 넣습니다.

```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
```

로컬 전체 앱은 `http://127.0.0.1:8788`에서 실행됩니다. 프론트엔드만 빠르게 확인하려면 `npm run vite:dev`를 사용할 수 있지만, 이 경우 Pages Functions API는 같이 실행되지 않습니다.

## Cloudflare Pages 배포

1. Cloudflare Pages에서 이 저장소를 연결합니다.
2. Build command는 `npm run build`로 설정합니다.
3. Build output directory는 `dist`로 설정합니다.
4. Functions 디렉터리는 기본값 `functions`를 사용합니다.
5. 프로젝트 환경변수에 `GEMINI_API_KEY`, `GEMINI_MODEL`을 등록합니다.

CLI 배포를 사용할 경우:

```bash
npm run deploy
```

## 환경변수

- `GEMINI_API_KEY`: 필수. 서버 함수에서만 사용되며 클라이언트 번들에 포함되지 않습니다.
- `GEMINI_MODEL`: 선택. 기본값은 `gemini-1.5-flash`입니다.

## 주요 파일

- `src/App.tsx`: 대시보드 상태, localStorage 캐시, 분석 요청 흐름
- `src/components/*`: 검색 폼, 회사 요약, 경영진 카드, 기사 테이블, 다운로드 UI
- `src/lib/download.ts`: JSON/CSV 다운로드와 CSV BOM 처리
- `functions/api/analyze.ts`: 전체 분석 파이프라인
- `functions/lib/gemini.ts`: Gemini 호출, JSON 파싱, 429/503 지수 백오프
- `functions/lib/gdelt.ts`: GDELT DOC API 기사 메타데이터 정규화
- `functions/lib/wikidata.ts`: Wikidata 공식 웹사이트 후보 조회
- `functions/lib/crawler.ts`: 공식 사이트 공개 HTML 본문 추출
- `functions/lib/confidence.ts`: 경영진별 신뢰도 점수 계산

## 테스트용 회사명

- Rosebud AI
- OpenAI
- Anthropic
- Perplexity AI

공식 URL을 함께 입력하면 정확도가 높습니다.

## 알려진 한계

- 공식 홈페이지가 JavaScript 렌더링에 의존하면 서버 fetch만으로 본문을 충분히 얻지 못할 수 있습니다.
- GDELT는 기사 전문이 아니라 공개 메타데이터 중심으로만 사용합니다.
- 동명이인 판단은 기사 메타데이터 기반의 보수적 휴리스틱입니다.
- 로그인, LinkedIn, Crunchbase, 유료 사이트 우회 크롤링은 하지 않습니다.
