# 매물 추천 채팅 (프론트) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 지도 화면의 "말로 찾기" 버튼으로 채팅 화면을 열고, 말로 조건을 보내면 백엔드 에이전트가 준 단지·경매 추천 카드를 보여 주며, 카드를 누르면 지도에서 그 단지·경매로 이동한다.

**Architecture:** `src/api/agent.ts`에 타입·샘플 응답을 두고 `Repository.chatAgent()`가 `POST /agent/chat`을 부른다. `src/state/agent.ts`의 `useAgentChat` 훅이 대화 목록·`conversation_id`·로딩·오류를 들고, `src/screens/AgentChatScreen.tsx`가 그린다. `App.tsx`에 `route.kind === "agent"` 오버레이를 추가하고, 카드 이동은 기존 `openComplex`·`showAuction`을 그대로 쓴다. 백엔드가 없을 때는 샘플 모드 또는 404 "준비 중"으로 동작한다.

**Tech Stack:** Expo(React Native + web), TypeScript, vitest + @testing-library/react

**Spec:** `docs/superpowers/specs/2026-12-01-chat-agent-design.md` · 백엔드 계약: `docs/BACKEND_AGENT_REQUEST.md`

## Global Constraints

- 금액은 **원 단위 정수**. 화면 표시는 기존 `formatPrice`(`src/state/market.ts`)를 쓴다.
- 추천 종류는 `complex`와 `auction` 두 가지뿐이다. 토지는 보류(카드 종류를 추가하지 않는다).
- 경매 ID는 문자열(`AuctionOut.id`와 같음), 단지 ID는 UUID 문자열.
- `message`는 1~500자. 앞뒤 공백을 자른 뒤 비었으면 보내지 않는다. 500자를 넘으면 입력에서 막는다(`maxLength={500}`).
- 실제 API 모드에서는 `EXPO_PUBLIC_AGENT=on`일 때만 버튼을 보인다. 샘플 모드(`mode === "sample"`)에서는 항상 보인다. (교통 길찾기 `EXPO_PUBLIC_TRANSIT`와 같은 방식)
- 화면 문구는 짧고 쉬운 한국어. 가격 전망·투자 권유 문구를 프론트가 만들어 넣지 않는다(답은 백엔드 `reply`만 보여 준다).
- 색과 글꼴은 `src/theme/tokens.ts`의 `C`와 `src/components/ui.tsx`의 `T`, `Btn`, `Chip`, `Header`, `Icon`, `s`만 쓴다. 단지 카드는 남색 계열, 경매 카드는 기존 경매 색(경매 목록 화면과 같은 값)으로 라벨을 구분한다.
- 이슈 생성·커밋·푸시·PR은 **사용자에게 먼저 묻고 OK를 받은 뒤에** 한다. 아래 "Commit" 단계는 사용자 OK가 있을 때만 실행하고, 없으면 건너뛰고 다음 작업으로 간다.

## Review Focus

1. **답을 기다리는 중에 또 보내기**: 로딩 중에는 보내기 버튼과 예시 칩이 비활성이어야 하고, 두 번 눌러도 요청은 한 번만 간다. → Task 2 테스트 `ignores send while loading`.
2. **429 한도 초과**: "오늘 질문 한도를 다 썼어요" 류의 안내가 나오고, `retryAfter`가 있으면 몇 분 뒤 다시 하라고 알려 준다. 앞선 대화는 그대로 남는다. → Task 1 `maps 429`, Task 2 `keeps history on error`.
3. **추천이 0개인 답**: 카드 영역 없이 `reply` 말풍선만 보인다(빈 카드 줄이 생기지 않음). → Task 3 `renders reply without cards`.
4. **좌표 없는 경매**(`lat`/`lng`가 null): 카드는 보이고, 누르면 `showAuction`으로 넘어간다(지도 쪽이 기존처럼 처리). "지도에서 모두 보기" 범위 계산에서는 빠진다. → Task 3 `bbox skips null coords`.
5. **화면을 닫았다 다시 열기**: 오버레이를 닫으면 대화는 사라지고 새 대화로 시작한다(서버 보관 30분과 별개로 앱은 기억하지 않음). 닫힌 뒤 늦게 온 응답은 무시한다. → Task 2 `ignores response after unmount`.

