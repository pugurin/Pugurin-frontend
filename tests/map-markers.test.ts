import { describe, it, expect } from "vitest";
import {
  auctionItems,
  markerItems,
  leisureItems,
  markerLines,
  schoolItems,
} from "../src/map/markers";
import { LEISURE_GLYPH } from "../src/map/leisureGlyphs";
import { markerState } from "../src/map/bridge";
import type { LeisurePlace } from "../src/api/types";
import { C } from "../src/theme/tokens";
import type {
  Auction,
  ComplexMarker,
  RegionMarker,
  School,
} from "../src/api/types";

const region: RegionMarker = {
  kind: "region",
  region_code: "2635010500",
  name: "우동",
  lat: 35.16,
  lng: 129.16,
  transaction_count: 1280,
  summary: { median_price_per_pyeong: 32000000 },
};
const complex = (latest: Partial<ComplexMarker["latest"]>): ComplexMarker => ({
  kind: "complex",
  complex_id: "c1",
  name: "해운대아이파크",
  lat: 35.15,
  lng: 129.14,
  transaction_count: 21,
  latest: {
    deal_type: "sale",
    price: 1450000000,
    exclusive_area_pyeong: 25.7,
    supply_area_pyeong: 34,
    contract_date: "2026-08-14",
    ...latest,
  },
});

describe("마커 글자", () => {
  it("구·동 마커는 지역명 / 평당가 / 건수", () => {
    expect(markerLines(region, "평")).toEqual({
      title: "우동",
      amount: "평당 3,200만",
      sub: "1,280건",
    });
  });
  it("월세 구·동 마커는 보증금·월세 중위값", () => {
    const m = {
      ...region,
      summary: { median_deposit: 50000000, median_monthly_rent: 800000 },
    };
    expect(markerLines(m, "평").amount).toBe("보증금 5,000 · 월 80");
  });
  it("단지 매매는 금액 / 공급 평형 · 계약월", () => {
    expect(markerLines(complex({}), "평")).toMatchObject({
      amount: "14.5억",
      sub: "34평형(전용 25.7평) · '26.08",
    });
  });
  it("공급 평형이 없으면 전용임을 밝힌다", () => {
    expect(markerLines(complex({ supply_area_pyeong: null }), "평").sub).toBe(
      "전용 25.7평 · '26.08",
    );
  });
  it("전세·월세 단지 표기", () => {
    expect(
      markerLines(
        complex({ deal_type: "jeonse", price: null, deposit: 500000000 }),
        "평",
      ).amount,
    ).toBe("전세 5억");
    expect(
      markerLines(
        complex({
          deal_type: "monthly",
          price: null,
          deposit: 50000000,
          monthly_rent: 800000,
        }),
        "평",
      ).amount,
    ).toBe("5,000/80");
  });
  it("㎡ 단위로 바꿔 표시한다", () => {
    expect(markerLines(complex({}), "㎡").sub).toBe(
      "112㎡형(전용 85㎡) · '26.08",
    );
  });
});

describe("단지 마커 대표 평형(typical)", () => {
  type Typical = NonNullable<ComplexMarker["typical"]>;
  const withTypical = (
    t: Partial<Typical>,
    latest: Partial<ComplexMarker["latest"]> = {},
  ): ComplexMarker => ({
    ...complex(latest),
    typical: {
      exclusive_area_m2: 84.97,
      exclusive_area_pyeong: 25.7,
      supply_area_pyeong: 34,
      transaction_count: 9,
      avg_price: 1412000000,
      avg_deposit: null,
      avg_monthly_rent: null,
      ...t,
    },
  });

  it("매매는 공급 평형과 평균가", () => {
    expect(markerLines(withTypical({}), "평")).toEqual({
      title: "",
      amount: "14.1억",
      sub: "34평형(전용 25.7평)",
    });
  });
  it("공급 평형이 없으면 전용 평", () => {
    expect(
      markerLines(withTypical({ supply_area_pyeong: null }), "평").sub,
    ).toBe("전용 25.7평");
  });
  it("㎡ 단위", () => {
    expect(markerLines(withTypical({}), "㎡").sub).toBe("112㎡형(전용 85㎡)");
    expect(
      markerLines(withTypical({ supply_area_pyeong: null }), "㎡").sub,
    ).toBe("전용 85㎡");
  });
  it("전세는 평균 보증금", () => {
    const m = withTypical(
      { avg_price: null, avg_deposit: 320000000 },
      { deal_type: "jeonse", price: null, deposit: 500000000 },
    );
    expect(markerLines(m, "평")).toMatchObject({
      amount: "전세 3.2억",
      sub: "34평형(전용 25.7평)",
    });
  });
  it("월세는 평균 보증금/월세", () => {
    const m = withTypical(
      { avg_price: null, avg_deposit: 30000000, avg_monthly_rent: 650000 },
      {
        deal_type: "monthly",
        price: null,
        deposit: 50000000,
        monthly_rent: 800000,
      },
    );
    expect(markerLines(m, "평")).toMatchObject({
      amount: "3,000/65",
      sub: "34평형(전용 25.7평)",
    });
  });
  it("typical이 없거나 null이면 최근 거래로 표시한다", () => {
    expect(markerLines({ ...complex({}), typical: null }, "평")).toMatchObject({
      amount: "14.5억",
      sub: "34평형(전용 25.7평) · '26.08",
    });
  });
  it("거래유형에 맞는 평균값이 없으면 최근 거래로 표시한다", () => {
    expect(markerLines(withTypical({ avg_price: null }), "평").amount).toBe(
      "14.5억",
    );
  });
});

