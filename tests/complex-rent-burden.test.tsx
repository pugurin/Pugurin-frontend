import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ComplexContent } from "../src/screens/MarketSheets";
import { COMPLEXES } from "../src/api/fixtures";
import { DEFAULT_FILTERS, M2_PER_PYEONG } from "../src/state/market";

vi.mock("../src/components/Chart", () => ({ Chart: () => null }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const COMPLEX = COMPLEXES[0];
const AREA = COMPLEX.area_types[0].exclusive_area_m2;

function makeRepo() {
  const transactions = vi.fn(async () => ({
    data: [],
    meta: { page: 1, total_pages: 1, total: 0 },
  }));
  // 월세는 보증금·월세 중위값을, 전세는 실제 서버처럼 평당 보증금만 준다(전용 기준 5천만 원)
  const stats = vi.fn(async (f: any) => ({
    data: {
      trend: [],
      transaction_count: 3,
      area_types: [
        {
          exclusive_area_m2: AREA,
          trend: [],
          transaction_count: 3,
          ...(f.deal_type === "jeonse"
            ? { median_deposit_per_pyeong: (5e7 * M2_PER_PYEONG) / AREA }
            : { median_deposit: 5e7, median_monthly_rent: 750000 }),
        },
      ],
    },
  }));
  return {
    transactions,
    stats,
    repo: {
      mode: "api",
      complex: async () => ({ data: COMPLEX }),
      transactions,
      analysis: async () => ({ data: null }),
      // 이 평형 월세 중위값 75만 원, 보증금 중위값 5천만 원(전세로 불러도 같은 값)
      stats,
      auctions: async () => ({ data: [] }),
      nearby: async () => ({ data: { schools: null } }),
    } as any,
  };
}

function show(deal: "monthly" | "sale" | "jeonse") {
  const r = makeRepo();
  render(
    <ComplexContent
      id={COMPLEX.id}
      repo={r.repo}
      filters={{ ...DEFAULT_FILTERS, deal_type: deal }}
      stage="full"
      onStage={() => {}}
      onHelp={() => {}}
      notify={() => {}}
      unit="평"
    />,
  );
  return r;
}

// 월세 계산기를 열고 펼친다
async function openCalc() {
  show("monthly");
  const btn = await screen.findByLabelText("내 집 계산");
  fireEvent.click(btn);
  await waitFor(() =>
    expect(screen.getByLabelText("월세 (만 원)")).toBeTruthy(),
  );
}

describe("단지 상세 월세 계산기", () => {
  it("월세로 보면 대출 계산 대신 접힌 월세 계산기가 나오고, 매매 거래는 따로 부르지 않는다", async () => {
    const { transactions } = show("monthly");
    await waitFor(() => expect(screen.getByText("내 집 계산")).toBeTruthy());
    // 평소에는 접혀 있다
    expect(screen.queryByLabelText("월세 (만 원)")).toBeNull();
    expect(screen.queryByText("대출 계산")).toBeNull();
    expect(
      transactions.mock.calls.some(([f]: any) => f.deal_type === "sale"),
    ).toBe(false);
  });

  it("시급 탭: 평형 월세 중위값과 최저임금으로 며칠 일해야 하는지 보여 준다", async () => {
    await openCalc();
    await waitFor(() =>
      expect(
        (screen.getByLabelText("월세 (만 원)") as HTMLInputElement).value,
      ).toBe("75"),
    );
    expect((screen.getByLabelText("시급 (원)") as HTMLInputElement).value).toBe(
      "10,320",
    );
    // 결과는 바로 나오지 않고 0.5초 동안 "계산하는 중"을 먼저 보여 준다
    expect(screen.getByLabelText("계산하는 중")).toBeTruthy();
    expect(screen.queryByText(/9\.1일 일하면/)).toBeNull();
    expect(await screen.findByText(/9\.1일 일하면/)).toBeTruthy();
    expect(screen.queryByLabelText("계산하는 중")).toBeNull();
    expect(screen.getByText("72시간 40분")).toBeTruthy();
  });

  it("월급 탭: 칩으로 월급을 고르면 주거비 비율과 권장선 비교가 나온다", async () => {
    await openCalc();
    fireEvent.click(screen.getByLabelText("월급으로 보기"));
    expect(screen.getByText(/세후 월급을 넣으면/)).toBeTruthy();
    fireEvent.click(screen.getByText("300만"));
    await waitFor(() => expect(screen.getByText("25%예요")).toBeTruthy());
    expect(screen.getByText("225만 원")).toBeTruthy();
    expect(screen.getByText("5%p 낮아요")).toBeTruthy();
  });

  it("이렇게 바꾸면?: 미리 본 값을 누르면 입력칸에 들어가고 다시 계산한다", async () => {
    await openCalc();
    // 월세 75만 → 65만이면 62.98시간, 하루 8시간으로 7.9일
    const lower = await screen.findByLabelText(
      "월세 10만 원 낮추면 7.9일, 적용하기",
    );
    expect(screen.getByText("1.2일 줄어요")).toBeTruthy();
    expect(screen.getByLabelText(/시급 1,000원 오르면 8\.3일/)).toBeTruthy();
    fireEvent.click(lower);
    expect(
      (screen.getByLabelText("월세 (만 원)") as HTMLInputElement).value,
    ).toBe("65");
    expect(await screen.findByText(/7\.9일 일하면/)).toBeTruthy();
  });

  it("월급 탭 이렇게 바꾸면?: 월급 50만 원 오르면", async () => {
    await openCalc();
    fireEvent.click(screen.getByLabelText("월급으로 보기"));
    fireEvent.click(screen.getByText("300만"));
    const up = await screen.findByLabelText(
      "월급 50만 원 오르면 21%, 적용하기",
    );
    fireEvent.click(up);
    expect(
      (screen.getByLabelText("월급 세후 (만 원)") as HTMLInputElement).value,
    ).toBe("350");
    expect(await screen.findByText("21%예요")).toBeTruthy();
  });

  it("매매로 보면 그대로 대출 계산이 나온다", async () => {
    show("sale");
    await waitFor(() => expect(screen.getByText("대출 계산")).toBeTruthy());
    expect(screen.queryByText("내 집 계산")).toBeNull();
  });

  it("월세로 보면 월세 부담 · 보증금 모으기 두 칸만 나오고 전세 통계는 부르지 않는다", async () => {
    const { stats } = show("monthly");
    expect(await screen.findByText("월세 부담 · 보증금 모으기")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("내 집 계산"));
    expect(screen.getByLabelText("월세 부담")).toBeTruthy();
    expect(screen.queryByLabelText("전세 vs 월세")).toBeNull();
    expect(screen.queryByLabelText("전세 보증금 (만 원)")).toBeNull();
    fireEvent.click(screen.getByLabelText("보증금 모으기"));
    expect(
      (screen.getByLabelText("목표 보증금 (만 원)") as HTMLInputElement).value,
    ).not.toBe("");
    expect(
      screen.getByText(/월세 보증금 중위값 .*만 원을 목표로/),
    ).toBeTruthy();
    expect(stats.mock.calls.some(([f]: any) => f.deal_type === "jeonse")).toBe(
      false,
    );
  });

  it("전세로 보면 접힌 내 집 계산이 나오고, 전세 vs 월세는 월세 통계를 한 번 더 불러 채운다", async () => {
    const { stats } = show("jeonse");
    expect(
      await screen.findByText("전세 부담 · 전세 vs 월세 · 보증금 모으기"),
    ).toBeTruthy();
    fireEvent.click(screen.getByLabelText("내 집 계산"));
    // 전세로 볼 때는 월세 부담 대신 전세 부담이 먼저 나오고, 보증금 중위값이 들어간다
    expect(screen.queryByLabelText("월세 부담")).toBeNull();
    expect(screen.queryByLabelText("월세 (만 원)")).toBeNull();
    expect(
      (screen.getByLabelText("전세금 (만 원)") as HTMLInputElement).value,
    ).toBe("5,000");
    // 내 돈이 0이면 5,000만 원을 다 빌린다. 4% → 월 16.7만 → 17만
    expect(
      await screen.findByLabelText("전세 보증금 채우기", {}, { timeout: 2000 }),
    ).toBeTruthy();
    expect(screen.getByText("5,000만 원")).toBeTruthy();
    expect(screen.getByText("빌려야 해요")).toBeTruthy();
    expect(screen.getByText("17만 원")).toBeTruthy();
    expect(screen.getByText("100%")).toBeTruthy();
    // 월세 부담의 시급 링은 나오지 않는다
    expect(screen.queryByLabelText("시급으로 본 월세 부담")).toBeNull();
    // 내 돈으로 다 채우면 이자가 없다고 알려 준다
    fireEvent.change(screen.getByLabelText("가진 돈 (만 원)"), {
      target: { value: "6000" },
    });
    expect(
      await screen.findByText(
        "내 돈으로 보증금을 다 채울 수 있어요",
        {},
        { timeout: 2000 },
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByLabelText("전세 vs 월세"));
    await waitFor(() =>
      expect(
        (screen.getByLabelText("전세 보증금 (만 원)") as HTMLInputElement)
          .value,
      ).toBe("5,000"),
    );
    expect(
      (screen.getByLabelText("비교할 월세 (만 원)") as HTMLInputElement).value,
    ).toBe("75");
    expect(stats.mock.calls.some(([f]: any) => f.deal_type === "monthly")).toBe(
      true,
    );
    fireEvent.click(screen.getByLabelText("보증금 모으기"));
    expect(
      (screen.getByLabelText("목표 보증금 (만 원)") as HTMLInputElement).value,
    ).toBe("5,000");
    expect(
      screen.getByText(/전세 보증금 중위값 5,000만 원을 목표로/),
    ).toBeTruthy();
  });
});