---

### Task 0: 작업 준비 (사용자 OK 필요)

- [ ] **Step 1:** 사용자에게 이슈 생성과 작업 폴더 준비를 물어본다. OK면 이슈 "매물 추천 채팅 화면(프론트)"를 만들고, `Pugurin-frontend` 저장소의 `origin/main`에서 `<이슈번호>-chat-agent` 브랜치로 `pugrin/fe-chat-agent` 폴더(git worktree)를 만든다. 지금 `frontend/`는 다른 브랜치(`174-complex-median-price`)라 그 폴더에서 작업하지 않는다.
- [ ] **Step 2:** `fe-chat-agent`에 `npm ci` 후 `npm test`와 `npm run typecheck`가 통과하는지 확인한다. Expected: 모두 PASS.
- [ ] **Step 3:** 설계 문서·요청서·이 계획서(`docs/BACKEND_AGENT_REQUEST.md`, `docs/superpowers/specs/2026-12-01-chat-agent-design.md`, `docs/superpowers/plans/2026-12-01-chat-agent-frontend.md`)를 `frontend/`에서 새 폴더의 같은 경로로 복사한다.

### Task 1: API 타입·샘플·`Repository.chatAgent`

**Files:**
- Create: `src/api/agent.ts`
- Modify: `src/api/client.ts` (`ApiClient.send`에 `POST`와 JSON 본문 추가)
- Modify: `src/api/repository.ts` (`chatAgent` 추가, `transitRoute` 바로 아래)
- Test: `tests/agent.test.ts`

**Interfaces:**
- Produces (`src/api/agent.ts`):
  ```ts
  export type ComplexRecommendation = {
    kind: "complex"; complex_id: string; name: string; lat: number; lng: number; reason: string;
    latest: { deal_type: Deal; price: number | null; deposit: number | null; monthly_rent: number | null;
              exclusive_area_pyeong: number; supply_area_pyeong: number | null; floor: number | null; contract_date: string };
  };
  export type AuctionRecommendation = {
    kind: "auction"; auction_id: string; title: string | null; address: string;
    lat: number | null; lng: number | null; reason: string; property_group: string;
    min_price: number | null; appraisal_price: number | null; min_price_ratio: number | null; sale_date: string | null;
  };
  export type Recommendation = ComplexRecommendation | AuctionRecommendation;
  export type AppliedConditions = Record<string, string | number | boolean> | null;
  export type AgentReply = {
    conversation_id: string; reply: string; recommendations: Recommendation[];
    needs_more_info: boolean; applied_conditions: AppliedConditions;
  };
  // not_ready: 404(백엔드 아직 없음) / unavailable: 503 / rate_limited: 429
  export type AgentFailure = { reason: "not_ready" | "unavailable" | "rate_limited"; retryAfter?: number };
  export const AGENT_MESSAGE_MAX = 500;
  export function sampleAgentReply(message: string, conversationId: string | null): Envelope<AgentReply>;
  export function agentFailure(e: unknown): AgentFailure | null; // ApiError → AgentFailure, 그 밖은 null
  ```
  (`Deal`은 `src/api/types.ts`의 거래 유형 타입을 import한다.)
- Produces (`ApiClient`): `send<T>(method: "PUT" | "DELETE" | "POST", path: string, body?: unknown): Promise<Envelope<T> | null>` — `body`가 있으면 `Content-Type: application/json`과 `JSON.stringify(body)`.
- Produces (`Repository`): `chatAgent(message: string, conversationId: string | null): Promise<Envelope<AgentReply>>` — 샘플 모드면 `sampleAgentReply`, 아니면 `client.send<AgentReply>("POST", "/agent/chat", { conversation_id, message })`. 오류는 그대로 던진다(분류는 `agentFailure`로).

