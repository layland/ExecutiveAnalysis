# 스타트업 경영진 분석 대시보드 파이프라인 설계

## 1. 목표

회사명을 입력하면 해당 스타트업 또는 업체의 경영진, 리더십, 어드바이저, 투자자를 구분해서 수집·분석하는 대시보드를 구현한다.

LLM은 직접 검색자가 아니라, 수집된 출처를 기반으로 다음 작업만 수행한다.

* 인물 후보 추출
* 역할 분류
* 출처 기반 요약
* 불확실성 판단
* 확인 필요 사항 정리

## 2. 핵심 원칙

* 무료 API와 공개 웹페이지만 사용한다.
* LLM은 Gemini API만 사용한다.
* 공식 홈페이지에 경영진 정보가 없을 수 있으므로 외부 출처 fallback을 반드시 둔다.
* 경영진, 리더십, 어드바이저, 투자자를 분리한다.
* 출처가 부족하면 과장하지 말고 “확인 필요”로 표시한다.
* 모든 결과에는 출처 URL을 표시한다.
* LinkedIn, Crunchbase 등 로그인/차단 사이트는 직접 크롤링하지 않는다.
* 기사 전문을 저장하지 않고 메타데이터와 요약만 저장한다.

---

# 3. 전체 파이프라인

```text
[회사명 입력]
      ↓
[회사 식별]
      ↓
[공식 도메인 확인]
      ↓
[공식 홈페이지 크롤링]
      ↓
[Gemini로 인물 후보 추출]
      ↓
[역할 분류]
      ↓
[공식 출처에 경영진 없으면 fallback 실행]
      ↓
[외부 기사/투자 발표/인터뷰 검색]
      ↓
[외부 출처에서 Founder/CEO 후보 재추출]
      ↓
[동명이 회사/동명이인 필터링]
      ↓
[출처 등급화]
      ↓
[출처 등급 및 검증 등급 적용]
      ↓
[Gemini로 보수적 요약]
      ↓
[대시보드 표시]
```

---

# 4. 입력값

사용자 입력값은 아래와 같이 구성한다.

```ts
type AnalyzeInput = {
  companyName: string;
  officialUrl?: string;
  disambiguationKeywords?: string[];
  manualSourceUrls?: string[];
  analysisMode?: "source_based" | "quick_llm" | "compare";
};
```

## 입력 필드 설명

### companyName

필수값이다.

예:

```text
Backbone
Rosebud AI
Black Forest Labs
Appcharge
```

### officialUrl

선택값이다.
사용자가 공식 홈페이지를 알고 있으면 직접 입력한다.

예:

```text
https://playbackbone.com
https://rosebud.ai
```

### disambiguationKeywords

동명이 회사 또는 일반명사 회사명을 구분하기 위한 키워드다.

예:

```text
Backbone One
game controller
mobile gaming controller
playbackbone.com
```

### manualSourceUrls

자동 수집에서 누락된 외부 출처를 사용자가 직접 추가한다.

예:

```text
Forbes 기사 URL
TechCrunch 기사 URL
투자사 블로그 URL
Medium 인터뷰 URL
파트너사 사례 URL
```

### analysisMode

분석 모드다.

```text
source_based: 출처 기반 분석
quick_llm: 빠른 LLM 초안
compare: 빠른 LLM 분석과 출처 기반 분석 비교
```

MVP 기본값은 `source_based`로 한다.

---

# 5. 단계별 설계

## Step 1. 회사 식별

### 목적

동명이 회사 또는 일반명사 회사명을 구분한다.

### 처리

* 회사명 정규화
* 공식 URL이 있으면 우선 사용
* 공식 URL이 없으면 Wikidata, GDELT, 사용자가 입력한 키워드를 통해 후보 도메인을 찾는다.
* 회사명과 도메인명이 다를 수 있으므로 공식 URL 수동 입력 기능을 유지한다.

### 출력

```ts
type CompanyIdentity = {
  companyName: string;
  normalizedName: string;
  officialUrl?: string;
  domain?: string;
  productKeywords: string[];
  description?: string;
  identityStatus: "confirmed" | "likely" | "unclear";
  identityWarnings: string[];
};
```

