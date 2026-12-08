import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ApiClient } from "../src/api/client";
import { Repository } from "../src/api/repository";
import { COMPLEXES } from "../src/api/fixtures";
import type {
  ComplexInterest,
  Leisure,
  Nearby,
  Stations,
  Stats,
} from "../src/api/types";
import { InterestsScreen } from "../src/screens/InterestsScreen";
import {
  leisureView,
  alignTrends,
  compareCards,
  toggleCompare,
  type CompareData,
  type Load,
} from "../src/state/compare";
import { InterestsProvider, useInterests } from "../src/state/interests";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const item = (i: number, over: Partial<ComplexInterest> = {}) =>
  ({
    complex: { ...COMPLEXES[i], id: `c${i}`, name: `단지${i}` },
    latest_sale: null,
    added_at: `2026-11-2${i}T00:00:00Z`,
    ...over,
  }) as ComplexInterest;

const stat = (id: string, perPyeong: number): Stats => ({
  median_price_per_pyeong: perPyeong,
  transaction_count: 12,
  trend: [
    { month: "2026-08", count: 3, median_price_per_pyeong: perPyeong },
    {
      month: id === "c0" ? "2026-09" : "2026-10",
      count: 3,
      median_price_per_pyeong: perPyeong + 1e6,
    },
  ],
});

describe("비교 고르기", () => {
  it("켜고 끄고, 3개가 차면 더 켜지 않는다", () => {
    let p = toggleCompare([], "a");
    p = toggleCompare(p, "b");
    p = toggleCompare(p, "c");
    expect(toggleCompare(p, "d")).toEqual(["a", "b", "c"]);
    expect(toggleCompare(p, "b")).toEqual(["a", "c"]);
  });
});