- [ ] **Step 1: 실패하는 테스트 작성** — `tests/agent.test.ts` (`tests/transit.test.ts`처럼 `ApiClient`에 가짜 fetcher를 넣는다)
  - `posts message and conversation id`: fetcher가 받은 URL이 `http://api/agent/chat`, `method === "POST"`, `headers["Content-Type"] === "application/json"`, `X-Device-Id === "d"`, 본문 `{"conversation_id":"c1","message":"해운대 5억 아파트"}`. 응답 `data`를 그대로 돌려준다.
  - `first message sends null conversation id`: 본문 `conversation_id === null`.
  - `maps 404 to not_ready`: 404 응답 → `agentFailure(err)`가 `{ reason: "not_ready" }`.
  - `maps 503 to unavailable`: `SOURCE_UNAVAILABLE` 503 → `{ reason: "unavailable" }`.
  - `maps 429`: `RATE_LIMITED` 429 + `Retry-After: 120` → `{ reason: "rate_limited", retryAfter: 120 }`.
  - `validation error is not a failure reason`: 400 `VALIDATION_ERROR` → `agentFailure`가 `null`.
  - `sample asks back without region`: `sampleAgentReply("집 사고 싶어", null).data` → `needs_more_info === true`, `recommendations` 길이 0, `conversation_id`가 빈 문자열이 아님.
  - `sample recommends complex and auction`: `sampleAgentReply("해운대 5억 이하 아파트", null).data.recommendations`에 `kind`가 `complex`인 것과 `auction`인 것이 각각 1개 이상, 모든 `complex_id`가 `src/api/fixtures.ts`의 `COMPLEXES` 안에 있는 ID.
  - `sample keeps conversation id`: `sampleAgentReply("더 싼 거", "c9").data.conversation_id === "c9"`.
  - `sample declines land`: 메시지에 "땅" 또는 "토지"가 있으면 `recommendations` 0개, `reply`에 "준비 중" 포함.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/agent.test.ts` / Expected: FAIL (`../src/api/agent` 없음)
- [ ] **Step 3: 구현** — 위 Interfaces대로. 샘플 규칙: 메시지에 지역 이름(해운대·수영·부산진·서면·동래·남구 등 `COMPLEXES`의 주소에 있는 구 이름)이나 "억"/"만"이 하나도 없으면 되묻기. 아니면 `COMPLEXES` 앞 2개를 단지 추천으로, 경매 샘플(경매 샘플 데이터가 `fixtures.ts`에 있으면 그 첫 건, 없으면 고정값 1건)을 경매 추천으로 만든다. `reply`는 "샘플 응답이에요." 로 시작한다. 새 대화 ID는 `sample-${Date.now()}`.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/agent.test.ts tests/transit.test.ts tests/interests.test.tsx` / Expected: PASS (기존 `send` 호출부도 그대로 동작)
- [ ] **Step 5: Commit** (사용자 OK 시) — `git add src/api/agent.ts src/api/client.ts src/api/repository.ts tests/agent.test.ts && git commit -m "채팅 에이전트 API 타입·샘플·chatAgent 추가"`

### Task 2: 대화 상태 훅 `useAgentChat`

**Files:**
- Create: `src/state/agent.ts`
- Test: `tests/agent-chat.test.tsx`

**Interfaces:**
- Consumes: `Repository.chatAgent`, `agentFailure`, `AgentReply`, `AgentFailure` (Task 1)
- Produces:
  ```ts
  export type ChatTurn =
    | { role: "user"; id: string; text: string }
    | { role: "agent"; id: string; reply: AgentReply };
  export type AgentChat = {
    turns: ChatTurn[];
    loading: boolean;
    // 마지막 요청 실패. failure가 null이면 그 밖의 오류(message만 보여 준다)
    error: { failure: AgentFailure | null; message: string } | null;
    send: (text: string) => void;
    retry: () => void; // 마지막 사용자 메시지를 다시 보낸다
  };
  export function useAgentChat(repo: Repository): AgentChat;
  export function failureText(e: NonNullable<AgentChat["error"]>): string;
  ```