### 예시

```json
{
  "companyName": "Backbone",
  "normalizedName": "backbone",
  "officialUrl": "https://playbackbone.com",
  "domain": "playbackbone.com",
  "productKeywords": ["Backbone One", "game controller", "mobile gaming controller"],
  "identityStatus": "likely",
  "identityWarnings": ["회사명이 일반명사이므로 제품명/도메인 키워드와 함께 검증 필요"]
}
```

---

## Step 2. 공식 홈페이지 크롤링

### 목적

공식 홈페이지에서 회사 설명, 제품명, 팀/리더십 정보를 수집한다.

### 탐색 경로

```text
/
 /about
 /about-us
 /company
 /team
 /leadership
 /people
 /founders
 /careers
 /press
 /news
 /blog
```

### 처리 규칙

* 서버 함수에서 fetch한다.
* script, style, nav, footer, header 제거
* 텍스트만 추출
* 페이지당 20,000자 제한
* 회사당 최대 10페이지
* 실패해도 전체 분석 중단하지 않음

### 출력

```ts
type CrawledPage = {
  url: string;
  title?: string;
  text: string;
  sourceType: "official_site";
  fetchStatus: "success" | "failed";
  errorMessage?: string;
};
```

---

## Step 3. 공식 출처 기반 인물 후보 추출

### 목적

공식 홈페이지 텍스트에서 경영진, 리더십, 어드바이저, 투자자를 추출한다.

### Gemini 입력

* 회사명
* 공식 URL
* 페이지 URL
* 페이지 본문 텍스트

### Gemini 출력

```ts
type PersonCandidate = {
  name: string;
  title: string;
  personType: "executive" | "leadership" | "advisor" | "investor" | "unknown";
  currentOrPast: "current" | "past" | "unclear";
  evidence: string;
  sourceUrl: string;
  sourceType: "official_site";
  confidenceLabel?: "confirmed" | "likely" | "unclear";
};
```

### 역할 분류 기준

```text
executive:
- Founder
- Co-founder
- CEO
- CTO
- COO
- CFO
- President

leadership:
- VP
- Head of
- General Manager
- Product Lead
- Engineering Lead

advisor:
- Advisor
- Board Member
- Scientific Advisor

investor:
- Angel Investor
- Investor
- Backer
- VC
- Venture Partner

unknown:
- 역할 불명확
```

### 중요 규칙

* Angel Investor는 경영진으로 분류하지 않는다.
* Advisor와 Board Member도 경영진과 분리한다.
* 공식 홈페이지에 이름만 있고 역할 설명이 부족하면 `confidenceLabel`을 `unclear`로 표시한다.

---

## Step 4. 공식 출처 결과 평가

### 목적

공식 홈페이지에서 충분한 경영진 정보를 찾았는지 판단한다.

### 조건

```ts
const hasOfficialExecutive =
  candidates.some(
    p =>
      p.sourceType === "official_site" &&
      p.personType === "executive" &&
      p.currentOrPast !== "past" &&
      Boolean(p.evidence)
  );
```

### 분기

```text
공식 출처에서 executive 1명 이상 확인
→ 외부 검증 검색 실행

공식 출처에서 executive 0명
→ fallbackExecutiveSearch 실행
```

---

## Step 5. 외부 출처 fallback 검색

### 목적

공식 홈페이지에 경영진 정보가 없는 회사의 Founder/CEO를 외부 출처에서 찾는다.

### 사용 소스

* GDELT DOC API
* RSS
* Sitemap
* 사용자가 직접 입력한 manualSourceUrls
* 공개 접근 가능한 기사/블로그/투자사 페이지

### 기본 검색 쿼리

```text
"{{companyName}}" founder
"{{companyName}}" CEO
"{{companyName}}" "founder and CEO"
"{{companyName}}" co-founder
"{{companyName}}" raises CEO
"{{companyName}}" funding founder
"{{companyName}}" Series A founder
"{{companyName}}" interview CEO
```

### 회사 식별 키워드 포함 쿼리