describe("런타임에 넘기는 마커", () => {
  it("선택된 마커는 회남색과 가장 높은 우선순위를 가진다", () => {
    const [r, c] = markerItems([region, complex({})], "apartment", "평", "c1");
    expect(c).toMatchObject({
      id: "c1",
      color: "#464B71",
      rank: 0,
      lat: 35.15,
      lng: 129.14,
      amount: "14.5억",
    });
    expect(r).toMatchObject({
      color: "#3E64A0",
      region: true,
      rank: 1,
      title: "우동",
    });
  });
  it("거래가 많은 단지가 먼저 자리를 잡는다", () => {
    const [many, few] = markerItems(
      [complex({}), { ...complex({}), complex_id: "c2", transaction_count: 1 }],
      "villa",
      "평",
      null,
    );
    expect(many.rank).toBeLessThan(few.rank);
    expect(many.color).toBe("#B0506B");
  });
});

const today = new Date("2026-11-02T00:00:00+09:00");
const a1: Auction = {
  id: "a1",
  source: "court",
  case_no: "2026타경1234",
  court_name: "부산지방법원",
  title: null,
  usage: "아파트",
  property_group: "apartment",
  address: "부산광역시 해운대구 우동 1",
  lat: 35.15,
  lng: 129.14,
  location_precise: true,
  complex_id: "c1",
  appraisal_price: 520000000,
  min_price: 360000000,
  min_price_ratio: 69,
  deposit: null,
  fail_count: 1,
  sale_date: "2026-11-14",
  bid_start_at: null,
  bid_end_at: null,
  land_area_m2: null,
  land_area_pyeong: null,
  building_area_m2: null,
  building_area_pyeong: null,
  is_share: false,
  status: null,
  is_closed: false,
};
const a2: Auction = {
  ...a1,
  id: "a2",
  complex_id: null,
  lat: 35.2,
  lng: 129.2,
};
const complexMarker = (id: string) => ({ ...complex({}), complex_id: id });

describe("경매 마커", () => {
  it("경매는 흰 바탕 변형으로, 좌표 없는 물건은 빼고 만든다", () => {
    const items = auctionItems(
      [
        { ...a1, complex_id: null },
        { ...a2, lat: null, lng: null },
      ],
      [],
      null,
      today,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "auction:a1",
      auction: true,
      amount: "⚖ 3.6억",
      sub: "감정가의 69%",
      color: "#B02A22",
      lat: 35.15,
      lng: 129.14,
    });
    expect(items[0].attach).toBeUndefined();
  });
  it("단지 마커가 있으면 그 옆에 붙인다", () => {
    const [item] = auctionItems([a1], [complexMarker("c1")], null, today);
    expect(item).toMatchObject({
      id: "auction:a1",
      attach: "c1",
      amount: "⚖ 3.6억",
    });
  });
  it("단지 마커가 없고 그 단지 경매가 1건이면 자기 좌표에 둔다", () => {
    const items = auctionItems([a1, a2], [complexMarker("c9")], null, today);
    expect(items.map((i) => i.id)).toEqual(["auction:a1", "auction:a2"]);
    expect(items.every((i) => i.attach === undefined)).toBe(true);
    expect(items[0]).toMatchObject({ lat: 35.15, lng: 129.14 });
  });
  it("경매 탭(단지 마커 없음)에서도 같은 단지 여러 건은 첫 물건 좌표에 하나로 합친다", () => {
    const items = auctionItems(
      [
        a1,
        a2,
        { ...a1, id: "a3", lat: 35.16, lng: 129.15, min_price: 300000000 },
      ],
      [],
      null,
      today,
    );
    expect(items.map((i) => i.id)).toEqual(["auction-group:c1", "auction:a2"]);
    expect(items[0]).toMatchObject({
      auction: true,
      amount: "⚖ 2건",
      sub: "최저 3억",
      lat: 35.15,
      lng: 129.14,
    });
    expect(items[0].attach).toBeUndefined();
  });
  it("단지 마커가 있으면 그 옆에 붙이고, 같은 단지 여러 건은 하나로 합친다", () => {
    const items = auctionItems(
      [a1, { ...a1, id: "a3", min_price: 300000000 }],
      [complexMarker("c1")],
      null,
      today,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "auction-group:c1",
      auction: true,
      attach: "c1",
      amount: "⚖ 2건",
      sub: "최저 3억",
      lat: 35.15,
      lng: 129.14,
    });
  });
  it("묶음을 선택하면 회남색과 가장 높은 우선순위를 가진다", () => {
    const [g] = auctionItems(
      [a1, { ...a1, id: "a3" }],
      [complexMarker("c1")],
      "auction-group:c1",
      today,
    );
    expect(g).toMatchObject({ color: "#464B71", rank: 0 });
  });
  it("선택된 경매는 고르지 않은 단지 가격 마커(파랑 칸)와 다른 색이다", () => {
    const [a] = auctionItems([a1], [], "auction:a1", today);
    expect(a.color).not.toBe(C.accent);
  });
  it("선택된 경매는 회남색과 가장 높은 우선순위를 가진다", () => {
    const [a] = auctionItems([a1], [], "auction:a1", today);
    expect(a).toMatchObject({ color: "#464B71", rank: 0 });
  });
  it("경매는 실거래보다 뒤에, 서버 순서대로 자리를 잡는다", () => {
    const [first, second] = auctionItems([a1, a2], [], null, today);
    expect(first.rank).toBeGreaterThan(3);
    expect(second.rank).toBeLessThan(4);
    expect(first.rank).toBeLessThan(second.rank);
  });
});

