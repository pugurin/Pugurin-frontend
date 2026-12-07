import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ApiClient } from "../src/api/client";
import { Repository } from "../src/api/repository";
import type {
  AgentReply,
  AuctionRecommendation,
  ComplexRecommendation,
} from "../src/api/agent";
import {
  AgentChatScreen,
  conditionLabels,
  recommendationBBox,
} from "../src/screens/AgentChatScreen";

afterEach(cleanup);

const COMPLEX: ComplexRecommendation = {
  kind: "complex",
  complex_id: "cx-1",
  name: "해운대단지",
  lat: 35.16,
  lng: 129.16,
  reason: "최근 매매 4억 7천",
  latest: {
    deal_type: "sale",
    price: 470000000,
    deposit: null,
    monthly_rent: null,
    exclusive_area_pyeong: 32.1,
    supply_area_pyeong: 41,
    floor: 12,
    contract_date: "2026-10-14",
  },
};
const AUCTION: AuctionRecommendation = {
  kind: "auction",
  auction_id: "court:1",
  title: "수영 경매 아파트",
  address: "부산 수영구",
  lat: 35.18,
  lng: 129.12,
  reason: "감정가의 64%",
  property_group: "apartment",
  min_price: 310000000,
  appraisal_price: 484000000,
  min_price_ratio: 64,
  sale_date: "2026-12-18",
};
const reply = (recs: AgentReply["recommendations"]): AgentReply => ({
  conversation_id: "c1",
  reply: "찾아봤어요",
  recommendations: recs,
  needs_more_info: false,
  applied_conditions: { region: "해운대구" },
});
const api = (fetcher: typeof fetch) =>
  new Repository("api", new ApiClient("http://api", "d", fetcher));
const ok = (data: AgentReply) =>
  api(async () => new Response(JSON.stringify({ data })));
const props = (repo: Repository) => ({
  repo,
  onBack: vi.fn(),
  onComplex: vi.fn(),
  onAuction: vi.fn(),
  onShowAll: vi.fn(),
  onKeep: vi.fn(),
  onConditions: vi.fn(),
});
const ask = (text: string) => {
  fireEvent.change(screen.getByPlaceholderText("어디에 어떤 집을 찾으세요?"), {
    target: { value: text },
  });
  fireEvent.click(screen.getByLabelText("보내기"));
};

