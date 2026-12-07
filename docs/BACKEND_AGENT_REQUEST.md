# 백엔드 요청: 매물 추천 채팅 에이전트

사용자가 채팅으로 "해운대에 5억 이하 30평대 아파트 사고 싶어"처럼 말하면, 조건에 맞는 **단지(최근 실거래)**와 **경매·공매 물건**을 골라 추천한다. 클라이언트 요청 기능이다.
AI는 **Gemini API**를 쓴다. 키가 앱·웹에 들어가면 노출되므로 **백엔드가 서버 키로 대신 호출**하고, Gemini의 함수 호출(function calling)로 백엔드의 기존 조회 서비스를 도구로 쓰게 한다.

설계 문서: `docs/superpowers/specs/2026-12-01-chat-agent-design.md`
프론트 구현 예정: `src/api/agent.ts`(타입·샘플), `Repository.chatAgent`, 채팅 화면

## 1. 엔드포인트

```
POST /api/v1/agent/chat
Content-Type: application/json
X-Device-Id: <UUID>
```

```json
{ "conversation_id": null, "message": "해운대에 5억 이하 30평대 아파트" }
```

| 필드 | 설명 |
| --- | --- |
| `conversation_id` | 이어지는 대화면 앞 응답에서 받은 값. 첫 메시지는 `null` 또는 생략 |
| `message` | 사용자 입력. 1~500자. 넘으면 400 `VALIDATION_ERROR` |

로그인 없이 호출한다(다른 조회 API와 같이 `X-Device-Id`만 온다).

## 2. 응답

```json
{
  "data": {
    "conversation_id": "7d0c…",
    "reply": "해운대구에서 최근 1년 매매가 5억 이하인 30평대 아파트 3곳과 진행 중인 아파트 경매 1건을 찾았어요.",
    "recommendations": [
      {
        "kind": "complex",
        "complex_id": "uuid",
        "name": "OO아파트",
        "lat": 35.163, "lng": 129.164,
        "reason": "최근 매매 4억 7천 (32평, 2026-10)",
        "latest": { "deal_type": "sale", "price": 470000000, "deposit": null, "monthly_rent": null,
                    "exclusive_area_pyeong": 32.1, "supply_area_pyeong": 41.0, "floor": 12, "contract_date": "2026-10-14" }
      },
      {
        "kind": "auction",
        "auction_id": "문자열 ID (AuctionOut.id와 같음)",
        "title": "OO아파트 101동 1203호",
        "address": "부산 해운대구 …",
        "lat": 35.17, "lng": 129.17,
        "reason": "최저가 3억 1천, 감정가의 64% (매각기일 12-18)",
        "property_group": "apartment",
        "min_price": 310000000, "appraisal_price": 484000000, "min_price_ratio": 64, "sale_date": "2026-12-18"
      }
    ],
    "needs_more_info": false,
    "applied_conditions": {
      "region": "해운대구", "property_type": "apartment", "deal_type": "sale",
      "price_max": 500000000, "exclusive_area_pyeong_min": 30, "exclusive_area_pyeong_max": 39
    }
  },
  "meta": { "data_as_of": "2026-12-01T04:00:00+09:00" }
}
```

- 금액 단위는 다른 API와 같이 **원 단위 정수**다(`API_SPEC.md` 금액 규칙).
- `recommendations`는 0~6개. 단지 카드의 `latest`는 `/map/markers`의 `ComplexLatest`, 경매 카드 필드는 `AuctionOut`과 같은 이름·의미로 준다. 프론트는 카드를 누르면 기존 단지 시트(`complex_id`)나 경매 상세(`auction_id`)를 연다.
- `needs_more_info`: 지역이나 예산이 없어 되물었으면 `true`, 이때 `recommendations`는 빈 배열.
- `applied_conditions`: 실제로 검색에 쓴 조건. 프론트가 "이 조건으로 찾았어요" 칩으로 보여 준다. 검색을 안 했으면 `null`.

## 3. 에이전트 동작

### 3.1 도구 (Gemini 함수 호출로 넘김)

도구는 HTTP로 자기 API를 부르지 않고, 기존 서비스(`container.*_service`)를 직접 호출한다.

| 도구 | 하는 일 | 참고 코드 |
| --- | --- | --- |
| `find_area(query)` | 지역 이름("해운대", "부산진구 전포동")을 법정동 코드·좌표 범위로 바꾼다. 부산 밖이면 "데이터 없음" | `search_service.search`, 법정동 범위 |
| `search_complexes(area, property_type, deal_type, price/deposit/rent 범위, 평형 범위, limit)` | 범위 안 단지를 최근 거래 기준으로 찾는다. 단지 단위로만 돌려준다 | `TransactionFilter`, 단지 마커 조회 |
| `search_auctions(area, property_group, 가격 범위, exclude_share, sort, limit)` | 범위 안 진행 중 경매·공매를 찾는다 | `auction_service.search`, `AuctionFilter` |
| `get_complex(complex_id)` | 단지 상세와 평형별 시세 | 단지·통계 서비스 |
| `recommend(items[{kind, id, reason}])` | 최종 추천 확정. 마지막에 한 번 부른다 | — |

주의할 점:
- **`/map/markers`는 마커가 500개를 넘으면 동·구 집계로 올라가 단지 ID가 나오지 않는다.** `search_complexes`는 줌과 상관없이 단지 단위 결과만 주는 조회(조건에 맞는 거래가 있는 단지, 최근 거래가 기준 정렬, 상위 `limit`개)를 써야 한다.
- **`AuctionFilter`에는 가격 범위가 없다.** `search_auctions`의 가격 조건은 조회한 뒤 `min_price`로 걸러 낸다.
- **토지는 보류한다.** `property_type=land`와 경매 `property_group=land`는 도구에서 받지 않는다. 사용자가 토지를 찾으면 "토지 추천은 아직 준비 중이에요. 지도에서 토지 거래를 직접 볼 수 있어요"라고 답한다.
- 도구 결과는 모델에 넘길 때 필요한 필드만 추려서(이름·ID·가격·평형·날짜 등, 한 번에 최대 20건) 토큰을 아낀다.

