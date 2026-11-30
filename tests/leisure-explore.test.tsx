import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Linking } from "react-native";
import { ApiClient } from "../src/api/client";
import { Repository, sampleLeisurePlaces } from "../src/api/repository";
import type { BBox, LeisurePlace, LeisurePlaces } from "../src/api/types";
import { LeisureExploreContent } from "../src/screens/LeisureExploreContent";
import {
  distanceLabel,
  movedAway,
  shortAddress,
  tooWide,
} from "../src/state/leisureExplore";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const BOX: BBox = [129.15, 35.15, 129.17, 35.17];

const place = (i: number, over: Partial<LeisurePlace> = {}): LeisurePlace => ({
  id: `p${i}`,
  kind: "karaoke",
  name: `노래방${i}`,
  category: "코인노래방",
  address: "부산 해운대구 구남로 1",
  phone: null,
  lat: 35.16 + i * 0.001,
  lng: 129.16,
  place_url: `http://place.map.kakao.com/${i}`,
  image: {
    url: `https://img/${i}.jpg`,
    thumbnail_url: `https://thumb/${i}.jpg`,
    source_url: `https://blog/${i}`,
  },
  ...over,
});

const page = (items: LeisurePlace[], total = items.length, over: Partial<LeisurePlaces> = {}) => ({
  data: {
    items,
    total,
    offset: 0,
    capped: [],
    unavailable_kinds: [],
    unavailable_reason: null,
    ...over,
  } as LeisurePlaces,
  meta: { source_attribution: "카카오 로컬 · 사진: 카카오 이미지 검색" },
});

function fakeRepo(impl: (...a: any[]) => Promise<any>) {
  const leisurePlaces = vi.fn(impl);
  return { repo: { leisurePlaces } as unknown as Repository, leisurePlaces };
}

describe("볼거리 탐색 계산", () => {
  it("0.2도보다 넓은 화면은 너무 넓다", () => {
    expect(tooWide(BOX)).toBe(false);
    expect(tooWide([129.0, 35.0, 129.3, 35.1])).toBe(true);
  });
  it("가운데가 1/4 넘게 옮겨졌거나 확대·축소하면 다시 찾기를 보인다", () => {
    expect(movedAway(BOX, BOX)).toBe(false);
    expect(movedAway(BOX, [129.152, 35.15, 129.172, 35.17])).toBe(false);
    expect(movedAway(BOX, [129.16, 35.15, 129.18, 35.17])).toBe(true);
    expect(movedAway(BOX, [129.14, 35.14, 129.18, 35.18])).toBe(true);
  });
  it("거리와 짧은 주소", () => {
    const c = { lat: 35.16, lng: 129.16 };
    expect(distanceLabel(place(0, { lat: 35.1631 }), c)).toBe("340m");
    expect(distanceLabel(place(0, { lat: 35.175 }), c)).toBe("1.7km");
    expect(shortAddress("부산광역시 해운대구 우동 1")).toBe("해운대구 우동 1");
  });
});

describe("샘플 모드", () => {
  it("범위 안에서 가까운 순으로 업종을 골라 쪽을 나눠 준다", async () => {
    const all = sampleLeisurePlaces(BOX, [], 0, 100);
    expect(all.total).toBeGreaterThan(10);
    for (const p of all.items) {
      expect(p.lat).toBeGreaterThanOrEqual(BOX[1]);
      expect(p.lng).toBeLessThanOrEqual(BOX[2]);
    }
    const bowling = sampleLeisurePlaces(BOX, ["bowling"], 0, 10);
    expect(bowling.items.every((p) => p.kind === "bowling")).toBe(true);
    const second = sampleLeisurePlaces(BOX, [], 10, 10);
    expect(second.items[0].id).toBe(all.items[10].id);
  });
  it("실제 모드에서 LEISURE_API가 꺼져 있으면 부르지 않고 null", async () => {
    const fetcher = vi.fn();
    const repo = new Repository("api", new ApiClient("http://x/api/v1", "d", fetcher as any));
    expect(await repo.leisurePlaces(BOX, [], 0, 10)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("볼거리 탐색 시트", () => {
  it("사진 카드를 보이고, 누르면 카카오맵 장소를 연다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async () =>
      page([place(0), place(1, { image: null, kind: "bowling", name: "볼링장1", category: "볼링장" })], 2),
    );
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("이 지역 볼거리 2곳")).toBeTruthy();
    expect(leisurePlaces).toHaveBeenCalledWith(BOX, [], 0, 10, expect.anything());
    expect(screen.getByLabelText("노래방0 사진")).toBeTruthy();
    // 사진이 없으면 업종 그림
    expect(screen.getByText("사진이 없어요")).toBeTruthy();
    expect(screen.queryByText("이 지역에서 다시 찾기")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: /노래방0/ }));
    expect(openURL).toHaveBeenCalledWith("http://place.map.kakao.com/0");
  });

  it("업종 칩을 고르면 그 업종만 다시 찾는다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async () => page([]));
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("이 지역엔 볼거리가 없어요")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "방탈출카페" }));
    });
    expect(leisurePlaces).toHaveBeenLastCalledWith(BOX, ["escape_room"], 0, 10, expect.anything());
    expect(await screen.findByText("이 지역엔 방탈출카페가 없어요")).toBeTruthy();
  });

  it("더 보기는 다음 쪽을 이어 붙인다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async (_b, _k, offset) =>
      offset === 0 ? page([place(0)], 2, { capped: ["karaoke"] }) : page([place(1)], 2),
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("이 지역 볼거리 2곳 이상")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(leisurePlaces).toHaveBeenLastCalledWith(BOX, [], 1, 10, expect.anything());
    expect(screen.getByText("노래방1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "더 보기" })).toBeNull();
  });

  it("지도를 옮기면 이 지역에서 다시 찾기", async () => {
    const { repo } = fakeRepo(async () => page([place(0)]));
    const again = vi.fn();
    render(
      <LeisureExploreContent
        repo={repo}
        bbox={BOX}
        mapBBox={[129.17, 35.15, 129.19, 35.17]}
        onSearchHere={again}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: /이 지역에서 다시 찾기/ }));
    expect(again).toHaveBeenCalled();
  });

  it("준비 중·실패를 알린다", async () => {
    const { repo } = fakeRepo(async () => null);
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("볼거리 탐색은 준비 중이에요")).toBeTruthy();
    cleanup();
    const failing = fakeRepo(async () => page([], 0, { unavailable_reason: "source_unavailable" }));
    render(<LeisureExploreContent repo={failing.repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("볼거리를 불러오지 못했어요")).toBeTruthy();
  });
});
