import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { AccessibilityInfo } from "react-native";
import { HomeCalc, type CompareBase } from "../src/components/HomeCalc";
import { DepositSaving } from "../src/components/DepositSaving";
import { JeonseBurden } from "../src/components/JeonseBurden";
import { useGrow } from "../src/components/calcKit";
import { savingPlan } from "../src/state/homeCalc";

// PR #196 리뷰에서 나온 경우들
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const value = (label: string) =>
  (screen.getByLabelText(label) as HTMLInputElement).value;
const wait = { timeout: 2000 };

function compareBase(load: () => Promise<CompareBase>) {
  return {
    rent: null,
    deposit: null,
    tabs: ["compare" as const, "save" as const],
    compareKey: "c1",
    loadCompare: load,
  };
}

describe("전세 vs 월세 시세 불러오기", () => {
  it("한 번 불러온 뒤 다른 칸에 다녀와도 다시 부르지 않고, 고친 값이 남는다", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({
        jeonse: 2e8,
        deposit: 2e7,
        rent: 5e5,
        label: "시세",
      })
      .mockRejectedValue(new Error("실패"));
    render(<HomeCalc base={compareBase(load)} />);
    fireEvent.click(screen.getByLabelText("내 집 계산"));
    await waitFor(() => expect(value("비교할 월세 (만 원)")).toBe("50"));
    fireEvent.change(screen.getByLabelText("비교할 월세 (만 원)"), {
      target: { value: "60" },
    });
    fireEvent.click(screen.getByLabelText("보증금 모으기"));
    fireEvent.click(screen.getByLabelText("전세 vs 월세"));
    await act(async () => {});
    expect(load).toHaveBeenCalledTimes(1);
    expect(value("비교할 월세 (만 원)")).toBe("60");
    expect(value("전세 보증금 (만 원)")).toBe("20,000");
  });

  it("불러오는 동안 사용자가 친 칸은 늦게 온 시세가 덮어쓰지 않는다", async () => {
    let done!: (v: CompareBase) => void;
    const load = vi.fn(() => new Promise<CompareBase>((r) => (done = r)));
    render(<HomeCalc base={compareBase(load)} />);
    fireEvent.click(screen.getByLabelText("내 집 계산"));
    expect(screen.getByText(/시세를 불러오는 중/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("비교할 월세 (만 원)"), {
      target: { value: "70" },
    });
    await act(async () =>
      done({ jeonse: 2e8, deposit: 2e7, rent: 5e5, label: "시세" }),
    );
    expect(value("비교할 월세 (만 원)")).toBe("70");
    // 손대지 않은 칸은 채운다
    expect(value("전세 보증금 (만 원)")).toBe("20,000");
  });

  it("불러오기에 실패해도 칸을 비우지 않고 다음에 열 때 다시 부른다", async () => {
    const load = vi.fn().mockRejectedValue(new Error("실패"));
    render(<HomeCalc base={compareBase(load)} />);
    fireEvent.click(screen.getByLabelText("내 집 계산"));
    fireEvent.change(screen.getByLabelText("비교할 월세 (만 원)"), {
      target: { value: "40" },
    });
    await act(async () => {});
    expect(value("비교할 월세 (만 원)")).toBe("40");
    fireEvent.click(screen.getByLabelText("보증금 모으기"));
    fireEvent.click(screen.getByLabelText("전세 vs 월세"));
    await act(async () => {});
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("동작 줄이기", () => {
  it("설정이 켜져 있으면 차오르는 값이 바로 1이다", async () => {
    vi.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(
      true,
    );
    const { result } = renderHook(() => useGrow("a"));
    await waitFor(() => expect(result.current).toBe(1));
    // 같은 화면에서 새로 그리는 결과 카드는 처음부터 1
    const again = renderHook(() => useGrow("b"));
    expect(again.result.current).toBe(1);
  });
});

describe("보증금 모으기 경계", () => {
  it("아주 큰 목표도 날짜가 깨지지 않고 50년 넘게로 본다", () => {
    const p = savingPlan(999_999_990_000, 0, 10_000)!;
    expect(p.done).toBe(false);
    if (!p.done) expect(p.arrive).toBeNull();
  });

  it("5년이 넘게 남으면 앞으로 모을 달만 60칸 그리고 5년까지만이라고 적는다", async () => {
    render(<DepositSaving base={null} />);
    fireEvent.change(screen.getByLabelText("목표 보증금 (만 원)"), {
      target: { value: "2000" },
    });
    fireEvent.change(screen.getByLabelText("지금 모은 돈 (만 원)"), {
      target: { value: "1000" },
    });
    fireEvent.change(screen.getByLabelText("한 달 저축 (만 원)"), {
      target: { value: "10" },
    });
    expect(
      await screen.findByText("100개월, 5년 넘게 모아야 해요", {}, wait),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("앞으로 모을 100달 중 5년치만 표시"),
    ).toBeTruthy();
    expect(screen.getByText(/5년까지만 그렸어요/)).toBeTruthy();
    expect(screen.getByText("1,000만 원 · 100달치")).toBeTruthy();
  });
});

describe("전세 부담 이렇게 바꾸면?", () => {
  it("내 돈 1,000만 원 더 있으면을 누르면 가진 돈 칸에 들어가고 이자가 줄어든다", async () => {
    render(<JeonseBurden base={{ deposit: 2e8, label: "시세" }} />);
    fireEvent.change(screen.getByLabelText("가진 돈 (만 원)"), {
      target: { value: "3000" },
    });
    // 1억 7천 × 4% ÷ 12 = 56.7만
    expect(await screen.findByText("56.7만 원", {}, wait)).toBeTruthy();
    fireEvent.click(
      screen.getByLabelText(/내 돈 1,000만 원 더 있으면 이자 53.3만/),
    );
    expect(value("가진 돈 (만 원)")).toBe("4,000");
    expect(await screen.findByText("53.3만 원", {}, wait)).toBeTruthy();
  });

  it("작은 대출도 이자가 0만 원으로 뭉개지지 않는다", async () => {
    render(<JeonseBurden base={null} />);
    fireEvent.change(screen.getByLabelText("전세금 (만 원)"), {
      target: { value: "10100" },
    });
    fireEvent.change(screen.getByLabelText("가진 돈 (만 원)"), {
      target: { value: "1억" },
    });
    // 대출 100만 × 4% ÷ 12 = 0.3만
    expect(await screen.findByText("0.3만 원", {}, wait)).toBeTruthy();
  });
});
