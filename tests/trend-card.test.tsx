import React from "react";
import { it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";
import {
  TrendCard,
  smoothPath,
  niceTicks,
  monthTicks,
  holdLast,
} from "../src/components/TrendCard";
vi.mock("react-native-svg", () => ({
  default: ({ accessibilityLabel, ...p }: any) => (
    <svg aria-label={accessibilityLabel} {...p} />
  ),
  Path: (p: any) => <path {...p} />,
  Circle: (p: any) => <circle {...p} />,
  Line: (p: any) => <line {...p} />,
  Text: ({ textAnchor, ...p }: any) => <text {...p} />,
  Defs: (p: any) => <defs {...p} />,
  LinearGradient: (p: any) => <linearGradient {...p} />,
  Stop: (p: any) => <stop {...p} />,
  ClipPath: (p: any) => <clipPath {...p} />,
  G: ({ clipPath, ...p }: any) => <g {...p} />,
  Rect: (p: any) => <rect {...p} />,
}));
afterEach(cleanup);

const months = (n: number, f: (i: number) => number | null) =>
  Array.from({ length: n }, (_, i) => ({
    month: `20${24 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
    count: 5,
    median_price_per_pyeong: f(i),
  }));

it("최근값을 크게, 기간 시작 대비 상승폭과 비율을 보여 준다", () => {
  render(<TrendCard trend={months(36, (i) => 50_000_000 + i * 1_000_000)} />);
  expect(screen.getByText("8,500만원")).toBeTruthy();
  expect(document.body.textContent).toContain("▲ 3,500만원 (+70.0%)");
  expect(document.body.textContent).toContain("3년 전 대비");
  // 최고가 지금 값이면 "현재"로만 쓴다
  expect(document.body.textContent).toContain("현재 8,500만");
  expect(document.body.textContent).not.toContain("최고 8,500만");
  expect(document.body.textContent).toContain("최저 5,000만");
});

it("최고·최저·현재 값이 서로 다르면 셋 다 늘 보인다", () => {
  const v = [60, 65, 80, 70, 62, 50, 55, 58, 60, 63, 66, 68];
  render(<TrendCard trend={months(12, (i) => v[i] * 1_000_000)} />);
  const text = () => document.body.textContent ?? "";
  expect(text()).toContain("최고 8,000만");
  expect(text()).toContain("최저 5,000만");
  expect(text()).toContain("현재 6,800만");
});

it("기간을 1년으로 바꾸면 1년 전 대비로 다시 계산한다", () => {
  render(<TrendCard trend={months(36, (i) => 50_000_000 + i * 1_000_000)} />);
  fireEvent.click(screen.getByText("1년"));
  expect(document.body.textContent).toContain("▲ 1,100만원 (+14.9%)");
  expect(document.body.textContent).toContain("1년 전 대비");
});

it("내리면 파란 ▼로 표시한다", () => {
  render(<TrendCard trend={months(12, (i) => 60_000_000 - i * 1_000_000)} />);
  expect(document.body.textContent).toContain("▼ 1,100만원 (-18.3%)");
});

it("거래 사이 빈 달은 건너뛰고 실제 거래끼리 부드러운 한 줄로 잇는다", () => {
  const { container } = render(
    <TrendCard
      trend={months(6, (i) => (i === 2 || i === 4 ? null : 5e7 + i * 1e6))}
    />,
  );
  const strokes = [...container.querySelectorAll("path")].filter(
    (p) => p.getAttribute("fill") === "none",
  );
  expect(strokes).toHaveLength(1);
  // 거래 있는 4달만 지나는 곡선: M + C 3번 (빈 달에서 계단처럼 꺾이지 않는다)
  expect(strokes[0].getAttribute("d")!.match(/C/g)).toHaveLength(3);
});

it("holdLast: 빈 달은 직전 값, 기간 앞이 비면 기간 이전 값을 쓴다", () => {
  expect(holdLast([1, null, 3, null, null], 0)).toEqual([1, 1, 3, 3, 3]);
  expect(holdLast([7, null, null, null], 2)).toEqual([7, 7]);
  expect(holdLast([null, null, 5], 0)).toEqual([null, null, 5]);
});

it("마지막 거래 뒤 빈 달은 같은 가격으로 가로선을 긋고, 동그라미는 실제 거래 달에만 찍는다", () => {
  const { container } = render(
    <TrendCard trend={months(6, (i) => (i === 0 ? 20_410_000 : null))} />,
  );
  const stroke = [...container.querySelectorAll("path")].find(
    (p) => p.getAttribute("fill") === "none",
  )!;
  // 6달 모두 같은 높이의 점을 지난다
  const ys = [
    ...stroke.getAttribute("d")!.matchAll(/([\d.]+),([\d.]+)(?=\s|$)/g),
  ].map((m) => m[2]);
  expect(new Set(ys).size).toBe(1);
  expect(document.body.textContent).toContain("현재 2,041만");
  // 현재 점(바깥 원·안쪽 원)은 첫 달(실제 거래) 자리에 있다
  const firstX = stroke.getAttribute("d")!.match(/^M([\d.]+)/)![1];
  const dots = [...container.querySelectorAll("circle")];
  expect(dots.length).toBeGreaterThan(0);
  dots.forEach((c) => expect(c.getAttribute("cx")).toBe(firstX));
});

it("통계가 하나도 없으면 안내 문구", () => {
  render(<TrendCard trend={months(6, () => null)} />);
  expect(screen.getByText("이 기간에는 표시할 통계가 없어요")).toBeTruthy();
});

it("단조 보간은 점을 모두 지나는 곡선을 만든다", () => {
  const d = smoothPath([
    { x: 0, y: 10 },
    { x: 10, y: 0 },
    { x: 20, y: 5 },
  ]);
  expect(d.startsWith("M0,10")).toBe(true);
  expect(d).toContain(" 10,0");
  expect(d.endsWith(" 20,5")).toBe(true);
});

it("x축은 시간(거래 월), y축은 가격 눈금으로 그린다", () => {
  const { container } = render(
    <TrendCard trend={months(36, (i) => 50_000_000 + i * 1_000_000)} />,
  );
  const texts = [...container.querySelectorAll("text")].map(
    (t) => t.textContent,
  );
  expect(texts).toContain("가격(원)");
  expect(texts).toContain("시간(거래 월) →");
  // x축 처음·끝 월
  expect(texts).toContain("24.01");
  expect(texts).toContain("26.12");
  // y축 눈금은 금액
  expect(
    texts.filter((t) => /^[\d,.]+(만|억)$/.test(t ?? "")).length,
  ).toBeGreaterThanOrEqual(3);
});

it("눈금 계산: 가격은 보기 좋은 간격, 월은 처음과 끝 포함", () => {
  expect(niceTicks(42_000_000, 56_000_000)).toEqual([
    40_000_000, 45_000_000, 50_000_000, 55_000_000, 60_000_000,
  ]);
  expect(monthTicks(36)).toEqual([0, 9, 18, 27, 35]);
  expect(monthTicks(6)).toEqual([0, 2, 4, 5]);
});

it("세로축은 이 단지 선에 맞춰 좁게 잡는다 (지역 선이 멀리 떨어져도)", () => {
  const trend = months(12, (i) => 21_000_000 + i * 200_000);
  const region = months(12, () => 5_000_000);
  render(<TrendCard trend={trend} comparison={region} />);
  // 지역 선(500만)에 끌려 내려가지 않는다
  expect(document.body.textContent).not.toContain("500만");
  expect(document.body.textContent).toContain("2,000만");
});

it("고른 기간에 거래 달이 없어도 기간 이전 거래 가격으로 가로선을 그린다", () => {
  // 36달 중 25번째 달(2026.01)에만 값이 있다. 6개월 탭은 그 뒤라 기간 안에 거래가 없다
  const { container } = render(
    <TrendCard trend={months(36, (i) => (i === 24 ? 10_300_000 : null))} />,
  );
  fireEvent.click(screen.getByText("6개월"));
  const text = document.body.textContent ?? "";
  expect(text).not.toContain("이 기간에는 표시할 통계가 없어요");
  expect(text).toContain("2026.01 기준 · 이 기간엔 거래 없음");
  expect(text).toContain("26.01 거래 1,030만");
  const stroke = [...container.querySelectorAll("path")].find(
    (p) => p.getAttribute("fill") === "none",
  )!;
  const ys = [
    ...stroke.getAttribute("d")!.matchAll(/([\d.]+),([\d.]+)(?=\s|$)/g),
  ].map((m) => m[2]);
  expect(new Set(ys).size).toBe(1);
  // 기간 안에 실제 거래가 없으니 동그라미는 찍지 않는다
  expect(container.querySelectorAll("circle")).toHaveLength(0);
});