- [ ] **Step 1: 실패하는 테스트 작성** — `tests/agent-chat.test.tsx` (훅을 작은 테스트 컴포넌트로 감싸 `@testing-library/react`로 렌더)
  - `sends trimmed text and appends turns`: `send("  해운대  ")` → 요청 메시지 `"해운대"`, 응답 후 `turns`가 `[user "해운대", agent]`.
  - `reuses conversation id`: 두 번째 `send`의 `conversationId`가 첫 응답의 `conversation_id`.
  - `ignores empty text`: `send("   ")` → 요청 0번, `turns` 그대로.
  - `ignores send while loading`: 응답을 붙잡아 둔 채 `send` 두 번 → `chatAgent` 호출 1번.
  - `keeps history on error`: 첫 요청 성공, 두 번째 429 → `turns` 길이 3(user, agent, user), `error.failure.reason === "rate_limited"`, `loading === false`.
  - `retry resends last message`: 오류 뒤 `retry()` → 같은 텍스트로 다시 요청, 성공하면 `error === null`이고 사용자 말풍선이 중복으로 늘지 않음(`turns` 길이 4).
  - `ignores response after unmount`: 응답 전에 언마운트 → 경고·상태 갱신 없음(콘솔 에러 spy 0회).
  - `failureText`: `not_ready` → "말로 찾기는 준비 중이에요", `unavailable` → "지금은 답을 드릴 수 없어요. 잠시 뒤 다시 시도해 주세요", `rate_limited` + `retryAfter: 120` → "질문 한도를 다 썼어요. 2분 뒤 다시 시도해 주세요", `rate_limited` 단독 → "질문 한도를 다 썼어요. 내일 다시 시도해 주세요", failure null → 받은 `message` 그대로.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/agent-chat.test.tsx` / Expected: FAIL
- [ ] **Step 3: 구현** — `useState` + 언마운트 여부 `useRef`. 턴 ID는 증가 카운터 문자열. `retryAfter` 분은 `Math.ceil(sec / 60)`.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/agent-chat.test.tsx` / Expected: PASS
- [ ] **Step 5: Commit** (사용자 OK 시) — `git commit -m "채팅 대화 상태 훅 추가"`

### Task 3: 채팅 화면 `AgentChatScreen`

**Files:**
- Create: `src/screens/AgentChatScreen.tsx`
- Test: `tests/agent-screen.test.tsx`

**Interfaces:**
- Consumes: `useAgentChat`, `failureText`, `ChatTurn` (Task 2), `Recommendation` (Task 1), `formatPrice`
- Produces:
  ```ts
  export function AgentChatScreen(props: {
    repo: Repository;
    onBack: () => void;
    onComplex: (complexId: string) => void;
    onAuction: (a: { id: string; lat: number | null; lng: number | null }) => void;
    onArea: (r: SearchResult) => void; // "지도에서 모두 보기"
  }): JSX.Element;
  export const AGENT_EXAMPLES: string[]; // ["해운대 5억 이하 아파트", "전세 2억대 오피스텔", "부산진구 경매 아파트"]
  export function recommendationBBox(items: Recommendation[]): BBox | null; // 좌표 있는 것만, 없으면 null
  ```
