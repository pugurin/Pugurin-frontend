import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

// 웹 브라우저 탭에 기본 지구본 대신 우리 로고가 뜨게 한다. expo export가 이 파일로 favicon.ico를 만든다
it("웹 favicon은 앱 아이콘(브랜드 로고)을 쓴다", () => {
  const app = JSON.parse(
    readFileSync(resolve(__dirname, "../app.json"), "utf8"),
  );
  expect(app.expo.web.favicon).toBe("./assets/brand/icon.png");
  expect(existsSync(resolve(__dirname, "..", app.expo.web.favicon))).toBe(true);
});
