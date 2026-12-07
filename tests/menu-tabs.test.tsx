import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import App from "../App";

// 메뉴바: 지도 · 관심 매물 · 내 집 계산 · 더보기. 용어사전은 지도 바로가기·더보기에서 화면으로 연다
vi.mock("expo-font", () => ({ useFonts: () => [true] }));
vi.mock("expo-location", () => ({}));
const storage = vi.hoisted(() => ({ values: {} as Record<string, unknown> }));
vi.mock("../src/state/storage", () => ({
  deviceId: async () => "device-1",
  loadStored: async (k: string, fallback: unknown) =>
    k in storage.values ? storage.values[k] : fallback,
  store: async () => {},
  remember: (list: unknown[]) => list,
}));
vi.mock("../src/glossary/matching", () => ({
  loadMatchingRecord: async () => null,
  matchingStatus: () => undefined,
}));
vi.mock("../src/screens/MapHome", () => ({
  MapHome: ({ onGlossary }: { onGlossary?: () => void }) => (
    <button onClick={onGlossary}>지도 용어사전</button>
  ),
}));
vi.mock("../src/map/MapCanvas", () => ({ default: () => null }));

const user = {
  id: "u1",
  nickname: "부산사람",
  provider: "kakao",
  role: "buyer",
  marketing_push: false,
  created_at: "2026-11-17T10:00:00+09:00",
};
const session = { source: "api", user, access_token: "a1", refresh_token: "" };
vi.mock("../src/api/apiAuth", () => ({
  ApiAuth: class {
    readonly source = "api";
    completeSignIn = async () => null;
    restore = async () => session;
    accessToken = () => "a1";
    refreshAccess = async () => "a1";
  },
}));

const term = {
  id: "t1",
  term: "전용면적",
  short_definition: "집 안에서 혼자 쓰는 넓이",
  category: "building",
  is_popular: true,
};
beforeEach(() => {
  storage.values = {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/glossary"))
        return new Response(JSON.stringify({ data: [term], meta: {} }));
      return new Response(JSON.stringify({ data: [], meta: {} }));
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete process.env.EXPO_PUBLIC_AUTH_MODE;
});

describe("메뉴바 탭", () => {
  it("지도 · 관심 매물 · 내 집 계산 · 더보기 순서다", async () => {
    render(<App />);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "지도",
      "관심 매물",
      "내 집 계산",
      "더보기",
    ]);
  });

  it("로그인 전에는 관심 매물 탭에서 로그인 안내를 보여 준다", async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole("tab"))[1]);
    expect(
      await screen.findByText("관심 매물은 로그인하면 볼 수 있어요"),
    ).toBeTruthy();
  });

  it("로그인했으면 관심 매물 탭이 뒤로 가기 없이 관심 목록을 연다", async () => {
    process.env.EXPO_PUBLIC_AUTH_MODE = "api";
    storage.values.session = { source: "api", user };
    render(<App />);
    fireEvent.click((await screen.findAllByRole("tab"))[1]);
    expect(await screen.findByRole("heading", { name: "관심 매물" })).toBeTruthy();
    expect(await screen.findByText(/관심 단지 0/)).toBeTruthy();
    expect(screen.queryByLabelText("뒤로 가기")).toBeNull();
  });
});

describe("용어사전 화면", () => {
  it("더보기에서 열고, 용어를 봤다가 닫으면 용어사전으로, 뒤로 가기면 더보기로 돌아온다", async () => {
    render(<App />);
    fireEvent.click(await screen.findByText("더보기"));
    fireEvent.click(await screen.findByText("용어사전"));
    expect(await screen.findByRole("heading", { name: "용어사전" })).toBeTruthy();
    fireEvent.click((await screen.findAllByText("전용면적"))[0]);
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "용어사전" })).toBeNull(),
    );
    fireEvent.click(screen.getByLabelText("뒤로 가기"));
    expect(await screen.findByRole("heading", { name: "용어사전" })).toBeTruthy();
    fireEvent.click(screen.getByLabelText("뒤로 가기"));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "용어사전" })).toBeNull(),
    );
    expect(screen.getByText("로딩 중 용어 팁")).toBeTruthy();
  });

  it("지도의 용어사전 바로가기로도 연다", async () => {
    render(<App />);
    fireEvent.click(await screen.findByText("지도 용어사전"));
    expect(await screen.findByRole("heading", { name: "용어사전" })).toBeTruthy();
  });
});