- 화면 구성(위에서 아래): `Header title="말로 찾기"` → 대화 목록(`ScrollView`, 새 턴이 오면 끝으로 스크롤) → 입력줄(`TextInput` placeholder "어디에 어떤 집을 찾으세요?", `maxLength={500}`, 보내기 `IconBtn`).
  - 대화가 비었으면: 안내 한 줄 "지역·집 종류·예산을 말해 주세요" + `AGENT_EXAMPLES` 칩 3개(누르면 그 문장을 바로 보냄).
  - 사용자 말풍선은 오른쪽, 에이전트 말풍선은 왼쪽.
  - 에이전트 턴: `reply` 말풍선 → `applied_conditions`가 있으면 "이 조건으로 찾았어요" 아래 작은 칩들(값만 문자열로) → 추천이 있으면 가로 `ScrollView` 카드 줄 → 카드가 2개 이상이고 `recommendationBBox`가 null이 아니면 "지도에서 모두 보기" 버튼.
  - 단지 카드: 라벨 "실거래", 이름, `reason`, 최근가(`formatPrice(latest.price ?? latest.deposit)`)와 `exclusive_area_pyeong`평. 누르면 `onComplex(complex_id)`.
  - 경매 카드: 라벨 "경매", `title ?? address`, `reason`, "최저가 " + `formatPrice(min_price)`. 누르면 `onAuction({ id: auction_id, lat, lng })`.
  - 로딩 중: 왼쪽에 "찾는 중…" 말풍선, 입력·칩 비활성.
  - 오류: 왼쪽에 `failureText(error)` + `not_ready`가 아니면 "다시 보내기" 버튼(`retry`).
  - `onArea`에 넘기는 값: `{ type: "region", name: "추천 결과", lat: 중심, lng: 중심, bbox }`.