describe("비교 카드", () => {
  const school = (id: string, name: string, d: number) =>
    ({ id, name, level: "elementary", distance_m: d }) as any;
  const nearby = (assigned: unknown): Load<Nearby> => ({
    state: "ok",
    data: {
      schools: {
        radius_m: 3000,
        assigned_elementary: assigned as any,
        elementary: [],
        middle: [],
        high: [],
      },
      hospitals: {
        radius_m: 1000,
        total: 3,
        counts: { hospital: 1, clinic: 2 },
        nearest_general: {
          name: "부산백병원",
          class_name: "종합병원",
          distance_m: 3498,
        } as any,
        nearest: [],
      },
    },
  });
  const pending = { state: "pending" } as const;
  const data = (over: Partial<CompareData>[]): CompareData[] =>
    over.map((o, i) => ({
      item: item(i),
      stats: { state: "ok", data: stat(`c${i}`, 3e7) },
      nearby: nearby(null),
      stations: pending,
      leisure: pending,
      ...o,
    }));
  const card = (cards: ReturnType<typeof compareCards>, key: string) =>
    cards.find((c) => c.key === key)!;

  it("시세: 불러오는 중·실패를 나누고, 가장 비싼 단지를 막대 끝으로 둔다", () => {
    const cards = compareCards(
      data([
        { stats: { state: "ok", data: stat("c0", 3e7) } },
        { stats: { state: "ok", data: stat("c1", 6e7) } },
        { stats: { state: "loading" } },
        { stats: { state: "error" } },
      ]),
      "평",
    );
    const lines = card(cards, "price").lines;
    expect(lines.map((l) => l.main)).toEqual([
      "평당 3,000만",
      "평당 6,000만",
      "불러오는 중",
      "불러오지 못했어요",
    ]);
    expect(lines[0].bar).toBe(0.5);
    expect(lines[1].bar).toBe(1);
  });

  it("㎡ 단위면 ㎡당 가격으로 바꾼다", () => {
    const cards = compareCards(
      data([{ stats: { state: "ok", data: stat("c0", 33058000) } }]),
      "㎡",
    );
    expect(card(cards, "price").lines[0].main).toBe("㎡당 1,000만");
  });

  it("배정 초등학교가 같은 단지끼리 서로 표시하고, 학구도 밖이면 정보 없음", () => {
    const cards = compareCards(
      data([
        { nearby: nearby(school("s1", "우동초", 380)) },
        { nearby: nearby(null) },
        { nearby: nearby(school("s1", "우동초", 520)) },
      ]),
      "평",
    );
    const lines = card(cards, "school").lines;
    expect(lines[0]).toMatchObject({
      main: "우동초",
      sub: "직선 380m",
      badge: "③과 같음",
    });
    expect(lines[1]).toMatchObject({
      main: "통학구역 정보 없음",
      missing: true,
    });
    expect(lines[2].badge).toBe("①과 같음");
    const all = compareCards(
      data(
        [0, 1, 2].map(() => ({ nearby: nearby(school("s1", "우동초", 1)) })),
      ),
      "평",
    );
    expect(card(all, "school").lines[0].badge).toBe("②·③과 같음");
  });

  it("병원은 가장 가까운 종합병원과 1km 안 종별 개수를 보여 준다", () => {
    const cards = compareCards(data([{}]), "평");
    expect(card(cards, "hospital").lines[0]).toMatchObject({
      main: "부산백병원",
      sub: "종합병원 · 직선 3.5km\n1km 안 병원 1 · 의원 2 · 치과 0 · 한의원 0",
    });
  });

  it("교통·볼거리 API가 없으면 카드 전체를 준비 중으로 둔다", () => {
    const cards = compareCards(data([{}, {}]), "평");
    expect(card(cards, "transit").pending).toMatch(/준비 중/);
    expect(card(cards, "leisure").pending).toMatch(/준비 중/);
  });

  it("볼거리: 45개를 넘은 업종은 +, 못 받은 업종은 ?, 합계는 '이상'", () => {
    const leisure = (over: Partial<Leisure>): Load<Leisure> => ({
      state: "ok",
      data: {
        radius_m: 1000,
        counts: {
          pc_room: 6,
          karaoke: 45,
          board_game: 1,
          escape_room: 1,
          billiards: 6,
          bowling: 0,
        },
        capped: [],
        unavailable_reason: null,
        ...over,
      },
    });
    const cards = compareCards(
      data([
        { leisure: leisure({}) },
        { leisure: leisure({ capped: ["karaoke"] }) },
        {
          leisure: leisure({
            counts: {
              pc_room: 1,
              karaoke: null,
              board_game: 0,
              escape_room: 0,
              billiards: 0,
              bowling: 0,
            },
          }),
        },
        {
          leisure: leisure({
            unavailable_reason: "source_unavailable",
          }),
        },
      ]),
      "평",
    );
    const lines = card(cards, "leisure").lines;
    expect(lines[0]).toMatchObject({
      main: "1km 안 59곳",
      sub: "PC방 6 · 노래방 45 · 보드게임카페 1 · 방탈출카페 1 · 당구장 6 · 볼링장 0",
    });
    expect(lines[1].main).toBe("1km 안 59곳 이상");
    expect(lines[1].sub).toContain("노래방 45+");
    expect(lines[2].main).toBe("1km 안 1곳 이상");
    expect(lines[2].sub).toContain("노래방 ?");
    expect(lines[3]).toMatchObject({
      main: "불러오지 못했어요",
      missing: true,
    });
  });

  it("교통: 가까운 역과 버스 정류장 수, 반경 안에 역이 없으면 따로 알린다", () => {
    const st = (stations: any[]): Load<Stations> => ({
      state: "ok",
      data: {
        subway: { radius_m: 1000, stations },
        bus: { radius_m: 500, stops: [{}, {}] as any },
      },
    });
    const cards = compareCards(
      data([
        {
          stations: st([
            { name: "동백역", line: "부산 2호선", distance_m: 420 },
          ]),
        },
        { stations: st([]) },
      ]),
      "평",
    );
    const lines = card(cards, "transit").lines;
    expect(lines[0]).toMatchObject({
      main: "동백역",
      sub: "부산 2호선 · 직선 420m",
      right: "버스 2곳",
    });
    expect(lines[1]).toMatchObject({
      main: "1km 안 지하철역 없음",
      missing: true,
    });
  });

  it("추이는 모든 단지의 달을 합쳐 오래된 순으로 맞추고, 없는 달은 비운다", () => {
    const { months, series } = alignTrends([
      stat("c0", 1).trend,
      stat("c1", 2).trend,
    ]);
    expect(months).toEqual(["2026-08", "2026-09", "2026-10"]);
    expect(series[0]).toEqual([1, 1e6 + 1, null]);
    expect(series[1]).toEqual([2, null, 1e6 + 2]);
  });
});

function Harness({
  repo,
  children,
}: {
  repo: Repository;
  children: React.ReactNode;
}) {
  const value = useInterests(
    repo,
    () => {},
    "user-1",
    () => {},
  );
  return <InterestsProvider value={value}>{children}</InterestsProvider>;
}

describe("Repository.stations", () => {
  const repoWith = (status: number, body: unknown) => {
    const fetcher = vi.fn(
      async () => new Response(JSON.stringify(body), { status }),
    );
    return {
      fetcher,
      repo: new Repository(
        "api",
        new ApiClient("http://x/api/v1", "d", fetcher as any),
      ),
    };
  };
  it("실제 모드에서 /complexes/{id}/stations를 부른다", async () => {
    const data = {
      subway: { radius_m: 1000, stations: [] },
      bus: { radius_m: 500, stops: [] },
    };
    const { repo, fetcher } = repoWith(200, { data, meta: {} });
    expect((await repo.stations("c1"))?.data).toEqual(data);
    expect(String((fetcher.mock.calls[0] as any[])[0])).toBe(
      "http://x/api/v1/complexes/c1/stations",
    );
  });
  it("서버에 아직 API가 없으면(404) 준비 중(null)", async () => {
    const { repo } = repoWith(404, {
      error: { code: "RESOURCE_NOT_FOUND", message: "없음", field: null },
    });
    expect(await repo.stations("c1")).toBeNull();
  });
  it("그 밖의 오류는 그대로 던진다", async () => {
    const { repo } = repoWith(503, {
      error: { code: "SOURCE_UNAVAILABLE", message: "장애", field: null },
    });
    await expect(repo.stations("c1")).rejects.toBeTruthy();
  });
});