```text
"{{companyName}}" "{{keyword}}" founder
"{{companyName}}" "{{keyword}}" CEO
"{{companyName}}" "{{keyword}}" funding
"{{companyName}}" "{{keyword}}" interview
```

예:

```text
"Backbone" "Backbone One" founder
"Backbone" "game controller" CEO
"Backbone" "playbackbone.com" founder
```

### 출력

```ts
type ExternalSource = {
  title: string;
  url: string;
  sourceName?: string;
  sourceDomain: string;
  publishedDate?: string;
  snippet?: string;
  sourceType:
    | "funding_article"
    | "interview_article"
    | "partner_case_study"
    | "database_profile"
    | "news_article"
    | "manual_url"
    | "unknown";
  matchedKeywords: string[];
};
```

---

## Step 6. 외부 출처 본문 추출

### 목적

GDELT 결과나 수동 URL에서 가져온 외부 페이지를 분석 가능한 텍스트로 변환한다.

### 처리

* URL fetch
* HTML 정리
* title, meta description 추출
* 본문 텍스트 추출
* 페이지당 20,000자 제한
* 실패 시 실패 사유 저장
* 로그인 필요 페이지는 건너뜀

### 저장 금지

* 기사 전문 원문 전체 저장 금지
* 분석용 임시 텍스트만 사용
* DB 또는 localStorage에는 URL, 제목, 날짜, 요약, 일부 스니펫만 저장

---

## Step 7. 외부 출처 기반 인물 후보 추출

### 목적

기사, 인터뷰, 투자 발표 등에서 Founder/CEO 후보를 추출한다.

### Gemini 또는 규칙 기반 패턴

탐지 패턴:

```text
founder of {{companyName}}
CEO of {{companyName}}
founder and CEO
co-founder and CEO
{{personName}}, CEO
{{personName}}, founder
{{personName}}, co-founder
said {{personName}}, CEO
according to {{personName}}, founder
```

### 출력

```ts
type ExternalPersonEvidence = {
  name: string;
  title: string;
  personType: "executive" | "leadership" | "advisor" | "investor" | "unknown";
  evidence: string;
  sourceUrl: string;
  sourceType: ExternalSource["sourceType"];
  confidenceLabel?: "confirmed" | "likely" | "unclear";
};
```

---

## Step 8. 후보 병합 및 중복 제거

### 목적

공식 출처와 외부 출처에서 나온 인물을 하나로 병합한다.

### 병합 기준

* 이름 정규화
* 같은 회사명과 함께 등장하는지
* 동일/유사 직책인지
* 출처 URL 중복 제거
* current/past 충돌 확인

### 출력

```ts
type PersonProfile = {
  name: string;
  titles: string[];
  primaryTitle: string;
  personType: "executive" | "leadership" | "advisor" | "investor" | "unknown";
  currentOrPast: "current" | "past" | "unclear";
  evidences: PersonEvidence[];
  sourceUrls: string[];
  sourceTypes: string[];
  conflictWarnings: string[];
};
```

---

## Step 9. 후보 승격 규칙

### 목적

외부 출처만 있는 인물을 경영진으로 볼 수 있는지 판단한다.

### 규칙

```text
공식 출처에서 Founder/CEO 확인
→ executive로 확정 가능

외부 출처 2개 이상에서 동일 인물 + Founder/CEO 확인
→ executive 후보로 승격

외부 출처 1개에서만 확인
→ candidate_only 또는 확인 필요

Advisor/Investor는 executive로 승격하지 않음

회사명이 일반명사인데 식별 키워드가 부족함
→ 검증 등급을 한 단계 낮추고 확인 필요 경고를 표시

공식 출처가 없고 외부 출처만 있음
→ 검증 등급 D를 기본값으로 사용

Investor는 executive로 승격하지 않음
Advisor는 executive로 승격하지 않음
```

---

## Step 10. 출처 등급화

### 목적

출처의 품질을 등급으로 분류한다.

```ts
type SourceGrade =
  | "official"
  | "external_verified"
  | "database"
  | "news_search"
  | "manual"
  | "low_confidence";
```

### 분류 기준

