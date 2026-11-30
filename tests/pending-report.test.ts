import { describe, expect, it } from "vitest";
import { takeReportLink } from "../src/auth/pendingReport";

const UUID = "123e4567-e89b-42d3-a456-426614174000";

function env(search: string, stored: string | null = null) {
  const calls: string[] = [];
  return {
    calls,
    env: {
      location: { pathname: "/", search, hash: "" },
      history: { replaceState: (_d: unknown, _u: string, url: string) => calls.push(url) },
      storage: {
        getItem: () => stored,
        setItem: () => {},
        removeItem: () => {},
      },
    },
  };
}

describe("takeReportLink", () => {
  it("UUID이면 id를 돌려주고 쿼리를 지운다", () => {
    const { env: e, calls } = env(`?report=${UUID}&x=1`);
    expect(takeReportLink(e)).toBe(UUID);
    expect(calls).toEqual(["/?x=1"]);
  });

  it("UUID가 아닌 값(잘린 링크)은 무시하되 쿼리는 지운다", () => {
    const { env: e, calls } = env("?report=123e4567-e89b");
    expect(takeReportLink(e)).toBeNull();
    expect(calls).toEqual(["/"]);
  });

  it("샘플 모드의 리포트 id는 받는다", () => {
    const { env: e } = env("?report=sample-report-2026-11-16");
    expect(takeReportLink(e)).toBe("sample-report-2026-11-16");
  });

  it("쿼리가 없으면 로그인 전에 남겨 둔 id를 쓴다", () => {
    expect(takeReportLink(env("", "r-123").env)).toBe("r-123");
  });
});
