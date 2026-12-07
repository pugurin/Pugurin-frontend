import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../App";

// 메뉴바 "내 집 계산" 탭: 단지와 상관없이 월세 부담 · 전세 vs 월세 · 보증금 모으기를 본다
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
vi.mock("../src/screens/MapHome", () => ({ MapHome: () => <div>지도</div> }));
vi.mock("../src/map/MapCanvas", () => ({ default: () => null }));

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ data: [], meta: {} }))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("메뉴바 내 집 계산 탭", () => {
  it("관심 매물과 더보기 사이에 있고, 누르면 접기 없이 계산기가 바로 펼쳐진다", async () => {
    render(<App />);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "지도",
      "관심 매물",
      "내 집 계산",
      "더보기",
    ]);
    fireEvent.click(tabs[2]);
    // 단지 없이 쓰므로 월세 칸은 비어 있고 접기 버튼도 없다
    const rent = (await screen.findByLabelText(
      "월세 (만 원)",
    )) as HTMLInputElement;
    expect(rent.value).toBe("");
    expect(screen.queryByRole("button", { name: "내 집 계산" })).toBeNull();
    expect(screen.getByText(/살고 싶은 집의 월세를 넣어 보세요/)).toBeTruthy();

    fireEvent.change(rent, { target: { value: "80" } });
    expect(await screen.findByText(/9\.7일 일하면/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText("월급으로 보기"));
    fireEvent.click(screen.getByText("400만"));
    expect(await screen.findByText("20%예요")).toBeTruthy();
  });

  it("전세 vs 월세: 매달 나가는 돈을 비교하고 내 돈이 늘면 어떻게 되는지 미리 본다", async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole("tab"))[2]);
    fireEvent.click(await screen.findByLabelText("전세 vs 월세"));
    fireEvent.change(screen.getByLabelText("전세 보증금 (만 원)"), {
      target: { value: "20000" },
    });
    fireEvent.change(screen.getByLabelText("내가 가진 돈 (만 원)"), {
      target: { value: "2000" },
    });
    fireEvent.change(screen.getByLabelText("월세 보증금 (만 원)"), {
      target: { value: "2000" },
    });
    fireEvent.change(screen.getByLabelText("비교할 월세 (만 원)"), {
      target: { value: "50" },
    });
    expect(screen.getByLabelText("계산하는 중")).toBeTruthy();
    const card = await screen.findByLabelText("전세와 월세 한 달 비용 비교");
    // 전세 65만 원 vs 월세 55만 원
    expect(card.textContent).toContain("월세가");
    expect(card.textContent).toContain("매달 10만 원 덜 들어요");
    expect(card.textContent).toContain("65만 원");
    expect(card.textContent).toContain("55만 원");
    // 내 돈 1,000만 원 더 → 전세 대출 1,000만 원 줄어 전세 월 64.2만 원, 월세는 그대로
    const more = screen.getByLabelText(
      "내 돈 1,000만 원 더 있으면 월세 9.2만 원 덜, 적용하기",
    );
    fireEvent.click(more);
    expect(
      (screen.getByLabelText("내가 가진 돈 (만 원)") as HTMLInputElement).value,
    ).toBe("3,000");
  });

  it("보증금 모으기: 목표까지 몇 달인지와 저축을 늘리면 얼마나 빨라지는지 보여 준다", async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole("tab"))[2]);
    fireEvent.click(await screen.findByLabelText("보증금 모으기"));
    fireEvent.change(screen.getByLabelText("목표 보증금 (만 원)"), {
      target: { value: "2000" },
    });
    fireEvent.change(screen.getByLabelText("지금 모은 돈 (만 원)"), {
      target: { value: "800" },
    });
    fireEvent.click(screen.getByText("80만"));
    expect(await screen.findByText("15개월 모으면 돼요")).toBeTruthy();
    expect(screen.getByText("1,200만 원")).toBeTruthy();
    // 90만 원씩이면 1,200 / 90 → 14개월
    const up = screen.getByLabelText(
      "한 달 10만 원 더 모으면 14개월, 적용하기",
    );
    expect(screen.getByText("1개월 빨라요")).toBeTruthy();
    fireEvent.click(up);
    expect(
      (screen.getByLabelText("한 달 저축 (만 원)") as HTMLInputElement).value,
    ).toBe("90");
    expect(await screen.findByText("14개월 모으면 돼요")).toBeTruthy();
  });

  it("이미 목표만큼 모았으면 벌써 모였다고 알려 준다", async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole("tab"))[2]);
    fireEvent.click(await screen.findByLabelText("보증금 모으기"));
    fireEvent.change(screen.getByLabelText("목표 보증금 (만 원)"), {
      target: { value: "1000" },
    });
    fireEvent.change(screen.getByLabelText("지금 모은 돈 (만 원)"), {
      target: { value: "1200" },
    });
    expect(await screen.findByText("벌써 목표만큼 모였어요")).toBeTruthy();
    expect(screen.getByText("목표보다 200만 원 더 있어요")).toBeTruthy();
  });
});