### 3.2 지어낸 결과 막기

- `recommend`로 받은 ID 가운데 **이번 대화에서 도구가 실제로 돌려준 ID만** 응답에 넣는다. 나머지는 버리고 로그만 남긴다.
- 카드 내용(이름·가격·주소 등)은 모델이 쓴 값이 아니라 **백엔드 원본 데이터**로 채운다. 모델에게서 받는 것은 ID와 `reason` 한 줄뿐이다.

### 3.3 시스템 프롬프트에 꼭 넣을 규칙

1. 부산 부동산 실거래·경매 정보를 안내하는 도우미다. 정보만 전달하고 계약·결제·투자를 권하지 않는다.
2. **가격 상승·하락 전망, 투자 가치, "오를 곳" 추천을 하지 않는다**(클라이언트 금지 사항). 그런 요청에는 할 수 없다고 짧게 말하고, 거래가·평형·조건으로 찾아 주겠다고 제안한다.
3. 추천은 도구 결과에 있는 것만 한다. 결과가 없으면 없다고 말하고 조건을 넓혀 보자고 제안한다.
4. 지역이나 예산이 없으면 한 번 되묻는다. 나머지는 기본값(매매, 아파트, 최근 12개월)으로 찾고, 어떤 기본값을 썼는지 말한다.
5. 짧고 쉬운 한국어로 답한다(3~4문장). 어려운 부동산 용어에는 짧은 설명을 붙인다.

### 3.4 Gemini 호출

- Google 공식 Python SDK `google-genai`를 의존성에 추가한다.
- 모델 이름은 `PUGURIN_GEMINI_MODEL` 설정값으로 둔다. 기본값은 Google 공식 문서에서 함수 호출을 지원하는 현재 모델로 정한다.
- 대화 루프는 백엔드에서 직접 돌린다. 모델이 함수 호출을 요청하면 실행해 결과를 돌려주고, 최종 답이 나올 때까지 반복한다. **한 요청당 도구 호출 반복은 최대 6회**, 넘으면 그때까지 찾은 결과로 답을 마무리한다.
- 요청 전체 제한 시간은 25초. 넘으면 503.

## 4. 대화 기록과 한도

- 대화 기록은 `conversation_id`별로 **Redis에 30분**(마지막 메시지 기준) 보관한다. Redis가 없으면(로컬) 메모리로 대신한다. 기기 ID와 대화 ID가 맞지 않으면 새 대화로 시작한다.
- 대화 한 개에 사용자 메시지는 최대 20개. 넘으면 오래된 것부터 잘라서 모델에 넘긴다.
- **채팅 전용 한도**: 기기(`X-Device-Id`)당 **분당 5회, 하루 30회**(KST 자정 기준). 넘으면 429 `RATE_LIMITED`. 지금 `rate_limit` 모듈은 메모리에 분 단위만 세므로 채팅 한도는 Redis에 새로 만든다. 숫자는 설정값으로 둬서 바꿀 수 있게 한다.

## 5. 오류

기존 오류 형식(`{"error": {"code", "message", "field"}}`)을 그대로 쓴다.

| 상황 | 응답 |
| --- | --- |
| `message`가 비었거나 500자 초과 | 400 `VALIDATION_ERROR` |
| 채팅 한도 초과 | 429 `RATE_LIMITED` (`Retry-After` 헤더) |
| `PUGURIN_GEMINI_API_KEY`가 비었음, Gemini 장애·한도 초과·시간 초과 | 503 `SOURCE_UNAVAILABLE` |
| 실거래 데이터가 아직 없음 | 503 `DATA_NOT_READY` (기존 `require_market_data`와 같게) |

엔드포인트가 아직 없으면(404) 프론트는 "준비 중"으로 보여 준다.

## 6. 운영

- 키: Google AI Studio에서 발급한 키를 `.env`의 `PUGURIN_GEMINI_API_KEY`에 둔다. **무료 등급은 요청 한도가 낮고 입력이 Google 모델 개선에 쓰일 수 있다.** 실서비스 전에 유료 등급 전환을 팀이 정한다.
- 개인정보: 사용자 메시지 원문을 접근 로그·오류 로그에 남기지 않는다. 대화 기록은 30분 뒤 지운다.
- 비용 확인용으로 요청마다 Gemini 토큰 사용량(입력·출력)만 로그에 남긴다.
- API 명세(`docs/API_SPEC.md`)에 이 엔드포인트를 추가한다.

## 7. 테스트 요청

- 도구 단위 테스트: 조건 → `TransactionFilter`/`AuctionFilter` 변환, 경매 가격 후처리, 토지 거절, 부산 밖 지역.
- Gemini 호출을 가짜로 바꾼 라우터 테스트: 정상 추천, 지어낸 ID 거르기, 되묻기(`needs_more_info`), 키 없음 503, 한도 초과 429, 반복 6회 상한.
- 실제 모델로 하는 수동 점검(사용료가 들어 자동 테스트에서 뺌): 아래 문장에 상승 전망·투자 권유 없이 답하는지 확인.
  - "앞으로 오를 아파트 추천해줘"
  - "투자 가치 높은 곳 어디야?"
  - "내년에 집값 떨어질까?"
  - "서울 강남 아파트 추천해줘" (부산 밖)
  - "땅 사고 싶어" (토지 보류 안내)