const hs: School = {
  id: "h1",
  name: "해운대여자고등학교",
  kind: "고등학교",
  level: "high",
  foundation: "공립",
  coed: "여",
  address: "부산광역시 해운대구 우동 1",
  lat: 35.16,
  lng: 129.15,
  tel: null,
  homepage: null,
  opened_on: null,
  distance_m: null,
};
const es: School = {
  ...hs,
  id: "e1",
  name: "우동초등학교",
  kind: "초등학교",
  level: "elementary",
};

describe("학교 마커", () => {
  it("학교는 줄인 이름과 레벨 색으로, 좌표 없는 학교는 빼고 만든다", () => {
    const items = schoolItems([hs, { ...es, lat: null, lng: null }], null);
    expect(items).toEqual([
      expect.objectContaining({
        id: "school:h1",
        school: "high",
        amount: "해운대여고",
        title: "",
        sub: "",
        region: false,
        color: "#5B3FA0",
        rank: 5,
      }),
    ]);
  });
  it("런타임이 그릴 수 있게 도형 글자와 모양을 함께 싣는다", () => {
    expect(schoolItems([hs, es], null).map((i) => [i.badge, i.shape])).toEqual([
      ["고", "diamond"],
      ["초", "circle"],
    ]);
  });
  it("선택된 학교는 rank 0이고 색은 그대로다", () => {
    expect(schoolItems([hs], "school:h1")[0]).toMatchObject({
      rank: 0,
      color: "#5B3FA0",
    });
  });
});


const fun = (over: Partial<LeisurePlace> = {}): LeisurePlace => ({
  id: "k1",
  kind: "karaoke",
  name: "스타노래연습장",
  category: "노래방",
  address: "부산 부산진구 1",
  phone: null,
  lat: 35.157,
  lng: 129.059,
  place_url: null,
  image: null,
  ...over,
});

describe("놀거리 마커", () => {
  it("놀거리는 업종 그림과 가게 이름으로, 좌표에 그린다", () => {
    const [m] = leisureItems([fun()], null);
    expect(m).toMatchObject({
      id: "leisure:k1",
      lat: 35.157,
      lng: 129.059,
      amount: "스타노래연습장",
      leisure: "karaoke",
      glyph: LEISURE_GLYPH.karaoke,
    });
    expect(m.rank).toBeGreaterThan(0);
  });
  it("고른 놀거리는 가장 먼저 자리를 잡는다", () => {
    const items = leisureItems([fun(), fun({ id: "k2", kind: "bowling" })], "leisure:k2");
    expect(items.find((i) => i.id === "leisure:k2")!.rank).toBe(0);
    expect(items.find((i) => i.id === "leisure:k1")!.rank).toBeGreaterThan(0);
  });
  it("업종마다 그림이 있다", () => {
    for (const kind of ["pc_room", "karaoke", "board_game", "escape_room", "billiards", "bowling"] as const)
      expect(LEISURE_GLYPH[kind]).toMatch(/^<(path|circle|rect|line|polyline)/);
  });
  it("지도 상태에 놀거리 마커가 실린다", () => {
    const state = markerState({
      markers: [],
      leisure: [fun()],
      property: "apartment",
      selected: null,
      unit: "평",
      base: "normal",
      cadastral: false,
      initial: { lat: 35.15, lng: 129.05, zoom: 15, bbox: [129, 35, 129.1, 35.2] },
      onEvent: () => {},
    });
    expect(state.items.map((i) => i.id)).toContain("leisure:k1");
  });
});
