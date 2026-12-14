import { readFileSync } from "node:fs";
import { it, expect } from "vitest";

// 주변 중개사 연결 기능은 없앴다. 보류 안내 카드가 다시 생기지 않게 막는다
it("단지·지역 시트에 중개사 연결 안내가 없다", () => {
  const src = readFileSync("src/screens/MarketSheets.tsx", "utf8");
  expect(src).not.toMatch(/중개사 연결/);
});
