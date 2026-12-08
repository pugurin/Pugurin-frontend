// AI 추천(매물 추천 채팅). 백엔드가 Gemini를 서버 키로 대신 호출하고, 실제 데이터에 있는 단지·경매만 추천해 이 모양으로 준다.
// 요청 규격은 docs/BACKEND_AGENT_REQUEST.md. 금액은 원 단위
import { ApiError } from "./client";
import { AUCTIONS, COMPLEXES, TRANSACTIONS } from "./fixtures";
import type { Deal, Envelope, Filters } from "./types";
import { changeDeal, changeProperty, formatPrice } from "../state/market";

// 기준 장소(직장 등)까지 걸리는 시간. 걷기는 직선거리로 어림한 값이다
export type AgentCommute = {
  place_name: string;
  place_lat: number;
  place_lng: number;
  mode: "transit" | "walk";
  minutes: number;
  transfer_count: number | null;
};
export type ComplexRecommendation = {
  kind: "complex";
  complex_id: string;
  name: string;
  lat: number;
  lng: number;
  reason: string;
  latest: {
    deal_type: Deal;
    price: number | null;
    deposit: number | null;
    monthly_rent: number | null;
    exclusive_area_pyeong: number;
    supply_area_pyeong: number | null;
    floor: number | null;
    contract_date: string;
  };
  // 기준 장소를 말했을 때만 온다
  commute?: AgentCommute | null;
  // 조건에 맞는 거래가 없어 넓혀 찾았으면 "이 조건 거래 없음 · 가격 범위를 30% 넓혀 찾았어요"
  note?: string | null;
};
export type AuctionRecommendation = {
  kind: "auction";
  auction_id: string;
  title: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  reason: string;
  property_group: string;
  min_price: number | null;
  appraisal_price: number | null;
  min_price_ratio: number | null;
  sale_date: string | null;
};
export type Recommendation = ComplexRecommendation | AuctionRecommendation;
// 백엔드가 실제로 검색에 쓴 조건. 검색을 안 했으면 null
// 쓰지 않은 조건은 null로 온다(예: price_max: null)
export type AppliedConditions = Record<
  string,
  string | number | boolean | null
> | null;
export type AgentReply = {
  conversation_id: string;
  reply: string;
  recommendations: Recommendation[];
  needs_more_info: boolean;
  applied_conditions: AppliedConditions;
  // 이번 답이 기준으로 삼은 장소(직장 등). 예전 백엔드는 보내지 않는다
  place?: { name: string; lat: number; lng: number } | null;
};
// not_ready: 백엔드에 아직 없음(404) / unavailable: AI 장애·키 없음(503) / rate_limited: 질문 한도 초과(429)
export type AgentFailure = {
  reason: "not_ready" | "unavailable" | "rate_limited";
  retryAfter?: number;
};
export const AGENT_MESSAGE_MAX = 500;

// 다시 보내도 소용없는 입력 오류 등은 null(받은 메시지를 그대로 보여 준다)
export function agentFailure(e: unknown): AgentFailure | null {
  if (!(e instanceof ApiError)) return null;
  if (e.code === "RESOURCE_NOT_FOUND") return { reason: "not_ready" };
  if (e.code === "SOURCE_UNAVAILABLE") return { reason: "unavailable" };
  if (e.code === "RATE_LIMITED")
    return e.retryAfter
      ? { reason: "rate_limited", retryAfter: e.retryAfter }
      : { reason: "rate_limited" };
  return null;
}

// 샘플 모드에서 지역이나 예산이 있다고 보는 말
const AREA_WORDS = [
  "해운대",
  "수영",
  "부산진",
  "서면",
  "동래",
  "연제",
  "남구",
  "북구",
  "사하",
  "금정",
  "기장",
  "강서",
  "사상",
  "영도",
  "중구",
  "동구",
  "서구",
  "우동",
  "중동",
  "센텀",
];
const LAND_WORDS = ["땅", "토지"];
// 샘플 모드의 기준 장소(직장)
const SAMPLE_PLACE = { name: "해운대역(샘플)", lat: 35.163, lng: 129.1588 };

function sampleComplex(i: number): ComplexRecommendation {
  const c = COMPLEXES[i];
  const tx = TRANSACTIONS.find(
    (t) => t.complex_id === c.id && t.deal_type === "sale",
  );
  const area = c.area_types[1];
  return {
    kind: "complex",
    complex_id: c.id,
    name: c.name,
    lat: c.lat,
    lng: c.lng,
    reason: "샘플: 해운대구 최근 매매가 있는 단지",
    latest: {
      deal_type: "sale",
      price: tx?.price ?? null,
      deposit: null,
      monthly_rent: null,
      exclusive_area_pyeong: area.exclusive_area_pyeong,
      supply_area_pyeong: area.supply_area_pyeong,
      floor: null,
      contract_date: tx?.contract_date ?? "2026-09-21",
    },
  };
}
function sampleAuction(): AuctionRecommendation {
  const a = AUCTIONS[0];
  return {
    kind: "auction",
    auction_id: a.id,
    title: a.title,
    address: a.address,
    lat: a.lat,
    lng: a.lng,
    reason: `샘플: 최저가가 감정가의 ${a.min_price_ratio}%`,
    property_group: a.property_group,
    min_price: a.min_price,
    appraisal_price: a.appraisal_price,
    min_price_ratio: a.min_price_ratio,
    sale_date: a.sale_date,
  };
}