describe("관심 목록 → 비교 화면", () => {
  it("2개를 고르면 비교 화면에 단지별 시세를 나란히 보여 준다", async () => {
    const items = [item(0), item(1), item(2)];
    const urls: string[] = [];
    const fetcher = (async (url: string) => {
      urls.push(url);
      if (url.endsWith("/interests"))
        return json({
          data: { complexes: items.map((x) => x.complex.id), auctions: [] },
        });
      if (url.endsWith("/interests/complexes")) return json({ data: items });
      const m = url.match(/complexes\/(c\d)\/stats/);
      if (m) return json({ data: stat(m[1], m[1] === "c0" ? 3e7 : 4.5e7) });
      if (/complexes\/c\d\/leisure/.test(url))
        return json({
          data: {
            radius_m: 1000,
            counts: {
              pc_room: 1,
              karaoke: 2,
              board_game: 0,
              escape_room: 0,
              billiards: 0,
              bowling: 0,
            },
            capped: [],
            unavailable_reason: null,
          },
        });
      return json({ data: [] });
    }) as typeof fetch;
    const repo = new Repository(
      "api",
      new ApiClient("http://x/api/v1", "dev-1", fetcher),
    );
    render(
      <Harness repo={repo}>
        <InterestsScreen
          repo={repo}
          initialTab="complex"
          unit="평"
          onBack={() => {}}
          onComplex={() => {}}
          onAuction={() => {}}
        />
      </Harness>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "비교하기" }));
    expect(screen.getByText("2개 더 골라 주세요")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("단지0 비교에 넣기"));
    fireEvent.click(screen.getByLabelText("단지2 비교에 넣기"));
    await act(async () => {
      fireEvent.click(screen.getByText("2개 단지 비교하기"));
    });
    expect(await screen.findByText("단지 비교")).toBeTruthy();
    expect(await screen.findByText("평당 3,000만")).toBeTruthy();
    expect(screen.getByText("평당 4,500만")).toBeTruthy();
    // 고른 단지만 불렀고, 고르지 않은 단지1의 통계는 부르지 않았다
    expect(urls.some((u) => u.includes("/complexes/c1/stats"))).toBe(false);
    expect(urls.some((u) => u.includes("/complexes/c2/stats"))).toBe(true);
    // 볼거리도 스위치 없이 서버에서 받아 온다
    expect(urls.some((u) => u.includes("/complexes/c2/leisure"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "뒤로 가기" }));
    expect(screen.getByText("비교할 단지 고르기")).toBeTruthy();
  });

  it("관심 단지가 1개뿐이면 비교하기 버튼이 없다", async () => {
    const fetcher = (async (url: string) =>
      url.endsWith("/interests")
        ? json({ data: { complexes: ["c0"], auctions: [] } })
        : json({
            data: url.endsWith("/interests/complexes") ? [item(0)] : [],
          })) as typeof fetch;
    const repo = new Repository(
      "api",
      new ApiClient("http://x/api/v1", "dev-1", fetcher),
    );
    render(
      <Harness repo={repo}>
        <InterestsScreen
          repo={repo}
          initialTab="complex"
          unit="평"
          onBack={() => {}}
          onComplex={() => {}}
          onAuction={() => {}}
        />
      </Harness>,
    );
    expect(await screen.findByText("단지0")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "비교하기" })).toBeNull();
  });
});

describe("leisureView", () => {
  it("업종별 값과 합계를 넘기는 카드에 맞게 만든다", () => {
    const v = leisureView({
      radius_m: 1000,
      counts: {
        pc_room: 9,
        karaoke: 45,
        board_game: 3,
        escape_room: 0,
        billiards: null,
        bowling: 1,
      },
      capped: ["karaoke"],
      unavailable_reason: null,
    });
    expect(v?.totalLabel).toBe("58곳 이상");
    expect(v?.kinds.map((k) => k.value)).toEqual(["9", "45+", "3", "0", "?", "1"]);
  });

  it("카카오를 아예 못 부르면 null", () => {
    expect(
      leisureView({
        radius_m: 1000,
        counts: {
          pc_room: null,
          karaoke: null,
          board_game: null,
          escape_room: null,
          billiards: null,
          bowling: null,
        },
        capped: [],
        unavailable_reason: "source_unavailable",
      }),
    ).toBeNull();
  });
});
