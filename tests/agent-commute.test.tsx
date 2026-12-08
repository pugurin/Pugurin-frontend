// AI 추천: 직장(기준 장소)까지 걸리는 시간, 조건을 넓혀 찾은 카드 표시, AI에서 연 상세의 출퇴근 칸
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ApiClient } from "../src/api/client";
import { Repository } from "../src/api/repository";
import {
  sampleAgentReply,
  type AgentReply,
  type ComplexRecommendation,
} from "../src/api/agent";
import {
  AgentChatScreen,
  commuteText,
  conditionLabels,
  noteParts,
} from "../src/screens/AgentChatScreen";
import { CommuteScreen, CommuteSection } from "../src/screens/Commute";
import {
  CommuteProvider,
  type CommuteApi,
  type Place,
} from "../src/state/commute";

afterEach(cleanup);

const SCHOOL = "부산소프트웨어마이스터고등학교";
const COMMUTE = {
  place_name: SCHOOL,
  place_lat: 35.19,
  place_lng: 128.9,
  mode: "transit" as const,
  minutes: 24,
  transfer_count: 1,
};
const COMPLEX: ComplexRecommendation = {
  kind: "complex",
  complex_id: "cx-1",
  name: "명지단지",
  lat: 35.09,
  lng: 128.91,
  reason: "부산소마고까지 대중교통 24분",
  latest: {
    deal_type: "jeonse",
    price: null,
    deposit: 250000000,
    monthly_rent: null,
    exclusive_area_pyeong: 25.1,
    supply_area_pyeong: 33,
    floor: 7,
    contract_date: "2026-10-14",
  },
  commute: COMMUTE,
};
const reply = (recs: ComplexRecommendation[]): AgentReply => ({
  conversation_id: "c1",
  reply: "찾아봤어요",
  recommendations: recs,
  needs_more_info: false,
  applied_conditions: {
    region: SCHOOL,
    deal_type: "jeonse",
    near_place: SCHOOL,
    commute_mode: "transit",
    commute_minutes_max: 30,
  },
  place: { name: SCHOOL, lat: 35.19, lng: 128.9 },
});
const ok = (data: AgentReply) =>
  new Repository(
    "api",
    new ApiClient(
      "http://api",
      "d",
      async () => new Response(JSON.stringify({ data })),
    ),
  );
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

describe("통근 시간 글자", () => {
  it("대중교통·걷기를 구분하고 환승을 붙인다", () => {
    expect(commuteText(COMMUTE)).toBe(`${SCHOOL}까지 대중교통 24분 · 환승 1번`);
    expect(
      commuteText({
        ...COMMUTE,
        mode: "walk",
        minutes: 9,
        transfer_count: null,
      }),
    ).toBe(`${SCHOOL}까지 걸어서 9분`);
    expect(commuteText({ ...COMMUTE, transfer_count: 0 })).toBe(
      `${SCHOOL}까지 대중교통 24분 · 환승 없음`,
    );
  });
});

describe("조건 칩", () => {
  it("기준 장소와 시간을 한 칩으로, 지역 칩과 겹치지 않게", () => {
    const labels = conditionLabels(reply([]).applied_conditions);
    expect(labels).toContain(`${SCHOOL}까지 대중교통 30분 이내`);
    expect(labels.filter((l) => l === SCHOOL)).toHaveLength(0);
    expect(labels).toContain("전세");
  });
  it("시간 없이 장소만이면 '가까운 곳'", () => {
    const labels = conditionLabels({
      region: SCHOOL,
      near_place: SCHOOL,
      commute_mode: "walk",
      commute_minutes_max: null,
    });
    expect(labels).toContain(`${SCHOOL}에서 걸어서 가까운 곳`);
  });
});

describe("추천 카드", () => {
  it("직장까지 걸리는 시간을 보여 주고 누르면 시간도 같이 넘긴다", async () => {
    const p = props(ok(reply([COMPLEX])));
    render(<AgentChatScreen {...p} />);
    ask("부산소마고에서 대중교통 30분 전세 3억");
    expect(
      await screen.findByText(`${SCHOOL}까지 대중교통 24분 · 환승 1번`),
    ).toBeTruthy();
    fireEvent.click(screen.getByText("명지단지"));
    expect(p.onComplex).toHaveBeenCalledWith("cx-1", COMMUTE);
  });

  it("조건을 넓혀 찾은 카드는 '이 조건 거래 없음'을 표시한다", async () => {
    const note = "이 조건 거래 없음 · 가격 범위를 30% 넓혀 찾았어요";
    const p = props(ok(reply([{ ...COMPLEX, commute: null, note }])));
    render(<AgentChatScreen {...p} />);
    ask("명지 전세 1억");
    expect(await screen.findByText("이 조건 거래 없음")).toBeTruthy();
    expect(screen.getByText("가격 범위를 30% 넓혀 찾았어요")).toBeTruthy();
    expect(screen.queryByText(/환승 1번/)).toBeNull();
  });
});