describe("AgentChatScreen", () => {
  it("shows example chips first and sends on tap", async () => {
    const p = props(new Repository("sample", new ApiClient("x", "d")));
    render(<AgentChatScreen {...p} />);
    fireEvent.click(screen.getByText("해운대 5억 이하 아파트"));
    expect(
      screen.getAllByText("해운대 5억 이하 아파트").length,
    ).toBeGreaterThan(0);
    expect(await screen.findByText(/샘플 응답이에요/)).toBeTruthy();
    expect(screen.queryByText("부산진구 경매 아파트")).toBeNull();
  });

  it("complex card opens complex", async () => {
    const p = props(ok(reply([COMPLEX, AUCTION])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    fireEvent.click(await screen.findByText("해운대단지"));
    expect(p.onComplex).toHaveBeenCalledTimes(1);
    expect(p.onComplex).toHaveBeenCalledWith("cx-1");
    // 카드로 나가기 전에 대화를 맡겨 둔다
    expect(p.onKeep).toHaveBeenCalledTimes(1);
    expect(p.onKeep.mock.calls[0][0].turns).toHaveLength(2);
  });

  it("restores kept conversation", () => {
    const p = props(ok(reply([])));
    render(
      <AgentChatScreen
        {...p}
        initial={{
          turns: [
            { role: "user", id: "0", text: "해운대 아파트" },
            { role: "agent", id: "1", reply: reply([COMPLEX]) },
          ],
          conversationId: "c1",
        }}
      />,
    );
    expect(screen.getByText("해운대 아파트")).toBeTruthy();
    expect(screen.getByText("해운대단지")).toBeTruthy();
    expect(screen.queryByText("부산진구 경매 아파트")).toBeNull();
  });

  it("null-coord auction card renders and opens", async () => {
    const p = props(ok(reply([{ ...AUCTION, lat: null, lng: null }])));
    render(<AgentChatScreen {...p} />);
    ask("수영");
    fireEvent.click(await screen.findByText("수영 경매 아파트"));
    expect(p.onAuction).toHaveBeenCalledWith({
      id: "court:1",
      lat: null,
      lng: null,
    });
  });

  it("hides show all when fewer than two places have coords", async () => {
    const p = props(ok(reply([COMPLEX, { ...AUCTION, lat: null, lng: null }])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    await screen.findByText("해운대단지");
    expect(screen.queryByText("지도에서 모두 보기")).toBeNull();
  });

  it("hides show all when every place is the same point", async () => {
    const p = props(
      ok(reply([COMPLEX, { ...AUCTION, lat: COMPLEX.lat, lng: COMPLEX.lng }])),
    );
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    await screen.findByText("해운대단지");
    expect(screen.queryByText("지도에서 모두 보기")).toBeNull();
  });

  it("leaving through a card or show all hands over the AI search conditions first", async () => {
    const p = props(ok(reply([COMPLEX, AUCTION])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    fireEvent.click(await screen.findByText("해운대단지"));
    expect(p.onConditions).toHaveBeenCalledWith({ region: "해운대구" });
    expect(p.onConditions.mock.invocationCallOrder[0]).toBeLessThan(
      p.onComplex.mock.invocationCallOrder[0],
    );
    fireEvent.click(screen.getByText("지도에서 모두 보기"));
    expect(p.onConditions).toHaveBeenCalledTimes(2);
  });

  it("auction card opens auction", async () => {
    const p = props(ok(reply([COMPLEX, AUCTION])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    fireEvent.click(await screen.findByText("수영 경매 아파트"));
    expect(p.onAuction).toHaveBeenCalledWith({
      id: "court:1",
      lat: 35.18,
      lng: 129.12,
    });
  });

  it("renders reply without cards", async () => {
    const p = props(ok(reply([])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    expect(await screen.findByText("찾아봤어요")).toBeTruthy();
    expect(screen.queryByText("실거래")).toBeNull();
    expect(screen.queryByText("경매")).toBeNull();
    expect(screen.queryByText("지도에서 모두 보기")).toBeNull();
  });

  it("show all moves map", async () => {
    const p = props(ok(reply([COMPLEX, AUCTION])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    fireEvent.click(await screen.findByText("지도에서 모두 보기"));
    expect(p.onShowAll).toHaveBeenCalledTimes(1);
    expect(p.onShowAll.mock.calls[0][0].map((r: any) => r.kind)).toEqual([
      "complex",
      "auction",
    ]);
  });

  it("condition labels are korean", () => {
    expect(
      conditionLabels({
        region: "해운대구",
        property_type: "apartment",
        deal_type: "jeonse",
        price_max: 500000000,
        deposit_min: 200000000,
        exclusive_area_pyeong_min: 30,
        exclusive_area_pyeong_max: 39,
        exclude_share: true,
      }),
    ).toEqual([
      "해운대구",
      "아파트",
      "전세",
      "5억 이하",
      "2억 이상",
      "30평 이상",
      "39평 이하",
    ]);
    expect(conditionLabels(null)).toEqual([]);
  });

  it("condition labels skip nulls like the backend sends", () => {
    expect(
      conditionLabels({
        region: "수영구",
        property_type: "officetel",
        deal_type: "monthly",
        price_min: null,
        price_max: null,
        deposit_max: 30000000,
        monthly_rent_min: null,
        monthly_rent_max: 800000,
        exclusive_area_pyeong_min: null,
        exclusive_area_pyeong_max: null,
      }),
    ).toEqual(["수영구", "오피스텔", "월세", "3,000만 이하", "80만 이하"]);
  });

  it("bbox skips null coords", () => {
    expect(
      recommendationBBox([COMPLEX, { ...AUCTION, lat: null, lng: null }]),
    ).toEqual([129.16, 35.16, 129.16, 35.16]);
    expect(recommendationBBox([{ ...AUCTION, lat: null, lng: null }])).toBe(
      null,
    );
  });

  it("not_ready shows notice without retry", async () => {
    const p = props(api(async () => new Response("{}", { status: 404 })));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    expect(await screen.findByText("AI 추천은 준비 중이에요")).toBeTruthy();
    expect(screen.queryByText("다시 보내기")).toBeNull();
  });

  it("unavailable shows retry", async () => {
    let calls = 0;
    const p = props(
      api(async () => {
        calls++;
        return new Response(
          JSON.stringify({
            error: { code: "SOURCE_UNAVAILABLE", message: "장애" },
          }),
          { status: 503 },
        );
      }),
    );
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    fireEvent.click(await screen.findByText("다시 보내기"));
    await waitFor(() => expect(calls).toBe(2));
  });

  it("input disabled while loading", async () => {
    const p = props(api(() => new Promise<Response>(() => {})));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    expect(await screen.findByText("찾는 중…")).toBeTruthy();
    const btn = screen.getByLabelText("보내기");
    expect(
      btn.getAttribute("aria-disabled") === "true" ||
        btn.hasAttribute("disabled"),
    ).toBe(true);
  });

  it("closing keeps the conversation; new chat clears it", async () => {
    const p = props(ok(reply([COMPLEX])));
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    await screen.findByText("찾아봤어요");
    fireEvent.click(screen.getByLabelText("뒤로 가기"));
    expect(p.onBack).toHaveBeenCalled();
    expect(p.onKeep.mock.calls.at(-1)![0].turns).toHaveLength(2);
    fireEvent.click(screen.getByText("새 대화"));
    expect(screen.queryByText("찾아봤어요")).toBeNull();
    expect(screen.queryByText("새 대화")).toBeNull();
  });

  it("asks not to type personal info", () => {
    render(<AgentChatScreen {...props(ok(reply([])))} />);
    expect(
      screen.getByText("이름·전화번호 같은 개인정보는 적지 마세요"),
    ).toBeTruthy();
  });

  it("monthly rent shows deposit and rent", async () => {
    const monthly: ComplexRecommendation = {
      ...COMPLEX,
      latest: {
        ...COMPLEX.latest,
        deal_type: "monthly",
        price: null,
        deposit: 10000000,
        monthly_rent: 500000,
      },
    };
    render(<AgentChatScreen {...props(ok(reply([monthly])))} />);
    ask("해운대 월세");
    expect(await screen.findByText(/^1,000만 \/ 50만 · /)).toBeTruthy();
  });

  it("condition labels cover the backend #79·#80 filters", () => {
    expect(
      conditionLabels({
        region: "해운대구",
        price_max: 500000000,
        build_year_min: 2015,
        build_year_max: 2020,
        household_min: 500,
        station_within_m: 500,
        elementary_within_m: 300,
        assigned_elementary: "해운대초등학교",
        general_hospital_within_m: 2000,
        sort: "newest_build",
      }),
    ).toEqual([
      "해운대구",
      "5억 이하",
      "2015년 이후 준공",
      "2020년 이전 준공",
      "500세대 이상",
      "역 500m 이내",
      "초등학교 300m 이내",
      "해운대초등학교 학구",
      "종합병원 2km 이내",
      "신축순",
    ]);
    expect(
      conditionLabels({ station_within_m: 1500, sort: "price_asc" }),
    ).toEqual(["역 1.5km 이내", "낮은 가격순"]);
    // 모르는 정렬 값이나 null은 칩을 만들지 않는다
    expect(
      conditionLabels({
        sort: "mystery",
        build_year_min: null,
        region: "수영구",
      }),
    ).toEqual(["수영구"]);
  });

  it("condition labels skip keys the app does not know", () => {
    expect(
      conditionLabels({
        region: "해운대구",
        unknown_filter: 3,
        price_max: 500000000,
      }),
    ).toEqual(["해운대구", "5억 이하"]);
  });

  it("long rate limit hides retry", async () => {
    const p = props(
      api(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "RATE_LIMITED",
                message: "내일 다시 시도해 주세요",
              },
            }),
            { status: 429, headers: { "Retry-After": "40000" } },
          ),
      ),
    );
    render(<AgentChatScreen {...p} />);
    ask("해운대");
    expect(await screen.findByText("내일 다시 시도해 주세요")).toBeTruthy();
    expect(screen.queryByText("다시 보내기")).toBeNull();
  });
});