```text
official:
- 회사 공식 홈페이지
- 공식 블로그
- 공식 보도자료

external_verified:
- TechCrunch
- Forbes
- BusinessWire
- PRNewswire
- 투자사 블로그
- 파트너사 사례
- 인터뷰 기사

database:
- Wikidata
- OpenCorporates
- Product Hunt
- GitHub
- App Store
- Play Store

news_search:
- GDELT
- RSS
- 일반 뉴스 기사

manual:
- 사용자가 직접 추가한 URL

low_confidence:
- 출처 불명확
- 스니펫만 있음
- 회사명/인물명 매칭이 약함
```

---

## Step 11. 검증 등급 적용

### 목적

출처 조합과 역할 분류의 명확성을 바탕으로 검증 상태를 대시보드에 표시한다.

### 검증 등급

```text
A: 공식 출처 + 외부 출처 2개 이상
B: 공식 출처 + 외부 출처 1개
C: 공식 출처만 있음
D: 외부 출처만 있음
E: 이름은 있으나 역할 불명확
```

### 확인 필요 경고

```text
회사명이 일반명사인데 식별 키워드가 부족함
동명이 회사 가능성이 있음
동명이인 가능성이 있음
과거 직책만 확인됨
출처가 1개뿐임
공식 출처가 없음
정보 충돌이 있음
Advisor/Investor를 executive로 오해할 가능성이 있음
```

---

## Step 12. Gemini 요약

### 목적

수집·검증된 출처만 기반으로 경영진 분석 요약을 작성한다.

### 프롬프트 핵심 규칙

* 출처에 없는 내용은 쓰지 않는다.
* 공식 출처가 없으면 “외부 출처 기반”이라고 명시한다.
* 투자자/어드바이저는 경영진처럼 표현하지 않는다.
* 투자자 이름만으로 기술력/성장성을 강하게 평가하지 않는다.
* “강력한 신호”, “검증됨”, “큰 영향 기대” 같은 과장 표현을 피한다.
* 사실, 해석, 확인 필요를 분리한다.
* 한국어로 작성한다.
* JSON만 반환한다.

### 출력

```ts
type PersonAnalysis = {
  name: string;
  primaryTitle: string;
  personType: "executive" | "leadership" | "advisor" | "investor" | "unknown";
  verificationGrade: "A" | "B" | "C" | "D" | "E";
  confirmedFacts: string[];
  interpretation: string[];
  risksOrUnknowns: string[];
  sourceUrls: string[];
};
```

---

# 6. 최종 결과 데이터 구조

```ts
type CompanyAnalysisResult = {
  company: CompanyIdentity;
  analysisMode: "source_based" | "quick_llm" | "compare";
  sourceSummary: {
    officialSourceCount: number;
    externalSourceCount: number;
    manualSourceCount: number;
    failedSourceCount: number;
  };
  executives: PersonAnalysis[];
  leadership: PersonAnalysis[];
  advisors: PersonAnalysis[];
  investors: PersonAnalysis[];
  unknownPeople: PersonAnalysis[];
  companySummary: {
    oneLineSummary: string;
    managementStrengths: string[];
    potentialRisks: string[];
    questionsToVerify: string[];
  };
  articles: ExternalSource[];
  warnings: string[];
  createdAt: string;
};
```

---

# 7. UI 구성

## 7.1 검색 영역

필드:

* 회사명
* 공식 홈페이지 URL
* 회사 식별 키워드
* 추가 출처 URL
* 분석 모드

버튼:

* 출처 기반 분석
* 빠른 LLM 초안
* 캐시 무시하고 새로 분석

## 7.2 회사 식별 카드

표시:

* 회사명
* 공식 도메인
* 제품/산업 키워드
* 회사 식별 상태
* 동명이 회사 가능성 경고

## 7.3 출처 현황 카드

표시:

* 공식 출처 수
* 외부 출처 수
* 수동 출처 수
* 실패한 출처 수
* 외부 출처 부족 경고

## 7.4 인물 섹션

섹션을 분리한다.

```text
경영진
리더십
어드바이저
투자자
확인 필요 인물
```

각 카드 표시:

