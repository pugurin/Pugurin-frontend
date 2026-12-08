import { describe, expect, it } from "vitest";
import { C, COMPARE_COLORS, INPUT_BORDER } from "../src/theme/tokens";

// WCAG 상대 명도 대비
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("색 대비", () => {
  it("링크·시세 내림 글자(accent)는 흰 바탕과 회백 면에서 4.5:1 이상이다", () => {
    expect(contrast(C.accent, C.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.accent, C.face)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.fall, C.bg)).toBeGreaterThanOrEqual(4.5);
  });
  it("파랑 단지 마커 위 흰 글자는 4.5:1 이상이다", () => {
    expect(contrast(C.bg, C.accent)).toBeGreaterThanOrEqual(4.5);
  });
  it("보조 글자(muted)는 회백 면에서 4:1 이상이다", () => {
    expect(contrast(C.muted, C.face)).toBeGreaterThanOrEqual(4);
  });
  it("입력칸 테두리는 흰 바탕과 회백 면 모두에서 3:1 이상이다", () => {
    expect(contrast(INPUT_BORDER, C.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(INPUT_BORDER, C.face)).toBeGreaterThanOrEqual(3);
  });
  it("비교 ①②③ 색은 서로 다르고, 흰 숫자를 얹거나 흰 바탕·회백 면에 글자로 써도 4.5:1 이상이다", () => {
    expect(new Set(COMPARE_COLORS).size).toBe(3);
    for (const c of COMPARE_COLORS) {
      expect(contrast(C.bg, c)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c, C.face)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
