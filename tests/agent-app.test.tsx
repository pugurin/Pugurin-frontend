import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../App";

vi.mock("expo-font", () => ({ useFonts: () => [true] }));
vi.mock("../src/state/storage", () => ({
  deviceId: async () => "device-1",
  loadStored: async (_k: string, fallback: unknown) => fallback,
  store: async () => {},
  remember: (list: unknown[]) => {
    remembered.n++;
    return list;
  },
}));
const remembered = vi.hoisted(() => ({ n: 0 }));
const rememberCalls = () => remembered.n;
vi.mock("../src/glossary/matching", () => ({
  loadMatchingRecord: async () => null,
  matchingStatus: () => undefined,
}));
// MapHome 목: AI 버튼은 onAgent가 있을 때만 보인다
vi.mock("../src/screens/MapHome", () => ({
  MapHome: (props: any) => (
    <div>
      <p data-testid="focus">{JSON.stringify(props.focusAuction ?? null)}</p>
      <p data-testid="filters">{`${props.filters.property_type}/${props.filters.deal_type}`}</p>
      <p data-testid="picks">
        {props.picks
          ? props.picks.items.map((p: any) => p.id).join(",")
          : "none"}
      </p>
      {props.picks && (
        <button onClick={() => props.onPick(props.picks.items[0])}>
          추천 고르기
        </button>
      )}
      {props.picks && <button onClick={props.onClearPicks}>추천 지우기</button>}
      {props.onAgent && <button onClick={props.onAgent}>AI 추천</button>}
    </div>
  ),
}));
vi.mock("../src/screens/AgentChatScreen", () => ({
  AgentChatScreen: (props: any) => (
    <div>
      <p>채팅 화면</p>
      <p data-testid="initial">
        {props.initial ? props.initial.turns.length : "none"}
      </p>
      <button onClick={() => props.onBack()}>뒤로</button>
      <button
        onClick={() => {
          props.onConditions({
            region: "수영구",
            property_type: "officetel",
            deal_type: "monthly",
          });
          props.onShowAll([
            {
              kind: "auction",
              auction_id: "court:9",
              title: "경매",
              address: "부산",
              lat: 35.1,
              lng: 129.1,
              reason: "",
              property_group: "apartment",
              min_price: 100000000,
              appraisal_price: 200000000,
              min_price_ratio: 50,
              sale_date: null,
            },
          ]);
        }}
      >
        모두 보기
      </button>
      <button
        onClick={() => {
          props.onKeep({
            turns: [{ role: "user", id: "0", text: "해운대" }],
            conversationId: "c1",
          });
          props.onAuction({ id: "court:7", lat: 35.1, lng: 129.1 });
        }}
      >
        경매 고르기
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  delete process.env.EXPO_PUBLIC_DATA_MODE;
  delete process.env.EXPO_PUBLIC_AGENT;
});

describe("App의 AI 추천 연결", () => {
  it("sample mode shows agent button and opens chat", async () => {
    process.env.EXPO_PUBLIC_DATA_MODE = "sample";
    render(<App />);
    fireEvent.click(await screen.findByText("AI 추천"));
    expect(await screen.findByText("채팅 화면")).toBeTruthy();
  });

  it("api mode hides button without flag", async () => {
    render(<App />);
    await screen.findByTestId("focus");
    expect(screen.queryByText("AI 추천")).toBeNull();
  });

  it("api mode shows button with flag", async () => {
    process.env.EXPO_PUBLIC_AGENT = "on";
    render(<App />);
    expect(await screen.findByText("AI 추천")).toBeTruthy();
  });

  it("auction card closes chat and focuses map", async () => {
    process.env.EXPO_PUBLIC_DATA_MODE = "sample";
    render(<App />);
    fireEvent.click(await screen.findByText("AI 추천"));
    fireEvent.click(await screen.findByText("경매 고르기"));
    expect(screen.queryByText("채팅 화면")).toBeNull();
    expect(JSON.parse(screen.getByTestId("focus").textContent!)).toMatchObject({
      id: "court:7",
      lat: 35.1,
      lng: 129.1,
    });
  });

  it("keeps the conversation while the app runs, even after closing", async () => {
    process.env.EXPO_PUBLIC_DATA_MODE = "sample";
    render(<App />);
    fireEvent.click(await screen.findByText("AI 추천"));
    expect(screen.getByTestId("initial").textContent).toBe("none");
    fireEvent.click(screen.getByText("경매 고르기"));
    fireEvent.click(await screen.findByText("AI 추천"));
    expect(screen.getByTestId("initial").textContent).toBe("1");
    // 뒤로 닫아도 지우지 않는다(지우는 건 화면의 "새 대화")
    fireEvent.click(screen.getByText("뒤로"));
    fireEvent.click(await screen.findByText("AI 추천"));
    expect(screen.getByTestId("initial").textContent).toBe("1");
  });

  it("show all marks picks on the map; picking opens it; clear removes", async () => {
    process.env.EXPO_PUBLIC_DATA_MODE = "sample";
    render(<App />);
    fireEvent.click(await screen.findByText("AI 추천"));
    fireEvent.click(screen.getByText("모두 보기"));
    expect(screen.queryByText("채팅 화면")).toBeNull();
    expect(screen.getByTestId("picks").textContent).toBe("court:9");
    // AI가 월세 오피스텔을 찾았으면 지도도 그 탭으로 바꾼다
    expect(screen.getByTestId("filters").textContent).toBe("officetel/monthly");
    expect(rememberCalls()).toBe(0);
    fireEvent.click(screen.getByText("추천 고르기"));
    expect(JSON.parse(screen.getByTestId("focus").textContent!)).toMatchObject({
      id: "court:9",
    });
    fireEvent.click(screen.getByText("추천 지우기"));
    expect(screen.getByTestId("picks").textContent).toBe("none");
  });
});