* 이름
* 직책
* 역할 분류
* 검증 등급
* 확인된 사실
* 해석
* 리스크/확인 필요
* 출처 URL

## 7.5 기사/출처 테이블

컬럼:

* 날짜
* 출처 타입
* 매체/도메인
* 제목
* 관련 인물
* URL

## 7.6 다운로드

* JSON 다운로드
* CSV 다운로드

---

# 8. API 설계

## POST /api/analyze

### Request

```json
{
  "companyName": "Backbone",
  "officialUrl": "https://playbackbone.com",
  "disambiguationKeywords": [
    "Backbone One",
    "mobile gaming controller",
    "game controller"
  ],
  "manualSourceUrls": [],
  "analysisMode": "source_based"
}
```

### Response

```json
{
  "company": {},
  "sourceSummary": {},
  "executives": [],
  "leadership": [],
  "advisors": [],
  "investors": [],
  "unknownPeople": [],
  "companySummary": {},
  "articles": [],
  "warnings": [],
  "createdAt": ""
}
```

---

# 9. 구현 파일 구조

```text
startup-exec-dashboard/
  src/
    types.ts
    App.tsx
    components/
      SearchForm.tsx
      CompanyIdentityCard.tsx
      SourceSummaryCard.tsx
      PersonSection.tsx
      PersonCard.tsx
      SourceTable.tsx
      DownloadButtons.tsx
  functions/
    api/
      analyze.ts
      health.ts
    lib/
      companyIdentity.ts
      crawler.ts
      gdelt.ts
      wikidata.ts
      sourceClassifier.ts
      personExtractor.ts
      personMerger.ts
      verification.ts
      gemini.ts
      prompts.ts
      normalize.ts
      parser.ts
```

---

# 10. 구현 순서

## Sprint 1. 타입과 기본 UI

* types.ts 정의
* SearchForm 구현
* 결과 카드 레이아웃 구현
* mock 데이터로 화면 확인

## Sprint 2. 공식 홈페이지 크롤링

* officialUrl 기반 페이지 탐색
* HTML 본문 추출
* title/meta description 추출
* 실패 처리

## Sprint 3. Gemini 인물 후보 추출

* 공식 페이지 텍스트 기반 후보 추출
* JSON 파싱
* 역할 분류

## Sprint 4. GDELT 외부 출처 검색

* 다중 쿼리 생성
* 회사명 + founder/CEO/funding/interview 검색
* 식별 키워드 조합 검색
* URL 중복 제거

## Sprint 5. Fallback 경영진 탐색

* 공식 출처에 executive가 없으면 fallback 실행
* 외부 기사에서 Founder/CEO 후보 추출
* 후보 승격 규칙 적용

## Sprint 6. 출처 등급과 검증 등급

* sourceType 분류
* SourceGrade 분류
* verificationGrade 산정

## Sprint 7. Gemini 요약

* 인물별 요약
* 회사 종합 요약
* 과장 표현 방지 프롬프트 적용

## Sprint 8. 수동 출처 URL 추가

* 입력 UI 추가
* 서버에서 수동 URL fetch
* 분석 출처에 포함

## Sprint 9. 캐시와 다운로드

* localStorage 7일 캐시
* JSON 다운로드
* CSV 다운로드

## Sprint 10. Cloudflare Pages 배포

* wrangler 설정
* 환경변수 설정
* Cloudflare Pages Functions 확인

---

# 11. Codex 작업 지시

아래 조건을 반드시 지켜라.

* 전체 프로젝트를 한 번에 재작성하지 마라.
* Sprint 단위로 구현하라.
* 관련 파일만 수정하라.
* 전체 코드 출력 대신 unified diff를 우선 사용하라.
* Gemini API Key는 클라이언트에 노출하지 마라.
* Gemini 호출은 Cloudflare Pages Functions 안에서만 수행하라.
* GDELT, Wikidata, 공개 웹페이지만 사용하라.
* LinkedIn, Crunchbase, 로그인 필요 페이지는 직접 크롤링하지 마라.
* 출처가 부족하면 분석을 과장하지 마라.
* 모든 결과에 출처 URL을 포함하라.