- [ ] **Step 1: 실패하는 테스트 작성** — `tests/agent-screen.test.tsx` (`Repository("sample", …)`와 가짜 fetcher 둘 다 사용)
  - `shows example chips first and sends on tap`: 칩 "해운대 5억 이하 아파트" 클릭 → 사용자 말풍선에 그 문장, 응답 뒤 "샘플 응답이에요" 보임.
  - `complex card opens complex`: 단지 카드 클릭 → `onComplex`가 그 `complex_id`로 1번.
  - `auction card opens auction`: 경매 카드 클릭 → `onAuction`이 `{ id, lat, lng }`로 1번.
  - `renders reply without cards`: 추천 0개 응답 → 카드 라벨("실거래"/"경매") 0개, "지도에서 모두 보기" 없음.
  - `show all moves map`: 좌표 있는 추천 2개 → "지도에서 모두 보기" 클릭 → `onArea` 인자의 `bbox`가 두 좌표를 감싼다.
  - `bbox skips null coords`: `recommendationBBox([좌표 있는 단지, lat null 경매])`가 단지 좌표 하나로 만든 범위, 전부 null이면 `null`.
  - `not_ready shows notice without retry`: 404 fetcher → "말로 찾기는 준비 중이에요" 보이고 "다시 보내기" 없음.
  - `unavailable shows retry`: 503 fetcher → "다시 보내기" 클릭 시 요청이 한 번 더 간다.
  - `input disabled while loading`: 응답 붙잡은 상태에서 보내기 버튼이 `disabled`(또는 `aria-disabled`).
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/agent-screen.test.tsx` / Expected: FAIL
- [ ] **Step 3: 구현** — 위 구성대로. 스타일은 `Commute.tsx`·`AuctionsScreen.tsx`의 카드 스타일(`s.card`)을 따른다.
- [ ] **Step 4: 통과 확인** — Run: `npx vitest run tests/agent-screen.test.tsx` / Expected: PASS
- [ ] **Step 5: Commit** (사용자 OK 시) — `git commit -m "말로 찾기 채팅 화면 추가"`

### Task 4: 지도 버튼과 App 연결

**Files:**
- Modify: `src/screens/MapHome.tsx` (props에 `onAgent?: () => void`, 두 레이아웃의 검색창 옆에 버튼)
- Modify: `App.tsx` (`Route`에 `{ kind: "agent" }`, `agentEnabled`, 오버레이, `MapHome`에 `onAgent`)
- Test: `tests/agent-app.test.tsx`

**Interfaces:**
- Consumes: `AgentChatScreen` (Task 3), App의 기존 `openComplex(complexId)`, `showAuction(a)`, `select(r: SearchResult)`
- `agentEnabled = mode === "sample" || process.env.EXPO_PUBLIC_AGENT === "on"`. 꺼져 있으면 `onAgent`를 넘기지 않고, `MapHome`은 `onAgent`가 없으면 버튼을 그리지 않는다.
- 버튼: `Pressable` + `Icon name="chat"` + 글자 "말로 찾기", `accessibilityLabel="말로 찾기"`. 넓은 레이아웃(약 1190행)과 좁은 레이아웃(약 1305행) 검색창 바로 오른쪽.
- 오버레이: `<AgentChatScreen repo={repo} onBack={() => setRoute(null)} onComplex={openComplex} onAuction={showAuction} onArea={select} />`. `showAuction`은 지금 `route.kind === "interests"` 블록 바로 위에 정의돼 있으니, 오버레이 분기는 그 정의 아래에 둔다.
- [ ] **Step 1: 실패하는 테스트 작성** — `tests/agent-app.test.tsx` (`tests/auctions-app.test.tsx`의 mock 구성을 따른다: `MapHome`을 목으로 바꿔 `props.onAgent` 유무를 보여 주는 버튼, `AgentChatScreen`도 목으로 바꿔 `onComplex("cx")`·`onAuction(...)`을 부르는 버튼)
  - `sample mode shows agent button and opens chat`: `EXPO_PUBLIC_DATA_MODE=sample` → `onAgent` 있음, 누르면 채팅 목이 보인다.
  - `api mode hides button without flag`: 실제 API 모드 + `EXPO_PUBLIC_AGENT` 없음 → `onAgent` 없음.
  - `api mode shows button with flag`: `EXPO_PUBLIC_AGENT=on` → `onAgent` 있음.
  - `auction card closes chat and focuses map`: 채팅 목에서 경매 선택 → 채팅이 닫히고 `MapHome` 목의 `focusAuction.id`가 그 ID.
  - MapHome 자체: `tests/agent-app.test.tsx` 안에서 진짜 `MapHome` 대신 버튼 렌더만 확인하기 어렵다면, `tests/navigation.test.tsx`처럼 진짜 `MapHome`을 렌더하는 기존 테스트 파일에 `renders 말로 찾기 only with onAgent` 케이스를 추가한다.
- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/agent-app.test.tsx` / Expected: FAIL
- [ ] **Step 3: 구현** — 위 Interfaces대로. `.env.example`에 `EXPO_PUBLIC_AGENT=` 한 줄과 "백엔드 /agent/chat 준비되면 on" 주석 추가.
- [ ] **Step 4: 통과 확인** — Run: `npm test && npm run typecheck` / Expected: 전체 PASS, 타입 오류 0
- [ ] **Step 5: Commit** (사용자 OK 시) — `git commit -m "지도에 말로 찾기 버튼 연결"`

### Task 5: 웹 미리보기 확인

- [ ] **Step 1:** 샘플 모드(`EXPO_PUBLIC_DATA_MODE=sample`)로 웹을 띄운다(`.claude/launch.json`에 설정이 없으면 추가, 사용자 네트워크가 http를 막으면 메모리의 https 8443 방식).
- [ ] **Step 2:** 브라우저 창에서 확인: 지도 상단 "말로 찾기" → 예시 칩 → 카드 2종 표시 → 단지 카드 클릭 시 채팅이 닫히고 지도가 그 단지로 이동 → 다시 열어 경매 카드 클릭 시 경매 시트 → "지도에서 모두 보기" 이동. 휴대폰 폭(375px)에서 카드 줄이 가로로 넘겨지고 화면 밖으로 넘치지 않는지 확인.
- [ ] **Step 3:** 실제 API 모드 + `EXPO_PUBLIC_AGENT=on`으로 배포 백엔드에 붙여 "말로 찾기는 준비 중이에요"(404)가 나오는지 확인.
- [ ] **Step 4:** 스크린샷을 남기고 결과를 사용자에게 보고한다. 이슈 연결 PR은 사용자 OK를 받은 뒤 만든다(머지하지 않음).