describe("넓혀 찾은 이유 글자", () => {
  it("배지는 늘 같은 글로, 설명은 앞 글을 빼고 보여 준다", () => {
    expect(
      noteParts("이 조건 거래 없음 · 가격 범위를 30% 넓혀 찾았어요"),
    ).toEqual({
      badge: "이 조건 거래 없음",
      why: "가격 범위를 30% 넓혀 찾았어요",
    });
    // 백엔드 글 형식이 바뀌어도 배지가 깨지지 않는다
    expect(noteParts("가격 범위를 넓혀 찾았어요")).toEqual({
      badge: "이 조건 거래 없음",
      why: "가격 범위를 넓혀 찾았어요",
    });
    expect(noteParts("이 조건 거래 없음")).toEqual({
      badge: "이 조건 거래 없음",
      why: "",
    });
    expect(noteParts(null)).toBeNull();
  });
});

describe("샘플 모드", () => {
  it("'N분'을 말하면 샘플 직장까지 시간을 붙인다", () => {
    const { data } = sampleAgentReply("해운대역에서 대중교통 30분 5억", null);
    const complexes = data.recommendations.filter((r) => r.kind === "complex");
    expect(complexes.length).toBeGreaterThan(0);
    for (const c of complexes)
      expect(c.kind === "complex" && c.commute?.mode).toBe("transit");
    expect(data.place?.name).toBeTruthy();
  });
});

describe("AI에서 연 상세의 출퇴근 칸", () => {
  const HOME: Place = { name: "명지단지", lat: 35.09, lng: 128.91 };
  const sample = new Repository("sample", new ApiClient("x", "d"));
  const wrap = (ui: React.ReactElement, value: Partial<CommuteApi> = {}) => {
    const commute: CommuteApi = {
      workplace: null,
      pickWorkplace: vi.fn(),
      clearWorkplace: vi.fn(),
      openRoute: vi.fn(),
      ...value,
    };
    render(<CommuteProvider value={commute}>{ui}</CommuteProvider>);
    return commute;
  };
  const aiPlace = {
    complexId: "cx-1",
    place: { name: SCHOOL, lat: 35.19, lng: 128.9 },
  };

  it("직장을 저장하지 않았어도 AI가 찾은 장소까지 시간을 보여 준다", async () => {
    const c = wrap(
      <CommuteSection repo={sample} home={HOME} complexId="cx-1" />,
      { aiPlace },
    );
    expect(await screen.findByText(`${SCHOOL}까지`)).toBeTruthy();
    expect(screen.getByText("AI 추천에서 찾은 장소 기준이에요")).toBeTruthy();
    expect(screen.queryByText("직장 설정하기")).toBeNull();
    fireEvent.click(screen.getByLabelText(new RegExp(`^${SCHOOL}까지`)));
    expect(c.openRoute).toHaveBeenCalledWith(HOME, aiPlace.place);
  });

  it("AI 장소로 보던 상세를 닫으면 AI 장소를 비운다", async () => {
    const clearAiPlace = vi.fn();
    const commute: CommuteApi = {
      workplace: null,
      pickWorkplace: vi.fn(),
      clearWorkplace: vi.fn(),
      openRoute: vi.fn(),
      aiPlace,
      clearAiPlace,
    };
    const { unmount } = render(
      <CommuteProvider value={commute}>
        <CommuteSection repo={sample} home={HOME} complexId="cx-1" />
      </CommuteProvider>,
    );
    await screen.findByText(`${SCHOOL}까지`);
    unmount();
    expect(clearAiPlace).toHaveBeenCalled();
  });

  it("AI 장소로 연 길찾기는 저장한 직장을 바꾸거나 지우지 않는다", () => {
    const c = wrap(
      <CommuteScreen
        repo={sample}
        home={HOME}
        place={aiPlace.place}
        onBack={() => {}}
      />,
      { workplace: { name: "서면 사무실", lat: 35.15, lng: 129.06 } },
    );
    expect(screen.getByText("AI 추천 장소")).toBeTruthy();
    expect(screen.getByText(SCHOOL)).toBeTruthy();
    expect(screen.queryByText("직장 지우기")).toBeNull();
    expect(screen.queryByLabelText("직장 바꾸기")).toBeNull();
    expect(c.clearWorkplace).not.toHaveBeenCalled();
  });

  it("다른 단지 상세는 저장한 직장이 있어야 보인다", () => {
    wrap(<CommuteSection repo={sample} home={HOME} complexId="cx-2" />, {
      aiPlace,
    });
    expect(screen.getByText("직장 설정하기")).toBeTruthy();
    expect(screen.queryByText(`${SCHOOL}까지`)).toBeNull();
  });
});
