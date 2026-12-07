import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { toPicks, type Recommendation } from "../src/api/agent";
import { pickItems } from "../src/map/markers";
import { C } from "../src/theme/tokens";
import { markerState } from "../src/map/bridge";
import { MapHome } from "../src/screens/MapHome";
import { DEFAULT_FILTERS } from "../src/state/market";
import type { Repository } from "../src/api/repository";
import type { MapProps } from "../src/map/types";

vi.mock("expo-location", () => ({}));
vi.mock("../src/screens/MarketSheets", () => ({
  ComplexContent: () => null,
  RegionContent: () => null,
}));
// MapCanvas 목: 받은 추천 표시 수를 보여 주고, 버튼으로 추천 마커를 누른다
vi.mock("../src/map/MapCanvas", () => ({
  default: (p: MapProps) => (
    <div>
      <p data-testid="canvas-picks">{p.picks?.length ?? 0}</p>
      <button
        onClick={() =>
          p.onEvent({ type: "marker", id: "pick:auction:court:1" })
        }
      >
        추천 마커 누르기
      </button>
      <p data-testid="canvas-command">{JSON.stringify(p.command ?? null)}</p>
    </div>
  ),
}));
afterEach(cleanup);

const RECS: Recommendation[] = [
  {
    kind: "complex",
    complex_id: "cx-1",
    name: "해운대단지",
    lat: 35.16,
    lng: 129.16,
    reason: "",
    latest: {
      deal_type: "sale",
      price: 470000000,
      deposit: null,
      monthly_rent: null,
      exclusive_area_pyeong: 25.7,
      supply_area_pyeong: 34,
      floor: 3,
      contract_date: "2026-10-01",
    },
  },
  {
    kind: "auction",
    auction_id: "court:1",
    title: "수영 경매",
    address: "부산 수영구",
    lat: 35.18,
    lng: 129.12,
    reason: "",
    property_group: "apartment",
    min_price: 310000000,
    appraisal_price: 484000000,
    min_price_ratio: 64,
    sale_date: null,
  },
  {
    kind: "auction",
    auction_id: "court:2",
    title: "좌표 없는 경매",
    address: "부산",
    lat: null,
    lng: null,
    reason: "",
    property_group: "apartment",
    min_price: 1,
    appraisal_price: 1,
    min_price_ratio: 100,
    sale_date: null,
  },
];

describe("AI 추천 지도 표시", () => {
  it("toPicks shows deposit and rent for monthly", () => {
    const [pick] = toPicks([
      {
        ...(RECS.find((r) => r.kind === "complex") as Recommendation & {
          kind: "complex";
        }),
        latest: {
          deal_type: "monthly",
          price: null,
          deposit: 10000000,
          monthly_rent: 500000,
          exclusive_area_pyeong: 10,
          supply_area_pyeong: null,
          floor: 3,
          contract_date: "2026-10-01",
        },
      },
    ]);
    expect(pick.price).toBe("1,000만 / 50만");
  });

  it("toPicks numbers places and skips missing coords", () => {
    expect(toPicks(RECS)).toEqual([
      {
        kind: "complex",
        id: "cx-1",
        n: 1,
        lat: 35.16,
        lng: 129.16,
        name: "해운대단지",
        price: "4.7억",
      },
      {
        kind: "auction",
        id: "court:1",
        n: 2,
        lat: 35.18,
        lng: 129.12,
        name: "수영 경매",
        price: "최저 3.1억",
      },
    ]);
  });

  it("pickItems draws highlighted markers that never shrink", () => {
    const items = pickItems(toPicks(RECS));
    expect(items.map((i) => i.id)).toEqual([
      "pick:complex:cx-1",
      "pick:auction:court:1",
    ]);
    expect(items[0]).toMatchObject({
      pick: true,
      title: "AI 추천 1",
      amount: "4.7억",
      sub: "해운대단지",
    });
    // 선택(0)보다는 뒤, 다른 마커보다는 먼저 자리를 잡는다
    for (const i of items) {
      expect(i.rank).toBeGreaterThan(0);
      expect(i.rank).toBeLessThan(1);
    }
  });

  it("추천 마커는 새 팔레트의 민트로 칠한다(파랑 단지 칸·회남색 선택과 갈리게)", () => {
    const [item] = pickItems(toPicks(RECS));
    expect(item.color).toBe(C.mint);
    expect(item.color).not.toBe(C.accent);
    expect(item.color).not.toBe(C.ink);
  });

  it("markerState sends picks to the runtime", () => {
    const state = markerState({
      markers: [],
      property: "apartment",
      unit: "평",
      selected: null,
      picks: toPicks(RECS),
    } as unknown as MapProps);
    expect(state.items.filter((i) => i.id.startsWith("pick:"))).toHaveLength(2);
  });
});

function setup(extra: Partial<React.ComponentProps<typeof MapHome>> = {}) {
  render(
    <MapHome
      repo={
        {
          mode: "api",
          markers: async () => ({ data: { markers: [] }, meta: {} }),
          auctions: async () => ({ data: [], meta: {} }),
        } as unknown as Repository
      }
      filters={DEFAULT_FILTERS}
      onFilters={() => {}}
      onSearch={() => {}}
      onFilter={() => {}}
      onList={() => {}}
      onDate={() => {}}
      unit="평"
      onUnit={() => {}}
      base="normal"
      onBase={() => {}}
      cadastral={false}
      onCadastral={() => {}}
      onHelp={() => {}}
      notify={() => {}}
      onMeta={() => {}}
      {...extra}
    />,
  );
}

describe("MapHome의 AI 추천 표시", () => {
  it("passes picks to the map, moves to them and shows a clear chip", () => {
    const onClearPicks = vi.fn();
    setup({ picks: { items: toPicks(RECS), nonce: 1 }, onClearPicks });
    expect(screen.getByTestId("canvas-picks").textContent).toBe("2");
    const cmd = JSON.parse(screen.getByTestId("canvas-command").textContent!);
    expect(cmd.bbox).toEqual([129.12, 35.16, 129.16, 35.18]);
    fireEvent.click(screen.getByLabelText("AI 추천 표시 지우기"));
    expect(onClearPicks).toHaveBeenCalledTimes(1);
    expect(screen.getByText("AI 추천 2곳")).toBeTruthy();
  });

  it("pressing a pick marker opens that place", () => {
    const onPick = vi.fn();
    setup({ picks: { items: toPicks(RECS), nonce: 1 }, onPick });
    fireEvent.click(screen.getByText("추천 마커 누르기"));
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "auction", id: "court:1" }),
    );
  });

  it("no chip without picks", () => {
    setup();
    expect(screen.queryByLabelText("AI 추천 표시 지우기")).toBeNull();
  });
});
