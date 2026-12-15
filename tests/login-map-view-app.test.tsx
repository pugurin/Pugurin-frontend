import React, { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "../App";
import { PENDING_MAP_VIEW_KEY } from "../src/state/pendingMapView";

// 관심 별로 로그인(App): 웹 소셜 로그인은 페이지를 떠났다 돌아오므로
// 나가기 전 지도 화면(위치·열린 단지)을 남겨 두고, 돌아오면 지도에 넘긴다
vi.mock("expo-font", () => ({ useFonts: () => [true] }));
vi.mock("expo-location", () => ({}));
vi.mock("../src/state/storage", () => ({
  deviceId: async () => "device-1",
  loadStored: async (_k: string, fallback: unknown) => fallback,
  store: async () => {},
  remember: (list: unknown[]) => list,
}));
vi.mock("../src/glossary/matching", () => ({
  loadMatchingRecord: async () => null,
  matchingStatus: () => undefined,
}));
// 지도 대역: 열린 단지 시트의 관심 별을 그리고, 지금 화면을 알린다
vi.mock("../src/screens/MapHome", async () => {
  const { StarButton } = await import("../src/components/StarButton");
  return {
    MapHome: ({ onView, restoreView }: any) => {
      useEffect(() => {
        onView?.({
          lat: 35.16,
          lng: 129.16,
          zoom: 16,
          selected: { kind: "complex", id: "c1" },
        });
      }, []);
      return (
        <div>
          <div>
            되살린 화면 {restoreView ? JSON.stringify(restoreView) : "없음"}
          </div>
          <StarButton kind="complex" id="c1" />
        </div>
      );
    },
  };
});
vi.mock("../src/map/MapCanvas", () => ({ default: () => null }));

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ data: [], meta: {} }))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete process.env.EXPO_PUBLIC_AUTH_MODE;
});

describe("관심 별 로그인과 지도 화면", () => {
  it("로그인하지 않고 관심 별을 누르면 지금 지도 화면을 남겨 둔다", async () => {
    process.env.EXPO_PUBLIC_AUTH_MODE = "sample";
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "관심 단지 등록" }),
    );
    await screen.findByText("관심 단지는 로그인하면 저장돼요");
    const kept = JSON.parse(sessionStorage.getItem(PENDING_MAP_VIEW_KEY)!);
    expect(kept).toMatchObject({
      lat: 35.16,
      lng: 129.16,
      zoom: 16,
      selected: { kind: "complex", id: "c1" },
    });
  });

  it("로그인하지 않고 시트를 닫으면 남겨 둔 화면을 지운다", async () => {
    process.env.EXPO_PUBLIC_AUTH_MODE = "sample";
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "관심 단지 등록" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "나중에 할게요" }),
    );
    await waitFor(() =>
      expect(sessionStorage.getItem(PENDING_MAP_VIEW_KEY)).toBeNull(),
    );
  });

  it("로그인에서 돌아와 앱이 다시 열리면 남겨 둔 화면을 지도에 넘기고 지운다", async () => {
    process.env.EXPO_PUBLIC_AUTH_MODE = "sample";
    sessionStorage.setItem(
      PENDING_MAP_VIEW_KEY,
      JSON.stringify({
        lat: 35.16,
        lng: 129.16,
        zoom: 16,
        selected: { kind: "complex", id: "c1" },
        savedAt: Date.now(),
      }),
    );
    render(<App />);
    expect(
      await screen.findByText(
        `되살린 화면 ${JSON.stringify({
          lat: 35.16,
          lng: 129.16,
          zoom: 16,
          selected: { kind: "complex", id: "c1" },
        })}`,
      ),
    ).toBeTruthy();
    expect(sessionStorage.getItem(PENDING_MAP_VIEW_KEY)).toBeNull();
  });
});
