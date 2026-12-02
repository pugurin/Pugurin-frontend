import { describe, expect, it } from "vitest";
import {
  MIN_WAGE,
  dayFill,
  hourlyBurden,
  parseAmount,
  salaryBurden,
} from "../src/state/rentBurden";

describe("월세 부담 · 시급", () => {
  it("최저임금으로 월세 75만 원을 모으는 시간과 일수", () => {
    const r = hourlyBurden(750000, MIN_WAGE)!;
    // 750000 / 10320 = 72.67시간 → 72시간 40분, 하루 8시간이면 9.1일
    expect(r.hours).toBe(72);
    expect(r.minutes).toBe(40);
    expect(r.days).toBe(9.1);
    expect(r.weeks).toBe(1.8);
    expect(r.overMonth).toBe(false);
  });
  it("한 달 근무일 22일을 넘으면 overMonth", () => {
    expect(hourlyBurden(3000000, MIN_WAGE)!.overMonth).toBe(true);
  });
  it("값이 없으면 null", () => {
    expect(hourlyBurden(0, MIN_WAGE)).toBeNull();
    expect(hourlyBurden(750000, 0)).toBeNull();
  });
  it("링 칸 채움", () => {
    expect(dayFill(9.1, 8)).toBe(1);
    expect(dayFill(9.1, 9)).toBeCloseTo(0.1);
    expect(dayFill(9.1, 10)).toBe(0);
  });
});

describe("월세 부담 · 월급", () => {
  it("월급 300만 원에 월세 75만 원이면 25%, 권장선보다 5%p 낮음", () => {
    const r = salaryBurden(750000, 3000000)!;
    expect(r.percent).toBe(25);
    expect(r.left).toBe(2250000);
    expect(r.diff).toBe(-5);
  });
  it("월세가 월급보다 크면 파이는 꽉 차고 남는 돈은 0", () => {
    const r = salaryBurden(4000000, 3000000)!;
    expect(r.share).toBe(1);
    expect(r.percent).toBe(133);
    expect(r.left).toBe(0);
  });
});

describe("입력 읽기", () => {
  it("만 원 단위와 쉼표", () => {
    expect(parseAmount("75", 10000)).toBe(750000);
    expect(parseAmount("75만", 10000)).toBe(750000);
    expect(parseAmount("10,320", 1)).toBe(10320);
    expect(parseAmount("", 1)).toBe(0);
    // "억"을 쓰거나 음수·글자를 넣어도 엉뚱한 값이 되지 않는다
    expect(parseAmount("2억", 10000)).toBe(200_000_000);
    expect(parseAmount("2억 5000", 10000)).toBe(250_000_000);
    expect(parseAmount("1.5억", 10000)).toBe(150_000_000);
    expect(parseAmount("75만 원", 10000)).toBe(750_000);
    expect(parseAmount("75만", 1)).toBe(750_000);
    expect(parseAmount("-500", 10000)).toBe(0);
    expect(parseAmount("abc", 10000)).toBe(0);
  });
});