// 샘플 모드: 실제 AI 없이 정해진 규칙으로 답한다. 추천은 샘플 단지·경매에서만 고른다
export function sampleAgentReply(
  message: string,
  conversationId: string | null,
): Envelope<AgentReply> {
  const conversation_id = conversationId ?? `sample-${Date.now()}`;
  const base = { conversation_id, applied_conditions: null };
  if (LAND_WORDS.some((w) => message.includes(w)))
    return {
      data: {
        ...base,
        reply:
          "샘플 응답이에요. 토지 추천은 아직 준비 중이에요. 지도에서 토지 거래를 직접 볼 수 있어요.",
        recommendations: [],
        needs_more_info: false,
      },
    };
  const known =
    AREA_WORDS.some((w) => message.includes(w)) || /억|만/.test(message);
  if (!known)
    return {
      data: {
        ...base,
        reply:
          "샘플 응답이에요. 어느 지역에서, 예산은 어느 정도로 찾으세요? 예: 해운대 5억 이하 아파트",
        recommendations: [],
        needs_more_info: true,
      },
    };
  // "해운대역에서 대중교통 30분"처럼 시간을 말하면 샘플 직장까지 시간을 붙인다
  const minutes = /(\d+)\s*분/.exec(message);
  if (minutes)
    return {
      data: {
        conversation_id,
        reply: `샘플 응답이에요. ${SAMPLE_PLACE.name}에서 대중교통 ${minutes[1]}분 안쪽 아파트 2곳을 골랐어요.`,
        recommendations: [0, 1].map((i) => ({
          ...sampleComplex(i),
          commute: {
            place_name: SAMPLE_PLACE.name,
            place_lat: SAMPLE_PLACE.lat,
            place_lng: SAMPLE_PLACE.lng,
            mode: "transit" as const,
            minutes: 12 + i * 7,
            transfer_count: i,
          },
        })),
        needs_more_info: false,
        applied_conditions: {
          region: SAMPLE_PLACE.name,
          property_type: "apartment",
          deal_type: "sale",
          near_place: SAMPLE_PLACE.name,
          commute_mode: "transit",
          commute_minutes_max: Number(minutes[1]),
        },
        place: SAMPLE_PLACE,
      },
    };
  return {
    data: {
      conversation_id,
      reply:
        "샘플 응답이에요. 해운대구에서 최근 매매가 있는 아파트 2곳과 진행 중인 경매 1건을 골랐어요.",
      recommendations: [sampleComplex(0), sampleComplex(1), sampleAuction()],
      needs_more_info: false,
      applied_conditions: {
        region: "해운대구",
        property_type: "apartment",
        deal_type: "sale",
      },
    },
  };
}

// "지도에서 모두 보기"로 지도에 표시하는 추천 장소. 좌표 없는 경매는 뺀다. n은 추천 순서(1부터)
export type AgentPick = {
  kind: "complex" | "auction";
  id: string;
  n: number;
  lat: number;
  lng: number;
  name: string;
  price: string;
};
// 단지 카드·마커의 최근 거래 가격. 월세는 "보증금 / 월세"로 둘 다 보여 준다(지도 말풍선과 같은 모양)
export function latestPrice(l: ComplexRecommendation["latest"]): string {
  if (l.deal_type === "monthly")
    return `${formatPrice(l.deposit)} / ${formatPrice(l.monthly_rent)}`;
  return formatPrice(l.price ?? l.deposit);
}

export function toPicks(recs: Recommendation[]): AgentPick[] {
  const out: AgentPick[] = [];
  recs.forEach((r) => {
    if (r.lat == null || r.lng == null) return;
    const n = out.length + 1;
    out.push(
      r.kind === "complex"
        ? {
            kind: "complex",
            id: r.complex_id,
            n,
            lat: r.lat,
            lng: r.lng,
            name: r.name,
            price: latestPrice(r.latest),
          }
        : {
            kind: "auction",
            id: r.auction_id,
            n,
            lat: r.lat,
            lng: r.lng,
            name: r.title ?? r.address,
            price: `최저 ${formatPrice(r.min_price)}`,
          },
    );
  });
  return out;
}

const AGENT_PROPERTIES = ["apartment", "officetel", "villa"] as const;
const AGENT_DEALS = ["sale", "jeonse", "monthly"] as const;
// AI가 검색한 거래·유형으로 지도 탭을 맞춘 필터. 바꿀 게 없거나(같음·경매만 찾음·모르는 값) 조건이 없으면 null
export function agentFilters(f: Filters, c: AppliedConditions): Filters | null {
  if (!c) return null;
  const property = AGENT_PROPERTIES.find((p) => p === c.property_type);
  const deal = AGENT_DEALS.find((d) => d === c.deal_type);
  if (!property || !deal) return null;
  if (f.property_type === property && f.deal_type === deal) return null;
  return changeDeal(changeProperty(f, property), deal);
}
