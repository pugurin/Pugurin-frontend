import { describe, expect, it } from "vitest";
import {
  jeonseFill,
  jeonseInterest,
  LOAN_RATE,
  SAVING_RATE,
  depositMonthlyCost,
  jeonseVsRent,
  savingPlan,
} from "../src/state/homeCalc";

describe("전세 vs 월세", () => {
  it("보증금 한 달 비용: 내 돈으로 못 채운 만큼은 대출 이자, 낸 만큼은 못 받는 예금 이자", () => {
    // 전세 2억을 전부 대출, 4% → 한 달 666,667원
    expect(depositMonthlyCost(2e8, 0, 4, 3)).toBe(666667);
    // 2천만 원을 전부 내 돈, 3% → 50,000원
    expect(depositMonthlyCost(2e7, 2e7, 4, 3)).toBe(50000);
    // 내 돈이 보증금보다 많으면 보증금만큼만 예금 이자로 친다
    expect(depositMonthlyCost(2e8, 3e8, 4, 3)).toBe(500000);
  });
  it("전세 2억 vs 보증금 2천·월세 50만, 내 돈 2천이면 월세가 매달 덜 든다", () => {
    const r = jeonseVsRent({
      jeonse: 2e8,
      deposit: 2e7,
      rent: 5e5,
      cash: 2e7,
      loanRate: LOAN_RATE,
      savingRate: SAVING_RATE,
    })!;
    // 전세: 1.8억×4%/12 + 2천×3%/12 = 600,000 + 50,000
    expect(r.jeonseCost).toBe(650000);
    expect(r.rentCost).toBe(550000);
    expect(r.cheaper).toBe("rent");
    expect(r.diff).toBe(100000);
  });
  it("비용이 같으면 same, 값이 비면 null", () => {
    expect(
      jeonseVsRent({
        jeonse: 1.2e8,
        deposit: 0,
        rent: 4e5,
        cash: 0,
        loanRate: 4,
        savingRate: 3,
      })!.cheaper,
    ).toBe("same");
    expect(
      jeonseVsRent({
        jeonse: 0,
        deposit: 0,
        rent: 4e5,
        cash: 0,
        loanRate: 4,
        savingRate: 3,
      }),
    ).toBeNull();
  });
});

describe("보증금 모으기", () => {
  const now = new Date(2026, 11, 1);
  it("목표 2천만, 모은 돈 800만, 한 달 80만 → 15개월, 2028년 3월", () => {
    const r = savingPlan(2e7, 8e6, 8e5, now);
    expect(r).toEqual({
      done: false,
      months: 15,
      filled: 10,
      arrive: { year: 2028, month: 3 },
    });
  });
  it("이미 넘게 모았으면 done", () => {
    expect(savingPlan(2e7, 2.5e7, 8e5, now)).toEqual({ done: true });
  });
  it("저축액이 없거나 목표가 없으면 null", () => {
    expect(savingPlan(2e7, 0, 0, now)).toBeNull();
    expect(savingPlan(0, 0, 8e5, now)).toBeNull();
  });
});

describe("전세 부담", () => {
  it("보증금에서 내 돈을 뺀 만큼을 대출로 보고 한 달 이자를 낸다", () => {
    // 2억 - 2천만 = 1.8억, 4% → 연 720만 → 월 60만
    expect(jeonseInterest(200_000_000, 20_000_000, 4)).toEqual({
      loan: 180_000_000,
      monthly: 600_000,
    });
  });
  it("내 돈이 보증금보다 많으면 대출도 이자도 없다", () => {
    expect(jeonseInterest(50_000_000, 80_000_000, 4)).toEqual({
      loan: 0,
      monthly: 0,
    });
  });
});

describe("전세 부담 보증금 채우기", () => {
  it("2억을 내 돈 3천만과 대출 1억 7천으로 나누고 2년 이자까지 낸다", () => {
    const r = jeonseFill(200_000_000, 30_000_000, 4)!;
    expect(r.own).toBe(30_000_000);
    expect(r.loan).toBe(170_000_000);
    expect(r.loanShare).toBeCloseTo(0.85);
    expect(r.monthly).toBe(566_667);
    expect(r.contract).toBe(566_667 * 24);
  });
  it("보증금이 없으면 계산하지 않는다", () => {
    expect(jeonseFill(0, 1, 4)).toBeNull();
  });
});
